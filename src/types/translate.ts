// Stable response shape for /api/translate. The frontend should depend only
// on this type, not on raw strings or status codes alone. New fields can be
// added; existing fields never change meaning.

export type TranslateResponse = {
  translation: string;
  sourceLanguage: string;
  target: string;
  provider: "anthropic";
  modelUsed: string | null;
  fromCache: boolean;
  confidence: number | null;
  redactionApplied: boolean;
  // Optional human-readable warning, e.g. low-confidence or redaction notice.
  warning: string | null;
};

// Categorized error shapes. Specific provider failures get their own code so
// dev diagnostics can tell auth from billing from model-unavailable, but all
// of them are surfaced as 502 to the client and the UI groups them under
// "translation unavailable".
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
