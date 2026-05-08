// Static client-safe data (language options, quick replies). Domain data
// (providers, categories) lives in Postgres and is fetched, not imported.

export const LANG_OPTIONS = [
  { code: "ja",        label: "日本語",          flag: "🇯🇵" },
  { code: "ja-simple", label: "やさしい日本語",   flag: "🇯🇵" },
  { code: "en",        label: "English",        flag: "🇬🇧" },
  { code: "tl",        label: "Tagalog",        flag: "🇵🇭" },
  { code: "vi",        label: "Tiếng Việt",     flag: "🇻🇳" },
  { code: "si",        label: "සිංහල",          flag: "🇱🇰" },
  { code: "hi",        label: "हिन्दी",            flag: "🇮🇳" },
  { code: "zh",        label: "中文",            flag: "🇨🇳" },
  { code: "ko",        label: "한국어",          flag: "🇰🇷" },
  { code: "pt",        label: "Português",      flag: "🇧🇷" },
] as const;

// Quick replies are still hardcoded in Phase 0. Phase 1: move to a DB table
// keyed by category so repair / tutor / cleaning each get their own.
// Marked as a deliberate temporary compromise.
export const QUICK_REPLIES_TODO_DB_BACKED = [
  "見積もりをお願いします",
  "いつ来られますか？",
  "写真を送ります",
  "ありがとうございます",
  "キャンセルしたいです",
  "詳しく教えてください",
];
