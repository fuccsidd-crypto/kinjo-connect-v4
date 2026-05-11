// Public marketplace types. These define the contract every surface
// (homepage, API, future profile screens) must consume. No Prisma types
// leak past the serializer — the only thing pages and the API see is
// `ProviderListItem` / `ProviderProfile`.
//
// Trust scores are versioned (`scoreVersion`) so we can evolve the formula
// without ambiguity in stored snapshots or client-rendered values.

import type { ProviderVerificationStatus } from "@prisma/client";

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
  scoreVersion: 1;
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
  verificationStatus: ProviderVerificationStatus;
  responseTimeAvgMin: number | null;
  completedJobsCount: number;
  videoIntroUrl: string | null;
  categorySlugs: string[];
  languages: string[];
  serviceAreas: ServiceAreaPublic[];
  skillsJa: string[];
  trust: TrustSnapshot;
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
};
