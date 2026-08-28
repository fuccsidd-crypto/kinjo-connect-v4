// Trust score: deterministic, bounded, monotonic in the right places.
// The score is heuristic guidance — these tests pin its shape, not its
// exact "feel".
//
// v2: completedJobsCount was removed as a scoring input (it had no
// completed-Booking provenance). These tests pin that it cannot influence the
// score, and that the version reflects the formula change.

import { describe, it, expect } from "vitest";
import {
  computeTrustScore,
  TRUST_SCORE_VERSION,
  PUBLIC_TRUST_VOUCH_SOURCES,
} from "../src/lib/providers/trust";

describe("computeTrustScore", () => {
  it("is exposed as version 2", () => {
    expect(TRUST_SCORE_VERSION).toBe(2);
  });

  it("returns 0 when nothing is known", () => {
    expect(
      computeTrustScore({
        verificationStatus: "UNVERIFIED",
        vouchCount: 0,
        avgRating: null,
      }),
    ).toBe(0);
  });

  it("clamps to [0, 100] for absurd inputs", () => {
    expect(
      computeTrustScore({
        verificationStatus: "VERIFIED",
        vouchCount: 100_000,
        avgRating: 999,
      }),
    ).toBe(75); // v2 ceiling: verified 30 + vouches 30 + rating 15

    expect(
      computeTrustScore({
        verificationStatus: "UNVERIFIED",
        vouchCount: -10,
        avgRating: -10,
      }),
    ).toBe(0);
  });

  it("verified providers score higher than unverified at equal evidence", () => {
    const base = { vouchCount: 5, avgRating: 4.2 };
    const v = computeTrustScore({ verificationStatus: "VERIFIED", ...base });
    const u = computeTrustScore({ verificationStatus: "UNVERIFIED", ...base });
    expect(v).toBeGreaterThan(u);
  });

  it("is monotonic in vouchCount (up to cap)", () => {
    const fixed = { verificationStatus: "VERIFIED" as const, avgRating: null };
    const a = computeTrustScore({ ...fixed, vouchCount: 0 });
    const b = computeTrustScore({ ...fixed, vouchCount: 5 });
    const c = computeTrustScore({ ...fixed, vouchCount: 15 });
    expect(b).toBeGreaterThan(a);
    expect(c).toBeGreaterThanOrEqual(b);
  });

  it("treats null avgRating as zero rating contribution", () => {
    const withNull = computeTrustScore({
      verificationStatus: "UNVERIFIED",
      vouchCount: 0,
      avgRating: null,
    });
    const withZero = computeTrustScore({
      verificationStatus: "UNVERIFIED",
      vouchCount: 0,
      avgRating: 0,
    });
    expect(withNull).toBe(withZero);
  });

  it("is deterministic across repeated calls", () => {
    const inp = {
      verificationStatus: "VERIFIED" as const,
      vouchCount: 8,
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
      avgRating: 4.3,
    });
    expect(Number.isInteger(s)).toBe(true);
  });

  // ── Provenance guard: completedJobsCount must NOT influence the score ──────
  it("ignores completedJobsCount drift — it is not a scoring input", () => {
    const base = {
      verificationStatus: "VERIFIED" as const,
      vouchCount: 5,
      avgRating: 4,
    };
    const without = computeTrustScore(base);
    // Inject a wildly different completedJobsCount via a loosened type. If the
    // formula ever reads it again, this assertion fails.
    const withDrift = computeTrustScore({
      ...base,
      completedJobsCount: 99_999,
    } as unknown as Parameters<typeof computeTrustScore>[0]);
    expect(withDrift).toBe(without);
  });
});

describe("PUBLIC_TRUST_VOUCH_SOURCES", () => {
  it("is an explicit allowlist of provenance-eligible vouch sources", () => {
    // Organically created, per-vouch provenance → eligible.
    expect(PUBLIC_TRUST_VOUCH_SOURCES).toContain("BOOKING");
    expect(PUBLIC_TRUST_VOUCH_SOURCES).toContain("NEIGHBOR");
  });

  it("excludes synthetic/bulk sources so they cannot inflate public trust", () => {
    // Synthetic demo data and bulk admin-asserted imports → excluded.
    expect(PUBLIC_TRUST_VOUCH_SOURCES).not.toContain("LEGACY_SEED");
    expect(PUBLIC_TRUST_VOUCH_SOURCES).not.toContain("ADMIN_IMPORT");
  });
});
