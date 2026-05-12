// Anthropic provider adapter. Server-side only.
//
// Phase 0 prompt caching is OFF — the system prompt is sent as a plain
// string. Re-enable after pinning a known-good SDK version that supports
// `cache_control` on system content blocks.
//
// Errors are categorized into TranslationFailureCode and attached to the
// thrown Error via `attachFailure`. The route's safe-diagnostic logger
// reads them off without coupling to this module.

import Anthropic from "@anthropic-ai/sdk";
import { env } from "../../env";
import { TRANSLATION_SYSTEM_PROMPT, targetLanguageDescription, modeInstruction } from "../prompts";
import {
  attachFailure,
  type TranslationFailure,
  type TranslationFailureCode,
  type TranslationProviderInput,
  type TranslationProviderResult,
} from "./types";

let _client: Anthropic | null = null;
function client(): Anthropic {
  if (!_client) {
    _client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  }
  return _client;
}

// Test seam: lets unit tests inject a stub client. Production code path
// always uses the lazy `client()` above.
export function _setClientForTests(c: Anthropic | null) {
  _client = c;
}

// Anthropic pricing per 1M tokens. Conservative.
const PRICING_USD_PER_MTOKEN: Record<string, { input: number; output: number }> = {
  "claude-haiku-4-5-20251001": { input: 1.0, output: 5.0 },
  "claude-sonnet-4-6":         { input: 3.0, output: 15.0 },
};

function estimateCostCents(model: string, inputTokens: number, outputTokens: number): number {
  const p = PRICING_USD_PER_MTOKEN[model] ?? { input: 3.0, output: 15.0 };
  const usd = (inputTokens / 1_000_000) * p.input + (outputTokens / 1_000_000) * p.output;
  return Math.ceil(usd * 100);
}

function readSdkError(e: unknown): {
  status: number | null;
  type: string | null;
  message: string | null;
} {
  const any = e as Record<string, unknown> | null;
  if (!any || typeof any !== "object") return { status: null, type: null, message: null };
  const status = typeof any.status === "number" ? any.status : null;

  // Anthropic SDK shape: e.error?.error?.{type, message}  or  e.error?.{type, message}
  const errOuter = (any.error ?? null) as Record<string, unknown> | null;
  const errInner =
    errOuter && typeof errOuter === "object" && "error" in errOuter
      ? (errOuter.error as Record<string, unknown>)
      : errOuter;
  const type = errInner && typeof errInner.type === "string" ? errInner.type : null;
  const messageFromErr =
    errInner && typeof errInner.message === "string" ? errInner.message : null;
  const messageFromTop = typeof any.message === "string" ? any.message : null;

  return { status, type, message: messageFromErr ?? messageFromTop };
}

function categorizeProviderError(e: unknown): TranslationFailure {
  const sdk = readSdkError(e);
  const msg = (sdk.message ?? "").toLowerCase();

  let code: TranslationFailureCode = "provider_failed";
  if (sdk.status === 401 || sdk.status === 403) {
    code = "provider_auth_failed";
  } else if (
    sdk.status === 402 ||
    /credit|billing|insufficient|payment|balance is too low/.test(msg)
  ) {
    code = "provider_billing_failed";
  } else if (
    sdk.status === 404 ||
    /model.*(not[\s_-]?found|unavailable|does not exist|invalid model)/.test(msg)
  ) {
    code = "provider_model_unavailable";
  } else if (sdk.status === 400) {
    code = "provider_request_invalid";
  }

  return {
    phase: "provider_call",
    code,
    status: sdk.status,
    providerErrorType: sdk.type,
    providerErrorMessage: sdk.message,
  };
}

export async function callAnthropic(
  opts: TranslationProviderInput,
): Promise<TranslationProviderResult> {
  const { body, target, mode } = opts;
  const model = env.ANTHROPIC_MODEL;

  const userContent =
    `Target instruction: ${targetLanguageDescription(target)}\n\n` +
    `${modeInstruction(mode)}\n\n` +
    `Message body:\n${body}`;

  let response;
  try {
    response = await client().messages.create({
      model,
      max_tokens: 1024,
      system: TRANSLATION_SYSTEM_PROMPT,
      messages: [{ role: "user", content: userContent }],
    });
  } catch (e) {
    throw attachFailure("translation_provider_call_failed", categorizeProviderError(e));
  }

  const textBlock = response.content.find((c) => c.type === "text");
  const raw = textBlock && textBlock.type === "text" ? textBlock.text.trim() : "";
  if (!raw) {
    throw attachFailure("translation_provider_returned_empty", {
      phase: "json_parse",
      code: "translation_parse_failed",
      status: 200,
      providerErrorType: "empty_text_block",
      providerErrorMessage: "Provider returned no text block",
    });
  }

  let parsed: { translation?: unknown; sourceLanguage?: unknown; confidence?: unknown };
  try {
    parsed = JSON.parse(raw);
  } catch {
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) {
      throw attachFailure("translation_parse_failed", {
        phase: "json_parse",
        code: "translation_parse_failed",
        status: 200,
        providerErrorType: "non_json_output",
        providerErrorMessage: `First 80 chars of output: ${raw.slice(0, 80)}`,
      });
    }
    try {
      parsed = JSON.parse(match[0]);
    } catch {
      throw attachFailure("translation_parse_failed", {
        phase: "json_parse",
        code: "translation_parse_failed",
        status: 200,
        providerErrorType: "non_json_output_after_extraction",
        providerErrorMessage: `First 80 chars of output: ${raw.slice(0, 80)}`,
      });
    }
  }

  if (typeof parsed.translation !== "string" || parsed.translation.length === 0) {
    throw attachFailure("translation_missing_field", {
      phase: "json_parse",
      code: "translation_parse_failed",
      status: 200,
      providerErrorType: "missing_translation_field",
      providerErrorMessage: "Provider JSON missing or empty `translation` field",
    });
  }

  const inputTokens = response.usage.input_tokens;
  const outputTokens = response.usage.output_tokens;

  return {
    provider: "anthropic",
    translation: parsed.translation,
    sourceLanguage: typeof parsed.sourceLanguage === "string" ? parsed.sourceLanguage : "und",
    confidence: typeof parsed.confidence === "number" ? parsed.confidence : 0.7,
    modelUsed: model,
    estimatedCostCents: estimateCostCents(model, inputTokens, outputTokens),
    inputTokens,
    outputTokens,
  };
}
