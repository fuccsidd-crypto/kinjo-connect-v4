// Translation dispatcher. Picks a provider adapter based on
// env.TRANSLATION_PROVIDER and forwards the call. The route never imports
// adapters directly — it only sees this dispatcher and the shared types.
//
// Why a dispatcher: V4 needs to ship while Anthropic credits are pending.
// The mock provider keeps the auth/cache/rate-limit/audit spine functional
// and the UI demo'able with zero external cost. Switching providers is a
// one-env-var change, not a code change.

import { env } from "../env";
import { callMock } from "./providers/mock";
import { callAnthropic } from "./providers/anthropic";
import type {
  TranslationProviderInput,
  TranslationProviderResult,
} from "./providers/types";

export async function callTranslationModel(
  opts: TranslationProviderInput,
): Promise<TranslationProviderResult> {
  switch (env.TRANSLATION_PROVIDER) {
    case "mock":
      return callMock(opts);
    case "anthropic":
      return callAnthropic(opts);
    case "libretranslate":
      throw new Error(
        "TRANSLATION_PROVIDER=libretranslate is not implemented yet. Use 'mock' for dev or 'anthropic' once API credits are available.",
      );
  }
}

// Re-exports so the route's import surface stays stable.
export { readTranslationFailure } from "./providers/types";
export type {
  TranslationFailure,
  TranslationFailureCode,
  TranslationModeInput,
  TranslationProviderInput,
  TranslationProviderName,
  TranslationProviderResult,
} from "./providers/types";

// Phase 0 flag, surfaced for diagnostics.
export const PROMPT_CACHING_ENABLED = false;
