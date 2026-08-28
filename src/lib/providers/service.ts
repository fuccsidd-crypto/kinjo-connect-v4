// Provider service — the canonical pipeline for listing and reading public
// providers. Both `app/page.tsx` (homepage marketplace) and
// `app/api/providers/route.ts` (HTTP) MUST go through these functions.
//
// Centralization rationale: if pages and APIs construct their own Prisma
// queries the homepage and HTTP surfaces will silently drift on filter
// behavior, sort order, trust math, and field projection. This is the
// single source of truth.

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  buildProviderListOrderBy,
  buildProviderListWhere,
  PUBLIC_PROVIDER_WHERE,
} from "./query";
import { computeTrustScore, PUBLIC_TRUST_VOUCH_SOURCES } from "./trust";
import {
  serializePublicProvider,
  serializePublicProviderProfile,
} from "./serializers";
import type {
  ProviderFilters,
  ProviderListItem,
  ProviderProfile,
} from "./types";

// Only provenance-eligible vouches feed public trust signals (score, count,
// ranking, and displayed vouches). Synthetic/bulk sources (LEGACY_SEED,
// ADMIN_IMPORT) are excluded — see PUBLIC_TRUST_VOUCH_SOURCES. Composed into
// both the filtered `_count.vouchesReceived` and the displayed-vouch select so
// no synthetic vouch can inflate the score or appear on a profile.
const PUBLIC_VOUCH_WHERE = {
  source: { in: PUBLIC_TRUST_VOUCH_SOURCES },
} satisfies Prisma.VouchWhereInput;

// Hard cap on the trust-sort candidate scan. Trust scores must be computed
// in memory (the formula is derived, not stored), so we bound the DB read.
// Providers ranked outside this window may be missed — once the dataset
// grows past this limit, denormalize trustScore onto Provider and sort in
// SQL instead of in-process.
export const TRUST_SORT_SCAN_LIMIT = 500;

const PUBLIC_PROVIDER_SELECT = {
  id: true,
  displayName: true,
  displayNameJa: true,
  originCountry: true,
  bio: true,
  hourlyRate: true,
  // verificationStatus is selected for INTERNAL use only (trust score +
  // profileListing.status). It is never copied onto public output — see
  // serializers.ts.
  verificationStatus: true,
  responseTimeAvgMin: true,
  videoIntroUrl: true,
  skills: {
    select: { skillLabelJa: true, category: { select: { slug: true } } },
  },
  languages: { select: { language: true } },
  serviceAreas: { select: { prefecture: true, city: true } },
  reviewsReceived: { select: { rating: true } },
  // vouchesReceived count is filtered to provenance-eligible sources so
  // synthetic/bulk vouches never contribute to the public trust score/count.
  _count: {
    select: {
      vouchesReceived: { where: PUBLIC_VOUCH_WHERE },
      reviewsReceived: true,
    },
  },
} as const;

// `satisfies Prisma.ProviderSelect` validates this object against the
// generated schema at compile time. Writing `vouches` instead of the real
// relation name `vouchesReceived` would be caught here rather than only
// at runtime as a PrismaClientValidationError.
const PUBLIC_PROFILE_SELECT = {
  ...PUBLIC_PROVIDER_SELECT,
  vouchesReceived: {
    // Only provenance-eligible vouches are displayed publicly — synthetic/bulk
    // sources must not appear as social proof. `source` and `note` are also
    // intentionally NOT selected: internal provenance and free-text notes are
    // not part of the public contract. See PublicVouch in lib/providers/types.ts.
    where: PUBLIC_VOUCH_WHERE,
    select: {
      id: true,
      voucher: { select: { displayName: true } },
    },
    orderBy: { createdAt: "desc" } as const,
    take: 50,
  },
  // Trust Passport v0 — narrow user select. ONLY the two booleans needed for
  // contact-verification evidence. Never select email/phone/userId/stripe ids.
  // Widening this select is the single most likely way to leak PII; do not.
  user: {
    select: {
      emailVerified: true,
      phoneVerified: true,
    },
  },
} satisfies Prisma.ProviderSelect;

