// Stable response shape for /api/translate. The frontend should depend only
// on this type, not on raw strings or status codes alone. New fields can be
// added; existing fields never change meaning.

export type TranslateProviderName = "mock" | "anthropic" | "libretranslate";

export type TranslateResponse = {
  translation: string;
  sourceLanguage: string;
  target: string;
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
