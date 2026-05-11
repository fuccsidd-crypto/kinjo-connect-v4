// Prisma where/orderBy builders for provider listing.
//
// Purely declarative — no DB calls live here. The service layer composes
// these with prisma.provider.findMany({...}) so query construction is
// unit-testable without a database.

import type { Prisma } from "@prisma/client";
import type { ProviderFilters, ProviderSort } from "./types";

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
      // re-sorts in memory. We hint with completedJobsCount so the pre-sort
      // window roughly aligns with the final order.
      return [{ completedJobsCount: "desc" }, { id: "asc" }];
  }
}
