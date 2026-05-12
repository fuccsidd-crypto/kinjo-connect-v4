// Mock translation provider — zero external API calls, zero cost,
// deterministic, no API key required. Default Phase 0 provider so V4
// development can continue without Anthropic API credits.
//
// Behavior:
//   - Seeded demo messages get realistic, hand-written translations for
//     en and ja-simple.
//   - Anything else gets a labeled placeholder like "[MOCK en] <body>" so
//     the UI clearly indicates this is dev data, not a real translation.
//   - Redaction tokens like [REDACTED:PHONE] flow through unchanged because
//     the labeled output simply wraps the original (already redacted) body.
//   - confidence is 1.0 — clearly artificial; the UI's "low confidence"
//     warning won't fire on mock data.

import type { TranslationProviderInput, TranslationProviderResult } from "./types";

// Test seam: most-recent input captured for assertions. Tests can read this
// to prove that mode was threaded all the way through the dispatcher.
let _lastInput: TranslationProviderInput | null = null;
export function _lastMockInput(): TranslationProviderInput | null {
  return _lastInput;
}
export function _resetMockProbe() {
  _lastInput = null;
}

// Realistic translations for the three demo conversation messages seeded by
// prisma/seed.ts. Keyed by the exact source body. Add more as the seed set
// grows.
const SEED_TRANSLATIONS: Record<string, Record<string, string>> = {
  "こんにちは！水道修理のご依頼ですね。どのような状況でしょうか？": {
    en: "Hello! A plumbing repair request, I see. What's the situation?",
    "ja-simple": "こんにちは。水道（すいどう）の修理（しゅうり）ですね。今、どんなことで困（こま）っていますか？",
    tl: "Kumusta! Pagkukumpuni ng tubig pala. Ano po ang sitwasyon?",
    vi: "Xin chào! Yêu cầu sửa ống nước phải không? Tình hình thế nào ạ?",
  },
  "台所の蛇口が水漏れしています。見てもらえますか？": {
    en: "The kitchen faucet is leaking. Could you come take a look?",
    "ja-simple": "台所（だいどころ）の蛇口（じゃぐち）から、水（みず）が漏（も）れています。見てもらえますか？",
    tl: "May tagas ang gripo sa kusina. Pwede po bang tingnan?",
    vi: "Vòi nước trong bếp bị rò rỉ. Anh có thể đến xem giúp không?",
  },
  "承知しました。明日の午前中はいかがですか？写真を送っていただけると、必要な部品を事前に準備できます。":
    {
      en: "Understood. How about tomorrow morning? If you could send a photo, I can prepare the necessary parts in advance.",
      "ja-simple":
        "わかりました。明日（あした）の午前中（ごぜんちゅう）はどうですか？写真（しゃしん）を送（おく）ってもらえると、部品（ぶひん）を準備（じゅんび）しておけます。",
      tl: "Naintindihan po. Kumusta sa umaga bukas? Kung makakapagpadala kayo ng litrato, mahahanda ko na ang kailangang piyesa.",
      vi: "Đã hiểu. Sáng mai có được không ạ? Nếu anh có thể gửi ảnh, tôi sẽ chuẩn bị sẵn các phụ tùng cần thiết.",
    },
};

function detectSourceLanguage(body: string): string {
  // Cheap heuristic: any CJK chars → ja, any Hangul → ko, otherwise und.
  // Mock data only — production uses provider-detected sourceLanguage.
  if (/[぀-ヿ一-鿿]/.test(body)) return "ja";
  if (/[가-힯]/.test(body)) return "ko";
  if (/[a-zA-Z]/.test(body)) return "en";
  return "und";
}

export async function callMock(
  opts: TranslationProviderInput,
): Promise<TranslationProviderResult> {
  const { body, target, mode } = opts;
  _lastInput = { body, target, mode };
  const seeded = SEED_TRANSLATIONS[body]?.[target];
  // Mode tag is only attached to the labeled fallback path so the realistic
  // seeded translations stay byte-identical to existing test expectations.
  // The persisted MessageTranslation row carries the authoritative mode.
  const modeTag = mode === "NATURAL" ? "" : `:${mode}`;
  const translation =
    seeded ?? `[MOCK ${target}${modeTag}] ${body}`;

  return {
    provider: "mock",
    translation,
    sourceLanguage: detectSourceLanguage(body),
    confidence: 1.0,
    modelUsed: "mock-deterministic",
    estimatedCostCents: 0,
    inputTokens: 0,
    outputTokens: 0,
  };
}
