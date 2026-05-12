// Shared types for translation provider adapters. Every adapter returns the
// same shape on success and attaches a TranslationFailure on thrown errors.

export type TranslationProviderName = "mock" | "anthropic" | "libretranslate";

// Mirrors prisma.TranslationMode. Kept as a string union here so this module
// stays free of a hard dependency on the generated Prisma enum.
export type TranslationModeInput = "NATURAL" | "POLITE" | "EASY_JA";

export type TranslationProviderInput = {
  body: string;
  target: string;
  mode: TranslationModeInput;
};

export type TranslationProviderResult = {
  provider: TranslationProviderName;
  translation: string;
  sourceLanguage: string;
  confidence: number;
  modelUsed: string | null;
  // Mock provider returns 0 — the route uses this to skip the cost guardrail
  // when the call was free.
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

// Helper: route uses this to pull failure metadata off a thrown error
// without coupling to a class type or breaking when mocked in tests.
export function readTranslationFailure(e: unknown): TranslationFailure | null {
  if (!e || typeof e !== "object") return null;
  const candidate = (e as { __translationFailure?: unknown }).__translationFailure;
  if (!candidate || typeof candidate !== "object") return null;
  return candidate as TranslationFailure;
}

export function attachFailure(message: string, failure: TranslationFailure): Error {
  const err = new Error(message) as Error & { __translationFailure: TranslationFailure };
  err.__translationFailure = failure;
  return err;
}
