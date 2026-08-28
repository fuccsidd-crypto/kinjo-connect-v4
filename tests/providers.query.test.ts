// Query builder tests. Pure functions — no DB needed.
//
// These pin the Prisma where/orderBy shape so accidental drift in
// filtering or sort behavior between the API and the homepage is caught
// at the query-construction layer.

import { describe, it, expect } from "vitest";
import {
  buildProviderListWhere,
  buildProviderListOrderBy,
  PUBLIC_PROVIDER_WHERE,
} from "../src/lib/providers/query";
import type { ProviderFilters } from "../src/lib/providers/types";

const empty: ProviderFilters = {
  q: null,
  category: null,
  language: null,
  prefecture: null,
  city: null,
  sort: "trust",
  limit: 24,
};

describe("buildProviderListWhere", () => {
  it("returns an empty where with no filters", () => {
    expect(buildProviderListWhere(empty)).toEqual({});
  });

  it("filters by category slug via skills.some.category.slug", () => {
    const w = buildProviderListWhere({ ...empty, category: "repair" }) as {
      AND: { skills: { some: { category: { slug: string } } } }[];
    };
    expect(w.AND[0]).toEqual({
      skills: { some: { category: { slug: "repair" } } },
    });
  });

  it("filters by language via languages.some.language", () => {
    const w = buildProviderListWhere({ ...empty, language: "vi" }) as {
      AND: { languages: { some: { language: string } } }[];
    };
    expect(w.AND[0]).toEqual({ languages: { some: { language: "vi" } } });
  });

  it("filters service area with both prefecture and city in a single row", () => {
    const w = buildProviderListWhere({
      ...empty,
      prefecture: "神奈川県",
      city: "海老名市",
    }) as { AND: { serviceAreas: { some: { prefecture: string; city: string } } }[] };
    expect(w.AND[0]).toEqual({
      serviceAreas: { some: { prefecture: "神奈川県", city: "海老名市" } },
    });
  });

  it("expands q into an OR over name/bio/skills", () => {
    const w = buildProviderListWhere({ ...empty, q: "水道" }) as {
      AND: { OR: unknown[] }[];
    };
    expect(Array.isArray(w.AND[0].OR)).toBe(true);
    expect(w.AND[0].OR.length).toBeGreaterThanOrEqual(4);
  });

  it("combines multiple filters in a single AND", () => {
    const w = buildProviderListWhere({
      ...empty,
      category: "repair",
      language: "en",
      q: "Arun",
    }) as { AND: unknown[] };
    expect(w.AND.length).toBe(3);
  });
});

describe("buildProviderListOrderBy", () => {
  it("rate_asc → ascending hourlyRate", () => {
    const o = buildProviderListOrderBy("rate_asc");
    expect(o[0]).toEqual({ hourlyRate: "asc" });
  });

  it("rate_desc → descending hourlyRate", () => {
    const o = buildProviderListOrderBy("rate_desc");
    expect(o[0]).toEqual({ hourlyRate: "desc" });
  });

  it("response_time → asc with nulls last", () => {
    const o = buildProviderListOrderBy("response_time") as {
      responseTimeAvgMin: { sort: string; nulls: string };
    }[];
    expect(o[0].responseTimeAvgMin).toEqual({ sort: "asc", nulls: "last" });
  });

  it("newest → createdAt desc", () => {
    const o = buildProviderListOrderBy("newest");
    expect(o[0]).toEqual({ createdAt: "desc" });
  });

  it("trust → provenance-clean admission order (createdAt desc + id; no raw vouch count)", () => {
    const o = buildProviderListOrderBy("trust");
    // The candidate-admission window MUST NOT be ordered by the raw
    // vouchesReceived relation count — that count includes excluded provenance
    // (LEGACY_SEED / ADMIN_IMPORT), and Prisma cannot source-filter a relation
    // _count in orderBy, so excluded sources could otherwise decide admission.
    // Admission uses only provenance-clean scalar fields, deterministically.
    expect(o[0]).toEqual({ createdAt: "desc" });
    expect(o.at(-1)).toEqual({ id: "asc" });
    const serialized = JSON.stringify(o);
    expect(serialized).not.toContain("vouchesReceived");
    expect(serialized).not.toContain("_count");
    expect(serialized).not.toContain("completedJobsCount");
  });

  it("every order chain ends with a stable id tiebreaker", () => {
    const sorts = ["trust", "rate_asc", "rate_desc", "response_time", "newest"] as const;
    for (const s of sorts) {
      const o = buildProviderListOrderBy(s);
      expect(o[o.length - 1]).toEqual({ id: "asc" });
    }
  });
});

describe("PUBLIC_PROVIDER_WHERE", () => {
  it("requires VERIFIED listing AND an ACTIVE backing user", () => {
    expect(PUBLIC_PROVIDER_WHERE).toEqual({
      verificationStatus: "VERIFIED",
      user: { is: { status: "ACTIVE" } },
    });
  });
});
