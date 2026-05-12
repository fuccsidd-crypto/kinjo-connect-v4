// Stable response shape for /api/translate. The frontend should depend only
// on this type, not on raw strings or status codes alone. New fields can be
// added; existing fields never change meaning.

export type TranslateProviderName = "mock" | "anthropic" | "libretranslate";

// Tone/register mode for a translation. Mirrors prisma.TranslationMode so the
// public API surface does not leak the enum source.
//   NATURAL  — default fluent translation
//   POLITE   — careful, respectful register
//   EASY_JA  — やさしい日本語 (Plain Japanese); Japanese targets only
export type TranslationMode = "NATURAL" | "POLITE" | "EASY_JA";

export const TRANSLATION_MODES: readonly TranslationMode[] = [
  "NATURAL",
  "POLITE",
  "EASY_JA",
] as const;

export const DEFAULT_TRANSLATION_MODE: TranslationMode = "NATURAL";

// Targets at which EASY_JA may be requested. Mirrors the project's existing
// language-code conventions (`ja-simple` already routes through the Plain
// Japanese prompt rider; `ja` accepts EASY_JA as a register dimension on top).
export const JAPANESE_TARGETS: readonly string[] = ["ja", "ja-simple"] as const;

export function isJapaneseTarget(target: string): boolean {
  return JAPANESE_TARGETS.includes(target);
}

export type TranslateResponse = {
  translation: string;
  sourceLanguage: string;
  target: string;
  mode: TranslationMode;
  // Which provider produced this translation. `null` means no translation
  // was performed (same-language short-circuit).
  provider: TranslateProviderName | null;
  modelUsed: string | null;
  fromCache: boolean;
  confidence: number | null;
  redactionApplied: boolean;
  // Optional human-readable warning, e.g. low-confidence or mock-mode notice.
  warning: string | null;
};

export type TranslateErrorCode =
  | "unauthorized"
  | "forbidden"
  | "not_found"
  | "rate_limited"
  | "cost_capped"
  | "bad_request"
  | "provider_auth_failed"
  | "provider_billing_failed"
  | "provider_model_unavailable"
  | "provider_request_invalid"
  | "translation_parse_failed"
  | "provider_failed";

export type TranslateErrorResponse = {
  error: TranslateErrorCode;
  message: string;
  // For rate_limited: ISO timestamp when quota resets.
  resetAt?: string;
};
