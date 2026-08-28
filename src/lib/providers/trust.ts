// Trust score (v1).
//
// Heuristic guidance, NOT identity verification, NOT legal certification.
// The score is bounded [0..100] and deterministic given the same inputs,
// which makes it testable and snapshot-safe.
//
// Versioning rationale: trust formulas evolve. Persisting/exposing
// `scoreVersion: 1` lets future surfaces (admin dashboards, score history,
// migrations) interpret historical numbers correctly when v2 ships.

import type { ProviderVerificationStatus } from "@prisma/client";

// v2: completedJobsCount was removed as a scoring input. It was unproven
// denormalized demo data with no completed-Booking provenance, so it could
// inflate both the score and marketplace ranking. The formula now uses only
// provenance-backed signals (verification, vouches, and reviews tied to
// completed bookings). The version bump keeps historical/snapshot values
// unambiguous now that the formula's meaning changed.
export const TRUST_SCORE_VERSION = 2 as const;

export type TrustInputs = {
  verificationStatus: ProviderVerificationStatus;
  vouchCount: number;
  avgRating: number | null;
};

// Component caps:
//   verified bonus       0 or 30
//   vouches              0..30   (2 points per vouch, capped at 15 vouches)
//   avg rating           0..15   (3 points per star, 0 when no reviews)
// Total clamped to [0, 100], rounded. Max attainable is 75 in v2.
export function computeTrustScore(input: TrustInputs): number {
  const verifiedPts = input.verificationStatus === "VERIFIED" ? 30 : 0;
  const vouchPts = Math.min(Math.max(0, input.vouchCount), 15) * 2;
  const ratingPts = input.avgRating != null
    ? Math.min(Math.max(0, input.avgRating), 5) * 3
    : 0;
  const total = verifiedPts + vouchPts + ratingPts;
  return Math.max(0, Math.min(100, Math.round(total)));
}
