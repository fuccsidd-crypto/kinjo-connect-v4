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
      // re-sorts in memory. The DB orderBy here only shapes the deterministic
      // scan window. We hint with vouch count (a provenance-backed signal that
      // contributes to the score) so the window roughly aligns with the final
      // order. completedJobsCount is deliberately NOT used — it is unproven
      // demo data and must not influence ranking until backed by completed
      // Booking provenance.
      return [{ vouchesReceived: { _count: "desc" } }, { id: "asc" }];
  }
}
