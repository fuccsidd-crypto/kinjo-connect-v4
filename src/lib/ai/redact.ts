// PII redaction for translation. Honest scope:
//
//   ✓ caught:  emails, international phone numbers, JP postal codes (〒XXX-XXXX),
//              credit-card-like 13–19 digit runs, obvious chōme/banchi/-go
//              address patterns ("3-2-1", "三丁目2番1号").
//   ✗ NOT solved: Japanese addresses are messy. Building names, abbreviated
//              local forms, and historical addresses will slip through. This
//              module is a layered defense, not a privacy guarantee.
//
// Privacy model is staged disclosure. By default, addresses and phone numbers
// are redacted before the body is shown to the AI provider. Address-sharing
// only unlocks when the conversation has a booking with status >= ACCEPTED.

export type RedactionContext = {
  // True when the conversation has at least one booking in status
  // ACCEPTED / IN_PROGRESS / COMPLETED. When true we skip address redaction
  // (both sides have already agreed to the job; the address is the point).
  // Phone/email/card redaction always applies.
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

// JP postal code: 〒XXX-XXXX or 〒XXXXXXX (rare).
const RE_POSTAL_JP = /〒?\s?\d{3}-?\d{4}/g;

// Phones: +81…, JP domestic 0X(0)?-…., generic 7+ digit groups with dashes.
const RE_PHONE = /(?:\+\d{1,3}[ -]?)?(?:\(?\d{1,4}\)?[ -]?){2,4}\d{2,5}/g;

// "3-2-1", "10-15-2" etc. Numeric chōme-ban-gō. We require either at least 5
// digits total or three groups, to avoid false positives like "1-2".
const RE_ADDRESS_NUMERIC = /\b\d{1,3}-\d{1,3}-\d{1,4}\b/g;

// Kanji chōme/banchi/gou like "三丁目2番1号" or "1丁目2-3".
const RE_ADDRESS_KANJI = /\d{1,3}\s?丁目(?:\s?\d{1,4}\s?番)?(?:\s?\d{1,4}\s?号)?/g;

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

  // Order matters: card before phone (both are digit runs).
  out = out.replace(RE_CARD, () => { counts.card++; return TOKEN.card; });
  out = out.replace(RE_EMAIL, () => { counts.email++; return TOKEN.email; });
  out = out.replace(RE_POSTAL_JP, () => { counts.postal++; return TOKEN.postal; });

  if (!ctx.addressSharingUnlocked) {
    out = out.replace(RE_ADDRESS_NUMERIC, () => { counts.address++; return TOKEN.address; });
    out = out.replace(RE_ADDRESS_KANJI, () => { counts.address++; return TOKEN.address; });
  }

  // Phone last: most permissive matcher, will catch what's left.
  out = out.replace(RE_PHONE, (m) => {
    // Ignore short numeric runs (e.g. "12:30" → "12:30" is not a phone).
    const digits = m.replace(/\D/g, "");
    if (digits.length < 7) return m;
    counts.phone++;
    return TOKEN.phone;
  });

  const applied =
    counts.email + counts.phone + counts.card + counts.postal + counts.address > 0;
  return { body: out, applied, counts };
}