// Lightweight select for trust-sort pass 1 (scoring fields only).
const TRUST_SCORE_SELECT = {
  id: true,
  verificationStatus: true,
  reviewsReceived: { select: { rating: true } },
  // Filtered so the trust-sort scoring pass counts only eligible vouches.
  _count: { select: { vouchesReceived: { where: PUBLIC_VOUCH_WHERE } } },
} as const;

export async function listPublicProviders(
  filters: ProviderFilters,
): Promise<ProviderListItem[]> {
  // Every public list query is gated by PUBLIC_PROVIDER_WHERE so only
  // approved, active providers are visible. Filters are ANDed on top.
  const where: Prisma.ProviderWhereInput = {
    AND: [PUBLIC_PROVIDER_WHERE, buildProviderListWhere(filters)],
  };
  const orderBy = buildProviderListOrderBy(filters.sort);

  if (filters.sort === "trust") {
    // Two-pass bounded trust sort.
    //
    // Pass 1: fetch up to TRUST_SORT_SCAN_LIMIT candidates using only the
    // fields needed to compute trust scores. Score and rank in memory, then
    // slice to the requested page size to get the final set of IDs.
    //
    // `orderBy` here is the trust scan hint (vouch-count desc, id asc) from
    // buildProviderListOrderBy("trust"). This keeps the scan window
    // deterministic: with take + no orderBy the DB can return an arbitrary
    // 500, so two identical requests could return different result sets.
    //
    // Pass 2: fetch the full public payload for only those IDs, then
    // re-sort to restore trust order (DB order is not guaranteed on an IN
    // query).
    const scoring = await prisma.provider.findMany({
      where,
      orderBy,
      take: TRUST_SORT_SCAN_LIMIT,
      select: TRUST_SCORE_SELECT,
    });

    const ranked = scoring
      .map((r) => {
        const avgRating =
          r.reviewsReceived.length > 0
            ? r.reviewsReceived.reduce((s, rv) => s + rv.rating, 0) /
              r.reviewsReceived.length
            : null;
        return {
          id: r.id,
          score: computeTrustScore({
            verificationStatus: r.verificationStatus,
            vouchCount: r._count.vouchesReceived,
            avgRating,
          }),
          vouchCount: r._count.vouchesReceived,
        };
      })
      .sort(
        (a, b) =>
          b.score - a.score ||
          b.vouchCount - a.vouchCount ||
          a.id.localeCompare(b.id),
      );

    const pageIds = ranked.slice(0, filters.limit).map((r) => r.id);
    if (pageIds.length === 0) return [];

    // Pass 2 MUST re-apply PUBLIC_PROVIDER_WHERE, not just `id in pageIds`.
    // Between pass 1 and pass 2 a provider can become ineligible (listing
    // un-approved, or backing user SUSPENDED/DEACTIVATED). Without the predicate
    // here, such a provider — selected by pass 1 — would still be serialized
    // into the public payload. Re-gating closes that read window; the id filter
    // still restricts the result to the ranked page.
    const rows = await prisma.provider.findMany({
      where: { AND: [PUBLIC_PROVIDER_WHERE, { id: { in: pageIds } }] },
      select: PUBLIC_PROVIDER_SELECT,
    });

    const idOrder = new Map(pageIds.map((id, i) => [id, i]));
    rows.sort((a, b) => (idOrder.get(a.id) ?? 0) - (idOrder.get(b.id) ?? 0));

    return rows.map(serializePublicProvider);
  }

  const rows = await prisma.provider.findMany({
    where,
    orderBy,
    take: filters.limit,
    select: PUBLIC_PROVIDER_SELECT,
  });

  return rows.map(serializePublicProvider);
}

export async function getPublicProviderProfile(
  id: string,
): Promise<ProviderProfile | null> {
  // Defensive id validation: cuids are short. A 64-char ceiling stops
  // pathological lookups without coupling to cuid format.
  if (typeof id !== "string" || id.length === 0 || id.length > 64) {
    return null;
  }
  // findFirst (not findUnique) so the public-eligibility predicate is applied:
  // a non-public provider (UNVERIFIED/PENDING/REJECTED/SUSPENDED, or inactive
  // backing user) resolves to null → callers return a safe 404.
  const row = await prisma.provider.findFirst({
    where: { id, ...PUBLIC_PROVIDER_WHERE },
    select: PUBLIC_PROFILE_SELECT,
  });
  if (!row) return null;
  return serializePublicProviderProfile(row);
}
