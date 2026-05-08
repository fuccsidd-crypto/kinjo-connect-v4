// Server-side Anthropic call. Never imported from a client component.
// Uses prompt caching on the system prompt so repeated calls within ~5min
// hit the cache tier.

import Anthropic from "@anthropic-ai/sdk";
import { env } from "../env";
import { TRANSLATION_SYSTEM_PROMPT, targetLanguageDescription } from "./prompts";

let _client: Anthropic | null = null;
function client(): Anthropic {
  if (!_client) _client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  return _client;
}

export type TranslationProviderResult = {
  translation: string;
  sourceLanguage: string;
  confidence: number;
  modelUsed: string;
  // Rough cost estimate in USD cents. Used by the org-wide guardrail.
  estimatedCostCents: number;
  // Raw token usage for audit.
  inputTokens: number;
  outputTokens: number;
};

// Haiku 4.5 pricing (USD per 1M tokens) as of Phase 0 default. If you switch
// the model via TRANSLATE_MODEL env, update or override this. Numbers are
// intentionally conservative — better to over-estimate spend than burn money.
const PRICING_USD_PER_MTOKEN: Record<string, { input: number; output: number }> = {
  "claude-haiku-4-5-20251001": { input: 1.0, output: 5.0 },
  "claude-sonnet-4-6":         { input: 3.0, output: 15.0 },
};

function estimateCostCents(model: string, inputTokens: number, outputTokens: number): number {
  const p = PRICING_USD_PER_MTOKEN[model] ?? { input: 3.0, output: 15.0 }; // fallback to Sonnet rate
  const usd = (inputTokens / 1_000_000) * p.input + (outputTokens / 1_000_000) * p.output;
  return Math.ceil(usd * 100);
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

  const response = await client().messages.create({
    model,
    max_tokens: 1024,
    system: [
      {
        type: "text",
        text: TRANSLATION_SYSTEM_PROMPT,
        cache_control: { type: "ephemeral" },
      },
    ],
    messages: [{ role: "user", content: userContent }],
  });

  const textBlock = response.content.find((c) => c.type === "text");
  const raw = textBlock && textBlock.type === "text" ? textBlock.text.trim() : "";
  if (!raw) throw new Error("Translation provider returned empty response");

  let parsed: { translation: string; sourceLanguage?: string; confidence?: number };
  try {
    parsed = JSON.parse(raw);
  } catch {
    // The prompt requires strict JSON; if the model violated it once we still
    // try to recover by extracting the first {...} block.
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) throw new Error("Translation provider returned non-JSON output");
    parsed = JSON.parse(match[0]);
  }
  if (typeof parsed.translation !== "string" || parsed.translation.length === 0) {
    throw new Error("Translation missing `translation` field");
  }

  const inputTokens = response.usage.input_tokens;
  const outputTokens = response.usage.output_tokens;

  return {
    translation: parsed.translation,
    sourceLanguage: parsed.sourceLanguage ?? "und",
    confidence: typeof parsed.confidence === "number" ? parsed.confidence : 0.7,
    modelUsed: model,
    estimatedCostCents: estimateCostCents(model, inputTokens, outputTokens),
    inputTokens,
    outputTokens,
  };
}
