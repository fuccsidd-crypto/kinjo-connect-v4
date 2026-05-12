// POST /api/translate
//
//   1. session     — auth.api.getSession; reject unauthenticated.
//   2. message     — load message + conversation + provider.
//   3. authorize   — confirm session.userId is customer or provider on conv.
//   4. redact      — strip PII from body; addresses unlock only after a
//                    booking on this conversation reaches ACCEPTED+.
//   5. cache       — SELECT MessageTranslation by (messageId, target, mode). Hit → return.
//   6. ratelimit   — per-user daily; tier from user_roles.
//   7. cost cap    — org-wide daily USD cap; cache-only fallback when hit.
//                    Skipped entirely when the configured provider is `mock`
//                    (no real cost is incurred).
//   8. provider    — dispatch to mock or anthropic adapter.
//   9. persist     — INSERT MessageTranslation with the actual provider used.
//  10. audit       — INSERT AuditLog row, including provider name.
//  11. respond     — structured JSON (see types/translate.ts).

import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { requireUser, requireMessageAccess, AuthError } from "@/lib/auth-helpers";
import { redactForTranslation } from "@/lib/ai/redact";
import {
  callTranslationModel,
  readTranslationFailure,
  PROMPT_CACHING_ENABLED,
  type TranslationFailure,
} from "@/lib/ai/translate";
import {
  checkAndConsume,
  costGuardrailRecord,
  costGuardrailRemaining,
  type RateLimitTier,
} from "@/lib/ratelimit";
import { audit } from "@/lib/audit";
import { UserRole, BookingStatus, TranslationMode } from "@prisma/client";
import type {
  TranslateResponse,
  TranslateErrorResponse,
  TranslateErrorCode,
  TranslateProviderName,
} from "@/types/translate";
import {
  DEFAULT_TRANSLATION_MODE,
  TRANSLATION_MODES,
  isJapaneseTarget,
} from "@/types/translate";

function err(
  status: number,
  body: TranslateErrorResponse,
): NextResponse<TranslateErrorResponse> {
  return NextResponse.json(body, { status });
}

async function tierFor(userId: string): Promise<RateLimitTier> {
  const roles = await prisma.userRoleAssignment.findMany({
    where: { userId },
    select: { role: true },
  });
  const set = new Set(roles.map((r) => r.role));
  if (set.has(UserRole.ADMIN)) return "admin";
  if (set.has(UserRole.PROVIDER)) return "provider";
  return "free";
}

async function isAddressSharingUnlocked(conversationId: string): Promise<boolean> {
  const conv = await prisma.conversation.findUnique({
    where: { id: conversationId },
    select: { requestId: true, providerId: true },
  });
  if (!conv?.requestId) return false;
  const booking = await prisma.booking.findFirst({
    where: {
      requestId: conv.requestId,
      providerId: conv.providerId,
      status: { in: [BookingStatus.ACCEPTED, BookingStatus.IN_PROGRESS, BookingStatus.COMPLETED] },
    },
    select: { id: true },
  });
  return Boolean(booking);
}

function logFailure(
  failure: TranslationFailure,
  ctx: {
    userId: string;
    messageId: string;
    target: string;
    redactionApplied: boolean;
    redactedBodyPreview: string;
  },
) {
  const payload = {
    provider: env.TRANSLATION_PROVIDER,
    model: env.ANTHROPIC_MODEL,
    hasAnthropicKey: Boolean(env.ANTHROPIC_API_KEY),
    anthropicKeyLength: env.ANTHROPIC_API_KEY?.length ?? 0,
    promptCachingEnabled: PROMPT_CACHING_ENABLED,
    phase: failure.phase,
    code: failure.code,
    status: failure.status,
    providerErrorType: failure.providerErrorType,
    providerErrorMessage: failure.providerErrorMessage,
    target: ctx.target,
    redactionApplied: ctx.redactionApplied,
    ...(env.NODE_ENV === "development"
      ? { redactedBodyPreview: ctx.redactedBodyPreview.slice(0, 120) }
      : {}),
  };
  // eslint-disable-next-line no-console
  console.error("translate.failure", payload);
}

