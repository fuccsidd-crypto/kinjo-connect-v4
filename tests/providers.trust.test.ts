// Trust score: deterministic, bounded, monotonic in the right places.
// The score is heuristic guidance — these tests pin its shape, not its
// exact "feel", so future tweaks under v1 must remain backward-compatible.

import { describe, it, expect } from "vitest";
import { computeTrustScore, TRUST_SCORE_VERSION } from "../src/lib/providers/trust";

describe("computeTrustScore", () => {
  it("is exposed as version 1", () => {
    expect(TRUST_SCORE_VERSION).toBe(1);
  });

  it("returns 0 when nothing is known", () => {
    expect(
      computeTrustScore({
        verificationStatus: "UNVERIFIED",
        vouchCount: 0,
        completedJobsCount: 0,
        avgRating: null,
      }),
    ).toBe(0);
  });

  it("clamps to [0, 100] for absurd inputs", () => {
    expect(
      computeTrustScore({
        verificationStatus: "VERIFIED",
        vouchCount: 100_000,
        completedJobsCount: 100_000,
        avgRating: 999,
      }),
    ).toBe(100);

    expect(
      computeTrustScore({
        verificationStatus: "UNVERIFIED",
        vouchCount: -10,
        completedJobsCount: -10,
        avgRating: -10,
      }),
    ).toBe(0);
  });

  it("verified providers score higher than unverified at equal evidence", () => {
    const base = {
      vouchCount: 5,
      completedJobsCount: 50,
      avgRating: 4.2,
    };
    const v = computeTrustScore({ verificationStatus: "VERIFIED", ...base });
    const u = computeTrustScore({ verificationStatus: "UNVERIFIED", ...base });
    expect(v).toBeGreaterThan(u);
  });

  it("is monotonic in vouchCount (up to cap)", () => {
    const fixed = {
      verificationStatus: "VERIFIED" as const,
      completedJobsCount: 0,
      avgRating: null,
    };
    const a = computeTrustScore({ ...fixed, vouchCount: 0 });
    const b = computeTrustScore({ ...fixed, vouchCount: 5 });
    const c = computeTrustScore({ ...fixed, vouchCount: 15 });
    expect(b).toBeGreaterThan(a);
    expect(c).toBeGreaterThanOrEqual(b);
  });

  it("is monotonic in completedJobsCount (up to cap)", () => {
    const fixed = {
      verificationStatus: "UNVERIFIED" as const,
      vouchCount: 0,
      avgRating: null,
    };
    const a = computeTrustScore({ ...fixed, completedJobsCount: 0 });
    const b = computeTrustScore({ ...fixed, completedJobsCount: 100 });
    const c = computeTrustScore({ ...fixed, completedJobsCount: 1000 });
    expect(b).toBeGreaterThan(a);
    expect(c).toBeGreaterThanOrEqual(b);
  });

  it("treats null avgRating as zero rating contribution", () => {
    const withNull = computeTrustScore({
      verificationStatus: "UNVERIFIED",
      vouchCount: 0,
      completedJobsCount: 0,
      avgRating: null,
    });
    const withZero = computeTrustScore({
      verificationStatus: "UNVERIFIED",
      vouchCount: 0,
      completedJobsCount: 0,
      avgRating: 0,
    });
    expect(withNull).toBe(withZero);
  });

  it("is deterministic across repeated calls", () => {
    const inp = {
      verificationStatus: "VERIFIED" as const,
      vouchCount: 8,
      completedJobsCount: 156,
      avgRating: 4.6,
    };
    const a = computeTrustScore(inp);
    const b = computeTrustScore(inp);
    const c = computeTrustScore(inp);
    expect(a).toBe(b);
    expect(b).toBe(c);
  });

  it("returns integer scores", () => {
    const s = computeTrustScore({
      verificationStatus: "VERIFIED",
      vouchCount: 7,
      completedJobsCount: 33,
      avgRating: 4.3,
    });
    expect(Number.isInteger(s)).toBe(true);
  });
});
