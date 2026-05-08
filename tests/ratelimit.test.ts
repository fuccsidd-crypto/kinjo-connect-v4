import { describe, it, expect, beforeEach } from "vitest";
import {
  checkAndConsume,
  costGuardrailRecord,
  costGuardrailRemaining,
  _resetForTests,
  _resetCostForTests,
} from "../src/lib/ratelimit";

describe("ratelimit.checkAndConsume", () => {
  beforeEach(() => {
    _resetForTests();
    _resetCostForTests();
  });

  it("allows under-limit calls and decrements remaining", () => {
    const r1 = checkAndConsume("user-a", "free");
    const r2 = checkAndConsume("user-a", "free");
    expect(r1.ok).toBe(true);
    expect(r2.ok).toBe(true);
    if (r1.ok && r2.ok) expect(r2.remaining).toBe(r1.remaining - 1);
  });

  it("blocks at limit and returns resetAt", () => {
    // Force tiny limit
    process.env.TRANSLATE_LIMIT_FREE_PER_DAY = "2";
    // Re-import to pick up env, but our env module caches — simpler: walk to the cap.
    let last = checkAndConsume("user-cap", "free");
    while (last.ok && last.remaining > 0) {
      last = checkAndConsume("user-cap", "free");
    }
    const denied = checkAndConsume("user-cap", "free");
    expect(denied.ok).toBe(false);
    if (!denied.ok) {
      expect(denied.remaining).toBe(0);
      expect(typeof denied.resetAt).toBe("string");
    }
  });

  it("admin tier never blocks", () => {
    for (let i = 0; i < 10; i++) {
      const r = checkAndConsume("user-admin", "admin");
      expect(r.ok).toBe(true);
    }
  });
});

describe("cost guardrail", () => {
  beforeEach(() => _resetCostForTests());

  it("records and counts down toward the cap", () => {
    const before = costGuardrailRemaining();
    costGuardrailRecord(50);
    expect(costGuardrailRemaining()).toBe(before - 50);
  });

  it("never returns negative remaining", () => {
    costGuardrailRecord(1_000_000);
    expect(costGuardrailRemaining()).toBe(0);
  });
});
