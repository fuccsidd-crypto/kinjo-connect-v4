// Server-side Anthropic call. Never imported from a client component.
//
// Phase 0 patch: prompt caching DISABLED. The system prompt is now a plain
// string. Re-enable in Phase 1 after pinning a known-good SDK version that
// supports `cache_control` on system content blocks. The cost of disabling
// caching is small (translation system prompt is ~1KB); the cost of a
// silent 400 from a shape mismatch is the bug you're reading right now.
//
// Errors from this function carry an `__translationFailure` property with
// `phase` ("provider_call" | "json_parse") and a categorized `code`. The
// route catches and logs that without exposing keys or raw bodies.

import Anthropic from "@anthropic-ai/sdk";
import { env } from "../env";
import { TRANSLATION_SYSTEM_PROMPT, targetLanguageDescription } from "./prompts";

let _client: Anthropic | null = null;
function client(): Anthropic {
  if (!_client) _client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  return _client;
}

export const PROMPT_CACHING_ENABLED = false; // Phase 0: explicitly off.

export type TranslationProviderResult = {
  translation: string;
  sourceLanguage: string;
  confidence: number;
  modelUsed: string;
  estimatedCostCents: number;
  inputTokens: number;
  outputTokens: number;
};

export type TranslationFailureCode =
  | "provider_auth_failed"        // 401 / 403
  | "provider_billing_failed"     // 402, insufficient credits
  | "provider_model_unavailable"  // 404, model_not_found
  | "provider_request_invalid"    // 400, malformed SDK request
  | "translation_parse_failed"    // provider returned 200 but body wasn't valid JSON
  | "provider_failed";            // truly unknown

export type TranslationFailure = {
  phase: "provider_call" | "json_parse";
  code: TranslationFailureCode;
  status: number | null;
  providerErrorType: string | null;
  providerErrorMessage: string | null;
};

// Haiku 4.5 / Sonnet 4.6 prices (USD per 1M tokens). Conservative.
const PRICING_USD_PER_MTOKEN: Record<string, { input: number; output: number }> = {
  "claude-haiku-4-5-20251001": { input: 1.0, output: 5.0 },
  "claude-sonnet-4-6":         { input: 3.0, output: 15.0 },
};

function estimateCostCents(model: string, inputTokens: number, outputTokens: number): number {
  const p = PRICING_USD_PER_MTOKEN[model] ?? { input: 3.0, output: 15.0 };
  const usd = (inputTokens / 1_000_000) * p.input + (outputTokens / 1_000_000) * p.output;
  return Math.ceil(usd * 100);
}

// Pick a stable subset of properties off whatever the SDK threw. Anthropic's
// SDK throws APIError subclasses with `.status`, `.error.error.{type,message}`,
// and `.message`. We never throw on missing fields — fall through to "provider_failed".
function readSdkError(e: unknown): {
  status: number | null;
  type: string | null;
  message: string | null;
} {
  const any = e as Record<string, unknown> | null;
  if (!any || typeof any !== "object") return { status: null, type: null, message: null };
  const status = typeof any.status === "number" ? any.status : null;

  // Anthropic SDK shape: e.error?.error?.type / .message  or  e.error?.type / .message
  const errOuter = (any.error ?? null) as Record<string, unknown> | null;
  const errInner = (errOuter && typeof errOuter === "object" && "error" in errOuter
    ? (errOuter.error as Record<string, unknown>)
    : errOuter) as Record<string, unknown> | null;
  const type = (errInner && typeof errInner.type === "string" ? errInner.type : null);
  const messageFromErr = (errInner && typeof errInner.message === "string" ? errInner.message : null);
  const messageFromTop = typeof any.message === "string" ? any.message : null;

  return { status, type, message: messageFromErr ?? messageFromTop };
}

function categorizeProviderError(e: unknown): TranslationFailure {
  const sdk = readSdkError(e);
  const msg = (sdk.message ?? "").toLowerCase();

  let code: TranslationFailureCode = "provider_failed";
  if (sdk.status === 401 || sdk.status === 403) code = "provider_auth_failed";
  else if (sdk.status === 402 || /credit|billing|insufficient|payment/.test(msg)) code = "provider_billing_failed";
  else if (sdk.status === 404 || /model.*(not[\s_-]?found|unavailable|does not exist|invalid model)/.test(msg)) code = "provider_model_unavailable";
  else if (sdk.status === 400) code = "provider_request_invalid";

  return {
    phase: "provider_call",
    code,
    status: sdk.status,
    providerErrorType: sdk.type,
    providerErrorMessage: sdk.message,
  };
}

function attachFailure(message: string, failure: TranslationFailure): Error {
  const err = new Error(message) as Error & { __translationFailure: TranslationFailure };
  err.__translationFailure = failure;
  return err;
}

/**
 * Calls Claude. Caller is responsible for redaction, auth, cache lookup, and
 * rate limits — this function does only the translation work.
 */
export async function callTranslationModel(opts: {
  body: string;
  target: string;
}): Promise<TranslationProviderResult> {
  const { body, target } = opts;
  const model = env.TRANSLATE_MODEL;

  const userContent =
    `Target instruction: ${targetLanguageDescription(target)}\n\n` +
    `Message body:\n${body}`;

  let response;
  try {
    response = await client().messages.create({
      model,
      max_tokens: 1024,
      // Plain string. No cache_control. See PROMPT_CACHING_ENABLED note above.
      system: TRANSLATION_SYSTEM_PROMPT,
      messages: [{ role: "user", content: userContent }],
    });
  } catch (e) {
    throw attachFailure("translation_provider_call_failed", categorizeProviderError(e));
  }

  // Find first text block. We don't expect tool_use / thinking blocks here.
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
    // Strict JSON was required; try to recover by extracting the first {...} block.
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
    translation: parsed.translation,
    sourceLanguage: typeof parsed.sourceLanguage === "string" ? parsed.sourceLanguage : "und",
    confidence: typeof parsed.confidence === "number" ? parsed.confidence : 0.7,
    modelUsed: model,
    estimatedCostCents: estimateCostCents(model, inputTokens, outputTokens),
    inputTokens,
    outputTokens,
  };
}

// Helper: route uses this to pull failure metadata off a thrown error
// without coupling to the class type or breaking when mocked in tests.
export function readTranslationFailure(e: unknown): TranslationFailure | null {
  if (!e || typeof e !== "object") return null;
  const candidate = (e as { __translationFailure?: unknown }).__translationFailure;
  if (!candidate || typeof candidate !== "object") return null;
  return candidate as TranslationFailure;
}