function failureToResponse(failure: TranslationFailure): {
  status: number;
  body: TranslateErrorResponse;
} {
  const codeMap: Record<TranslationFailure["code"], TranslateErrorCode> = {
    provider_auth_failed: "provider_auth_failed",
    provider_billing_failed: "provider_billing_failed",
    provider_model_unavailable: "provider_model_unavailable",
    provider_request_invalid: "provider_request_invalid",
    translation_parse_failed: "translation_parse_failed",
    provider_failed: "provider_failed",
  };
  const messages: Record<TranslationFailure["code"], string> = {
    provider_auth_failed: "Translation provider rejected the request (auth). Check ANTHROPIC_API_KEY.",
    provider_billing_failed:
      "Translation provider rejected the request (billing/credits). For local dev set TRANSLATION_PROVIDER=mock.",
    provider_model_unavailable: `Translation model "${env.ANTHROPIC_MODEL}" is unavailable. Check ANTHROPIC_MODEL.`,
    provider_request_invalid: "Translation request shape was rejected by the provider (likely a bug).",
    translation_parse_failed: "Translation provider returned an unparseable response.",
    provider_failed: "Translation provider failed. Please try again shortly.",
  };
  return {
    status: 502,
    body: { error: codeMap[failure.code], message: messages[failure.code] },
  };
}

