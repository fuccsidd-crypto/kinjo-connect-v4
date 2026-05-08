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

export type TranslateErrorResponse = {
  error:
    | "unauthorized"
    | "forbidden"
    | "not_found"
    | "rate_limited"
    | "cost_capped"
    | "provider_error"
    | "bad_request";
  message: string;
  // For rate_limited: ISO timestamp when quota resets.
  resetAt?: string;
};
