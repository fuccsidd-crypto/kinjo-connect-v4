import { describe, it, expect } from "vitest";
import { redactForTranslation } from "../src/lib/ai/redact";

const LOCKED = { addressSharingUnlocked: false };
const UNLOCKED = { addressSharingUnlocked: true };

describe("redactForTranslation", () => {
  it("redacts emails", () => {
    const r = redactForTranslation("Contact me at jane@example.com please", LOCKED);
    expect(r.applied).toBe(true);
    expect(r.body).toContain("[REDACTED:EMAIL]");
    expect(r.body).not.toContain("jane@example.com");
    expect(r.counts.email).toBe(1);
  });

  it("redacts JP postal codes", () => {
    const r = redactForTranslation("郵便番号は〒243-0432 です", LOCKED);
    expect(r.body).toContain("[REDACTED:POSTAL]");
    expect(r.counts.postal).toBe(1);
  });

  it("redacts numeric chōme/banchi addresses when locked", () => {
    const r = redactForTranslation("住所は3-2-1 です", LOCKED);
    expect(r.body).toContain("[REDACTED:ADDRESS]");
    expect(r.counts.address).toBe(1);
  });

  it("redacts kanji chōme/banchi addresses when locked", () => {
    const r = redactForTranslation("三丁目2番1号にお越しください", LOCKED);
    expect(r.body).toContain("[REDACTED:ADDRESS]");
    expect(r.body).not.toContain("三丁目");
    expect(r.counts.address).toBeGreaterThanOrEqual(1);
  });

  it.each([
    "三丁目2番1号",
    "三丁目二番一号",
    "3丁目2番1号",
    "1丁目2番3号",
  ])("redacts kanji/mixed address form %s when locked", (form) => {
    const r = redactForTranslation(`住所は${form}です`, LOCKED);
    expect(r.body).toContain("[REDACTED:ADDRESS]");
    expect(r.counts.address).toBeGreaterThanOrEqual(1);
  });

  it("redacts numeric 1-2-3 form when locked", () => {
    const r = redactForTranslation("1-2-3 にお越しください", LOCKED);
    expect(r.body).toContain("[REDACTED:ADDRESS]");
  });

  it("does NOT redact addresses when sharing is unlocked (post-acceptance)", () => {
    const r = redactForTranslation("住所は3-2-1 です", UNLOCKED);
    expect(r.body).not.toContain("[REDACTED:ADDRESS]");
    expect(r.body).toContain("3-2-1");
  });

  it("still redacts phone+email even when address-sharing is unlocked", () => {
    const r = redactForTranslation("Call me at +81 90-1234-5678 or hi@example.com", UNLOCKED);
    expect(r.body).toContain("[REDACTED:PHONE]");
    expect(r.body).toContain("[REDACTED:EMAIL]");
  });

  it("redacts a 16-digit credit-card-like run", () => {
    const r = redactForTranslation("Card: 4242 4242 4242 4242", LOCKED);
    expect(r.body).toContain("[REDACTED:CARD]");
    expect(r.counts.card).toBe(1);
  });

  it("returns applied=false when nothing matched", () => {
    const r = redactForTranslation("台所の蛇口が水漏れしています", LOCKED);
    expect(r.applied).toBe(false);
    expect(r.body).toBe("台所の蛇口が水漏れしています");
  });
});
