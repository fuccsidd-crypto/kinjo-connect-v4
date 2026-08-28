// Serializers — the only place a Prisma row turns into a public-facing
// `ProviderListItem` or `ProviderProfile`.
//
// Why this matters: public marketplace endpoints become permanent attack
// surfaces. Letting Prisma rows escape directly risks leaking internal
// fields whenever the schema grows (email, phone, stripeAccountId, audit
// metadata, etc.). All public response shaping flows through this file,
// and tests assert that forbidden fields never appear on the output.
//
// Add new fields HERE deliberately. Do not return raw Prisma rows.

import type { ProviderVerificationStatus } from "@prisma/client";
import {
  computeTrustScore,
  TRUST_SCORE_VERSION,
} from "./trust";
import type {
  ProfileListingStatus,
  ProviderListItem,
  ProviderProfile,
  PublicVouch,
  TrustPassport,
} from "./types";

// `verificationStatus` is read INTERNALLY here to compute the trust score and
// the narrow public `profileListing.status`. It is NEVER copied onto public
// output (see serializePublicProvider) — exposing the raw moderation enum
// would leak PENDING/REJECTED/SUSPENDED states. `completedJobsCount` is no
// longer selected at all: it is unproven demo data, removed from every public
// surface (output, score, sort) until completed-Booking provenance exists.
export type ProviderListRow = {
  id: string;
  displayName: string;
  displayNameJa: string | null;
  originCountry: string | null;
  bio: string | null;
  hourlyRate: number;
  verificationStatus: ProviderVerificationStatus;
  responseTimeAvgMin: number | null;
  videoIntroUrl: string | null;
  skills: { skillLabelJa: string; category: { slug: string } }[];
  languages: { language: string }[];
  serviceAreas: { prefecture: string; city: string }[];
  reviewsReceived: { rating: number }[];
  _count: { vouchesReceived: number; reviewsReceived: number };
};

// `vouchesReceived` is the real Prisma relation name on the Provider model.
// The public output key is still `vouches` (see serializePublicProviderProfile).
//
// `user` here is INTENTIONALLY narrowed to only the two booleans needed for
// Trust Passport v0 contact verification. The full User row must never reach
// this layer — see service.ts PUBLIC_PROFILE_SELECT.
export type ProviderProfileRow = ProviderListRow & {
  vouchesReceived: {
    id: string;
    voucher: { displayName: string | null };
  }[];
  user: {
    emailVerified: boolean;
    phoneVerified: boolean;
  };
};

function avgRatingFromRows(rows: { rating: number }[]): number | null {
  if (rows.length === 0) return null;
  const sum = rows.reduce((s, r) => s + r.rating, 0);
  // Round to 1 decimal place — UI never shows raw floats.
  return Math.round((sum / rows.length) * 10) / 10;
}

export function serializePublicProvider(p: ProviderListRow): ProviderListItem {
  const vouchCount = p._count.vouchesReceived;
  const reviewCount = p._count.reviewsReceived;
  const avgRating = avgRatingFromRows(p.reviewsReceived);
  const score = computeTrustScore({
    verificationStatus: p.verificationStatus,
    vouchCount,
    avgRating,
  });
  const categorySlugs = Array.from(
    new Set(p.skills.map((s) => s.category.slug)),
  ).sort();

  return {
    id: p.id,
    displayName: p.displayName,
    displayNameJa: p.displayNameJa,
    originCountry: p.originCountry,
    bio: p.bio,
    hourlyRate: p.hourlyRate,
    responseTimeAvgMin: p.responseTimeAvgMin,
    videoIntroUrl: p.videoIntroUrl,
    categorySlugs,
    languages: p.languages.map((l) => l.language),
    serviceAreas: p.serviceAreas.map((a) => ({
      prefecture: a.prefecture,
      city: a.city,
    })),
    skillsJa: p.skills.map((s) => s.skillLabelJa),
    trust: {
      vouchCount,
      reviewCount,
      avgRating,
      score,
      scoreVersion: TRUST_SCORE_VERSION,
    },
    profileListing: { status: profileListingStatusFor(p.verificationStatus) },
  };
}

export function serializePublicProviderProfile(
  p: ProviderProfileRow,
): ProviderProfile {
  const list = serializePublicProvider(p);
  const vouches: PublicVouch[] = p.vouchesReceived.map((v) => ({
    id: v.id,
    voucherDisplayName: v.voucher.displayName,
  }));
  const trustPassport = buildTrustPassport(p);
  return { ...list, vouches, trustPassport };
}

// Map Provider.verificationStatus to the NARROW public profile/listing status.
//
// This mapping is intentionally NOT "VERIFIED → reviewed" and NOT
// "VERIFIED → identity verified". verificationStatus, in this codebase,
// means the provider profile/listing has been approved for public display.
// It does NOT mean Kinjo manually reviewed trust, ran a background check,
// audited completed jobs, or verified identity documents.
//
// REJECTED and SUSPENDED collapse to "not_approved" alongside UNVERIFIED so
// that public output does not leak internal moderation state.
function profileListingStatusFor(
  v: ProviderVerificationStatus,
): ProfileListingStatus {
  if (v === "VERIFIED") return "approved";
  if (v === "PENDING") return "pending";
  return "not_approved";
}

// Pure resolver. Takes the narrow ProviderProfileRow and returns the v0
// Trust Passport. No DB calls, no side effects, deterministic.
//
// Anti-overclaim invariants enforced here:
//   - identity.idCheck                       always "unavailable"
//   - kinjoReview.status                     always "unavailable"
//   - skillEvidence.certificates / portfolio always "unavailable" + count 0
// These are not derived from verificationStatus — the workflows do not exist.
export function buildTrustPassport(p: ProviderProfileRow): TrustPassport {
  const emailVerified = p.user.emailVerified ? "verified" : "not_provided";
  const phoneVerified = p.user.phoneVerified ? "verified" : "not_provided";
  const serviceAreaListed =
    p.serviceAreas.length > 0 ? "self_declared" : "not_provided";

  const categoryCount = new Set(p.skills.map((s) => s.category.slug)).size;

  return {
    passportVersion: 1,
    basicProfile: {
      hasDisplayName: typeof p.displayName === "string" && p.displayName.length > 0,
      hasBio: typeof p.bio === "string" && p.bio.length > 0,
      languageCount: p.languages.length,
      serviceAreaCount: p.serviceAreas.length,
      categoryCount,
    },
    contact: {
      emailVerified,
      phoneVerified,
    },
    localPresence: {
      serviceAreaListed,
    },
    identity: {
      idCheck: "unavailable",
    },
    skillEvidence: {
      certificates: { status: "unavailable", count: 0 },
      portfolio: { status: "unavailable", count: 0 },
    },
    kinjoReview: {
      status: "unavailable",
    },
    profileListing: {
      status: profileListingStatusFor(p.verificationStatus),
    },
  };
}