export async function POST(req: Request) {
  // 1. session
  let user;
  try {
    user = await requireUser();
  } catch (e) {
    if (e instanceof AuthError) {
      await audit({ action: "translate.unauthorized", metadata: { reason: e.message } });
      return err(e.status, { error: "unauthorized", message: e.message });
    }
    throw e;
  }

  // Body validation
  let payload: { messageId?: unknown; target?: unknown; mode?: unknown };
  try {
    payload = await req.json();
  } catch {
    return err(400, { error: "bad_request", message: "Invalid JSON body" });
  }
  const messageId = typeof payload.messageId === "string" ? payload.messageId : null;
  const target    = typeof payload.target === "string" ? payload.target.trim() : null;
  if (!messageId || !target) {
    return err(400, { error: "bad_request", message: "messageId and target are required" });
  }
  if (target.length > 32) {
    return err(400, { error: "bad_request", message: "target too long" });
  }

  // mode is optional and defaults to NATURAL. Validated against the closed
  // 3-value enum so unknown registers are rejected at the boundary rather
  // than silently sneaking into the cache key.
  let mode: TranslationMode;
  if (payload.mode === undefined || payload.mode === null) {
    mode = DEFAULT_TRANSLATION_MODE as TranslationMode;
  } else if (
    typeof payload.mode === "string" &&
    (TRANSLATION_MODES as readonly string[]).includes(payload.mode)
  ) {
    mode = payload.mode as TranslationMode;
  } else {
    return err(400, {
      error: "bad_request",
      message: `mode must be one of: ${TRANSLATION_MODES.join(", ")}`,
    });
  }
  // EASY_JA is meaningful only for Japanese targets; refuse mixing it with
  // non-Japanese targets so the cache cannot store a row whose register
  // contradicts its target language.
  if (mode === "EASY_JA" && !isJapaneseTarget(target)) {
    return err(400, {
      error: "bad_request",
      message: "EASY_JA mode is only valid when target is Japanese (ja or ja-simple).",
    });
  }

  // 2 + 3. authorize + load
  let access;
  try {
    access = await requireMessageAccess(user.id, messageId);
  } catch (e) {
    if (e instanceof AuthError) {
      await audit({
        action: "translate.unauthorized",
        userId: user.id,
        metadata: { messageId, reason: e.message, status: e.status },
      });
      const code: TranslateErrorCode = e.status === 404 ? "not_found" : "forbidden";
      return err(e.status, { error: code, message: e.message });
    }
    throw e;
  }
  const { message, conversation } = access;

  // Same-language short-circuit.
  if (message.sourceLanguage && message.sourceLanguage === target) {
    const sameLangResp: TranslateResponse = {
      translation: message.body,
      sourceLanguage: message.sourceLanguage,
      target,
      mode,
      provider: null,
      modelUsed: null,
      fromCache: false,
      confidence: 1,
      redactionApplied: false,
      warning: "Target language equals source language; no translation performed.",
    };
    return NextResponse.json(sameLangResp);
  }

  // 5. cache lookup (early — even cost-capped requests can serve cache hits).
  const cached = await prisma.messageTranslation.findUnique({
    where: { messageId_target_mode: { messageId, target, mode } },
  });
  if (cached) {
    await audit({
      action: "translate.cache_hit",
      userId: user.id,
      metadata: { messageId, target, mode, modelUsed: cached.modelUsed, provider: cached.provider },
    });
    const resp: TranslateResponse = {
      translation: cached.translatedBody,
      sourceLanguage: message.sourceLanguage ?? "und",
      target,
      mode: cached.mode,
      provider: (cached.provider as TranslateProviderName | null) ?? null,
      modelUsed: cached.modelUsed,
      fromCache: true,
      confidence: cached.confidence,
      redactionApplied: cached.redactionApplied,
      warning: null,
    };
    return NextResponse.json(resp);
  }

  // 6. rate limit (cache hits don't count; only fresh calls do).
  const tier = await tierFor(user.id);
  const limit = checkAndConsume(user.id, tier);
  if (!limit.ok) {
    await audit({
      action: "translate.rate_limited",
      userId: user.id,
      metadata: { messageId, target, mode, tier },
    });
    return err(429, {
      error: "rate_limited",
      message: "Daily translation limit reached.",
      resetAt: limit.resetAt,
    });
  }

  // 7. org-wide cost cap. SKIPPED for mock provider — no real cost incurred.
  const costApplies = env.TRANSLATION_PROVIDER !== "mock";
  if (costApplies && costGuardrailRemaining() <= 0) {
    await audit({
      action: "translate.cost_capped",
      userId: user.id,
      metadata: { messageId, target, mode, provider: env.TRANSLATION_PROVIDER },
    });
    return err(503, {
      error: "cost_capped",
      message:
        "Translation temporarily unavailable. Daily cost cap reached; cache hits remain available.",
    });
  }

  // 4. redact (after cache + rate-limit so we don't waste work for a cache hit).
  const addressSharingUnlocked = await isAddressSharingUnlocked(conversation.id);
  const redaction = redactForTranslation(message.body, { addressSharingUnlocked });

  // Dev-only precall diagnostic.
  if (env.NODE_ENV === "development") {
    // eslint-disable-next-line no-console
    console.log("translate.precall", {
      provider: env.TRANSLATION_PROVIDER,
      hasAnthropicKey: Boolean(env.ANTHROPIC_API_KEY),
      anthropicKeyLength: env.ANTHROPIC_API_KEY?.length ?? 0,
      model: env.ANTHROPIC_MODEL,
      target,
      redactionApplied: redaction.applied,
      redactedBodyLength: redaction.body.length,
      redactedBodyPreview: redaction.body.slice(0, 120),
      promptCachingEnabled: PROMPT_CACHING_ENABLED,
    });
  }

  // 8. provider call.
  let provided;
  try {
    provided = await callTranslationModel({
      body: redaction.body,
      target,
      mode,
    });
  } catch (e) {
    const failure = readTranslationFailure(e) ?? {
      phase: "provider_call" as const,
      code: "provider_failed" as const,
      status: null,
      providerErrorType: null,
      providerErrorMessage: e instanceof Error ? e.message : String(e),
    };
    logFailure(failure, {
      userId: user.id,
      messageId,
      target,
      redactionApplied: redaction.applied,
      redactedBodyPreview: redaction.body,
    });
    await audit({
      action: "translate.provider_error",
      userId: user.id,
      metadata: {
        messageId,
        target,
        mode,
        provider: env.TRANSLATION_PROVIDER,
        phase: failure.phase,
        code: failure.code,
        status: failure.status,
        providerErrorType: failure.providerErrorType,
      },
    });
    const out = failureToResponse(failure);
    return err(out.status, out.body);
  }

  // 9. persist.
  const stored = await prisma.messageTranslation.upsert({
    where: { messageId_target_mode: { messageId, target, mode } },
    create: {
      messageId,
      target,
      mode,
      translatedBody: provided.translation,
      provider: provided.provider,
      modelUsed: provided.modelUsed,
      confidence: provided.confidence,
      redactionApplied: redaction.applied,
    },
    update: {}, // race-safe: another concurrent call already inserted.
  });

  // Cost guardrail: only paid providers count against the cap.
  if (provided.provider !== "mock") {
    costGuardrailRecord(provided.estimatedCostCents);
  }

  // 10. audit.
  await audit({
    action: "translate.success",
    userId: user.id,
    metadata: {
      messageId,
      target,
      mode,
      provider: provided.provider,
      modelUsed: provided.modelUsed,
      inputTokens: provided.inputTokens,
      outputTokens: provided.outputTokens,
      estimatedCostCents: provided.estimatedCostCents,
      redactionCounts: redaction.counts,
      tier,
    },
  });

  // 11. respond.
  let warning: string | null = null;
  if (provided.provider === "mock") {
    warning = "Mock provider — this is a development translation, not a real one.";
  } else if (provided.confidence < 0.7) {
    warning = "Low confidence translation. A human should double-check before relying on it.";
  }

  const resp: TranslateResponse = {
    translation: stored.translatedBody,
    sourceLanguage: provided.sourceLanguage,
    target,
    mode: stored.mode,
    provider: provided.provider,
    modelUsed: stored.modelUsed,
    fromCache: false,
    confidence: stored.confidence,
    redactionApplied: redaction.applied,
    warning,
  };
  return NextResponse.json(resp);
}
