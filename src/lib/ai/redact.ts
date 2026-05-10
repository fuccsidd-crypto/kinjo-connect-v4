// PII redaction for translation. Honest scope:
//
//   ✓ caught:  emails, international phone numbers, JP postal codes (〒XXX-XXXX
//              and standalone XXX-XXXX surrounded by non-digit/non-hyphen),
//              credit-card-like 13–19 digit runs, chōme/banchi/-go forms in
//              both arabic and kanji digits ("3-2-1", "三丁目2番1号",
//              "三丁目二番一号", "3丁目2番1号").
//   ✗ NOT solved: Japanese addresses are messy. Building names, abbreviated
//              local forms, and historical addresses will slip through. This
//              module is a layered defense, not a privacy guarantee.
//
// Privacy model is staged disclosure. By default, addresses are redacted
// before the body is shown to the AI provider. Address-sharing only unlocks
// per-conversation when a booking has reached `BookingStatus.ACCEPTED+`.
// Phone, email, card, and postal redaction ALWAYS apply regardless of state.

export type RedactionContext = {
  // True when the conversation has at least one booking in
  // ACCEPTED / IN_PROGRESS / COMPLETED. When true we skip address redaction
  // (both sides have agreed; the address is the point).
  addressSharingUnlocked: boolean;
};

export type RedactionResult = {
  body: string;
  applied: boolean;
  // Counts by category, useful for audit metadata. Do NOT include matched values.
  counts: { email: number; phone: number; card: number; postal: number; address: number };
};

const RE_EMAIL = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;

// 13–19 consecutive digits, optionally split by spaces or dashes. Loose; we
// prefer false positives over leaking a card number.
const RE_CARD = /\b(?:\d[ -]?){13,19}\b/g;

// Phones (broad). Run BEFORE postal so the postal regex doesn't pick up
// fragments of phone numbers like "1234-5678" inside "+81 90-1234-5678".
//
// Inner separator is `[ -]+` (REQUIRED, not optional). Without this the regex
// backtracks: greedy `\d{1,4}` shortens itself to leave digits for the trailing
// `\d{2,5}`, turning a 2-group number like a postal "243-0432" into a fake
// 3-group phone "243-04-32". Requiring at least one space/dash between groups
// pins the matcher to real phone shapes (3+ groups separated by space/dash,
// optionally led by a country code).
const RE_PHONE = /(?:\+\d{1,3}[ -]?)?(?:\(?\d{1,4}\)?[ -]+){2,4}\d{2,5}/g;

// JP postal: optional 〒 then exactly XXX-XXXX. Negative-lookbehind/-lookahead
// for digits or hyphens prevents matching fragments inside longer phone runs
// (e.g. "1234-5678" must not look like a postal code).
const RE_POSTAL_JP = /(?<![\d-])〒?\s?\d{3}-\d{4}(?![\d-])/g;

// Numeric chōme-banchi-gō like "3-2-1" or "10-15-2".
const RE_ADDRESS_NUMERIC = /\b\d{1,3}-\d{1,3}-\d{1,4}\b/g;

// Kanji / mixed chōme-banchi-gō. Supports kanji digits (一二三四五六七八九十百千〇零)
// alongside arabic digits in any combination:
//   ・三丁目2番1号
//   ・三丁目二番一号
//   ・3丁目2番1号
//   ・1丁目2番3号
const KANJI_DIGITS = "一二三四五六七八九十百千〇零";
const RE_ADDRESS_KANJI = new RegExp(
  `[\\d${KANJI_DIGITS}]{1,4}\\s?丁目` +
    `(?:\\s?[\\d${KANJI_DIGITS}]{1,4}\\s?番)?` +
    `(?:\\s?[\\d${KANJI_DIGITS}]{1,4}\\s?号)?`,
  "g",
);

const TOKEN = {
  email:   "[REDACTED:EMAIL]",
  phone:   "[REDACTED:PHONE]",
  card:    "[REDACTED:CARD]",
  postal:  "[REDACTED:POSTAL]",
  address: "[REDACTED:ADDRESS]",
};

export function redactForTranslation(
  body: string,
  ctx: RedactionContext,
): RedactionResult {
  const counts = { email: 0, phone: 0, card: 0, postal: 0, address: 0 };
  let out = body;

  // Order matters.
  //   1. CARD first  — long digit runs, before phone could nibble them.
  //   2. EMAIL       — distinct shape; quick.
  //   3. PHONE       — broad; must run BEFORE postal.
  //   4. POSTAL      — tightened so it can't match phone fragments.
  //   5. ADDRESS     — only when locked.
  out = out.replace(RE_CARD, () => { counts.card++; return TOKEN.card; });
  out = out.replace(RE_EMAIL, () => { counts.email++; return TOKEN.email; });

  out = out.replace(RE_PHONE, (m) => {
    // Ignore short numeric runs (e.g. "12:30").
    const digits = m.replace(/\D/g, "");
    if (digits.length < 7) return m;
    counts.phone++;
    return TOKEN.phone;
  });

  out = out.replace(RE_POSTAL_JP, () => { counts.postal++; return TOKEN.postal; });

  if (!ctx.addressSharingUnlocked) {
    // Kanji form first (more specific tokens), then numeric.
    out = out.replace(RE_ADDRESS_KANJI, () => { counts.address++; return TOKEN.address; });
    out = out.replace(RE_ADDRESS_NUMERIC, () => { counts.address++; return TOKEN.address; });
  }

  const applied =
    counts.email + counts.phone + counts.card + counts.postal + counts.address > 0;
  return { body: out, applied, counts };
}
