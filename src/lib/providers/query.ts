// Prisma where/orderBy builders for provider listing.
//
// Purely declarative — no DB calls live here. The service layer composes
// these with prisma.provider.findMany({...}) so query construction is
// unit-testable without a database.

import type { Prisma } from "@prisma/client";
import type { ProviderFilters, ProviderSort } from "./types";

// Single source of truth for "may this provider be shown / contacted by the
// public?". A provider is public only when its listing is approved
// (verificationStatus === VERIFIED) AND its backing user account is ACTIVE
// (not SUSPENDED/DEACTIVATED). Every public read path — list, profile, count,
// and conversation-start provider lookup — MUST compose this predicate so the
// surfaces cannot drift. Do not inline `verificationStatus: "VERIFIED"`
// anywhere else; reuse this.
export const PUBLIC_PROVIDER_WHERE: Prisma.ProviderWhereInput = {
  verificationStatus: "VERIFIED",
  user: { is: { status: "ACTIVE" } },
};

export function buildProviderListWhere(f: ProviderFilters): Prisma.ProviderWhereInput {
  const and: Prisma.ProviderWhereInput[] = [];

  if (f.category) {
    and.push({ skills: { some: { category: { slug: f.category } } } });
  }
  if (f.language) {
    and.push({ languages: { some: { language: f.language } } });
  }
  // Service area: prefecture+city must match the same row (AND inside one
  // serviceArea), not "any provider with at least one match per facet".
  if (f.prefecture || f.city) {
    const area: Prisma.ServiceAreaWhereInput = {};
    if (f.prefecture) area.prefecture = f.prefecture;
    if (f.city) area.city = f.city;
    and.push({ serviceAreas: { some: area } });
  }
  if (f.q) {
    const q = f.q;
    and.push({
      OR: [
        { displayName: { contains: q, mode: "insensitive" } },
        { displayNameJa: { contains: q } },
        { originCountry: { contains: q } },
        { bio: { contains: q } },
        { skills: { some: { skillLabelJa: { contains: q } } } },
      ],
    });
  }
  return and.length ? { AND: and } : {};
}

export function buildProviderListOrderBy(
  sort: ProviderSort,
): Prisma.ProviderOrderByWithRelationInput[] {
  // `id` tertiary keeps results stable across runs/tests.
  switch (sort) {
    case "rate_asc":
      return [{ hourlyRate: "asc" }, { id: "asc" }];
    case "rate_desc":
      return [{ hourlyRate: "desc" }, { id: "asc" }];
    case "response_time":
      return [
        { responseTimeAvgMin: { sort: "asc", nulls: "last" } },
        { id: "asc" },
      ];
    case "newest":
      return [{ createdAt: "desc" }, { id: "asc" }];
    case "trust":
    default:
      // Trust requires post-aggregation by computed score; the service layer
      // re-sorts in memory. The DB orderBy here only shapes the bounded
      // candidate-admission window (TRUST_SORT_SCAN_LIMIT).
      //
      // It MUST NOT order by the raw `vouchesReceived` relation count: that
      // count includes excluded provenance (LEGACY_SEED / ADMIN_IMPORT), and
      // Prisma's orderBy cannot apply a source filter to a relation `_count`
      // (filtered aggregates aren't available in orderBy). Ordering by the raw
      // count would let excluded sources decide which providers enter the
      // scoring window. So admission uses only provenance-clean scalar fields:
      // `createdAt` desc (recency) with an `id` tiebreaker for full
      // determinism. `completedJobsCount` is likewise not used.
      //
      // Approximation: when eligible candidates exceed the scan limit, the
      // window is admitted by recency, not by score — a provider outside the
      // newest-N may be under-ranked. This is the same bounded-scan trade-off
      // documented in service.ts; it is provenance-clean and deterministic, and
      // is superseded when a denormalized trustScore column enables SQL sorting.
      return [{ createdAt: "desc" }, { id: "asc" }];
  }
}
