// Public marketplace types. These define the contract every surface
// (homepage, API, future profile screens) must consume. No Prisma types
// leak past the serializer — the only thing pages and the API see is
// `ProviderListItem` / `ProviderProfile`.
//
// Trust scores are versioned (`scoreVersion`) so we can evolve the formula
// without ambiguity in stored snapshots or client-rendered values.

export const ALLOWED_SORTS = [
  "trust",
  "rate_asc",
  "rate_desc",
  "response_time",
  "newest",
] as const;

export type ProviderSort = (typeof ALLOWED_SORTS)[number];

export type ProviderFilters = {
  q: string | null;
  category: string | null; // category slug
  language: string | null; // BCP47-ish code
  prefecture: string | null;
  city: string | null;
  sort: ProviderSort;
  limit: number;
};

export type TrustSnapshot = {
  vouchCount: number;
  reviewCount: number;
  avgRating: number | null; // 1..5, null when no reviews
  score: number; // 0..100, integer
  scoreVersion: 2;
};

export type ServiceAreaPublic = {
  prefecture: string;
  city: string;
};

export type ProviderListItem = {
  id: string;
  displayName: string;
  displayNameJa: string | null;
  originCountry: string | null;
  bio: string | null;
  hourlyRate: number;
  responseTimeAvgMin: number | null;
  videoIntroUrl: string | null;
  categorySlugs: string[];
  languages: string[];
  serviceAreas: ServiceAreaPublic[];
  skillsJa: string[];
  trust: TrustSnapshot;
  // Narrow, collapsed public listing-approval status. This is the ONLY public
  // surface for Provider.verificationStatus — the raw moderation enum is never
  // exposed. "not_approved" collapses UNVERIFIED/REJECTED/SUSPENDED so internal
  // moderation state cannot be inferred.
  profileListing: { status: ProfileListingStatus };
};

// Public vouch shape: display name only.
// `source` (BOOKING/NEIGHBOR/ADMIN_IMPORT/LEGACY_SEED) is internal provenance
// and must NOT escape the API. `note` is free-text submitted by the voucher
// and is also excluded — it may contain PII or identifying information and
// is not part of the public contract.
export type PublicVouch = {
  id: string;
  voucherDisplayName: string | null;
};

export type ProviderProfile = ProviderListItem & {
  vouches: PublicVouch[];
  trustPassport: TrustPassport;
};

// ─── Trust Passport v0 ───────────────────────────────────────────────────────
//
// Layered, evidence-specific trust surface. Each field declares its own
// provenance so the UI cannot accidentally render self-declared data with the
// same affordance as platform-verified data.
//
// Semantics, hard-baked:
//   - "verified"      — platform-confirmed evidence (e.g. emailVerified flag).
//   - "self_declared" — user-supplied profile data; NOT a verification claim.
//   - "not_provided"  — capability exists, but this provider has not supplied
//                       it. Phrase neutrally; never punitive.
//   - "unavailable"   — capability does not exist in v0. Future state.
//
// Critical anti-overclaim invariants enforced by the resolver and tests:
//   - identity.idCheck is ALWAYS "unavailable" in v0 (no ID workflow exists).
//   - kinjoReview.status is ALWAYS "unavailable" in v0 (no manual review
//     workflow exists). Provider.verificationStatus does NOT imply manual
//     Kinjo trust review.
//   - certificates and portfolio are ALWAYS "unavailable" in v0.
//   - profileListing.status is the ONLY thing Provider.verificationStatus
//     maps to publicly, and it is explicitly profile/listing approval —
//     NOT identity verification, NOT background check, NOT trust review.

export type TrustEvidenceStatus =
  | "verified"
  | "self_declared"
  | "not_provided"
  | "unavailable";

export type ProfileListingStatus =
  | "approved"      // Provider.verificationStatus === VERIFIED
  | "pending"       // Provider.verificationStatus === PENDING
  | "not_approved"; // UNVERIFIED, REJECTED, SUSPENDED — collapsed; do not
                    // distinguish publicly (avoids leaking moderation state)

export type KinjoReviewStatus = "unavailable";

export type IdCheckStatus = "unavailable";

export type TrustPassport = {
  passportVersion: 1;

  // Level 0 — self-declared profile completeness signals.
  // These are NOT verification. The UI must label them as profile info.
  basicProfile: {
    hasDisplayName: boolean;
    hasBio: boolean;
    languageCount: number;
    serviceAreaCount: number;
    categoryCount: number;
  };

  // Level 1 — contact verification (booleans derived from User flags).
  // The actual email/phone values are NEVER included.
  contact: {
    emailVerified: TrustEvidenceStatus; // "verified" | "not_provided"
    phoneVerified: TrustEvidenceStatus; // "verified" | "not_provided"
  };

  // Level 2 — local presence (service area listing).
  // We do NOT have address verification. Listed ≠ verified.
  localPresence: {
    serviceAreaListed: TrustEvidenceStatus; // "self_declared" | "not_provided"
  };

  // Level 3 — identity check. No ID workflow exists in v0.
  identity: {
    idCheck: IdCheckStatus; // always "unavailable"
  };

  // Level 4 — skill evidence. No provenance-backed skill evidence exists in
  // v0. completedJobsCount was removed: it had no completed-Booking provenance
  // and must not be presented publicly as earned/platform-recorded evidence
  // until that provenance exists. Certificates and portfolio are explicitly
  // "unavailable" with count 0.
  skillEvidence: {
    certificates: { status: "unavailable"; count: 0 };
    portfolio: { status: "unavailable"; count: 0 };
  };

  // Level 5 — Kinjo trust review. No manual review workflow exists in v0.
  // verificationStatus does NOT map here. This stays "unavailable" until a
  // real review workflow ships.
  kinjoReview: {
    status: KinjoReviewStatus; // always "unavailable"
  };

  // Separate, narrowly-scoped public surface for Provider.verificationStatus.
  // This means ONLY "the provider profile/listing has been approved for
  // public display" — it does NOT imply identity verification, manual trust
  // review, dispute review, background check, or completed-job audit.
  profileListing: {
    status: ProfileListingStatus;
  };
};
