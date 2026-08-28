// /api/providers list route — end-to-end with prisma mocked.
//
// Coverage:
//   - returns 200 with items wrapped in { items, filters }
//   - public projection: forbidden fields never appear
//   - malformed sort falls back to "trust"
//   - malformed limit clamps to MAX_LIMIT / falls back to default
//   - large q strings are bounded
//   - category/language facets reach Prisma in the expected shape
//   - trust mode sorts in memory by computed score (post-aggregation)

import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Prisma mock ────────────────────────────────────────────────────────────

type FindManyArgs = {
  where?: unknown;
  orderBy?: unknown;
  take?: number;
  select?: unknown;
};

const dbState = {
  findManyCalls: [] as FindManyArgs[],
  rows: [] as Array<{
    id: string;
    displayName: string;
    displayNameJa: string | null;
    originCountry: string | null;
    bio: string | null;
    hourlyRate: number;
    verificationStatus: "VERIFIED" | "UNVERIFIED";
    responseTimeAvgMin: number | null;
    videoIntroUrl: string | null;
    skills: { skillLabelJa: string; category: { slug: string } }[];
    languages: { language: string }[];
    serviceAreas: { prefecture: string; city: string }[];
    reviewsReceived: { rating: number }[];
    _count: { vouchesReceived: number; reviewsReceived: number };
  }>,
};

vi.mock("../src/lib/db", () => ({
  prisma: {
    provider: {
      findMany: async (args: FindManyArgs) => {
        dbState.findManyCalls.push(args);
        return dbState.rows;
      },
    },
  },
}));

import { GET } from "../src/app/api/providers/route";
import type { ProvidersListResponse } from "../src/app/api/providers/route";
import { TRUST_SORT_SCAN_LIMIT } from "../src/lib/providers/service";

function makeReq(qs = ""): Request {
  const url = qs.length > 0
    ? `http://localhost/api/providers?${qs}`
    : "http://localhost/api/providers";
  return new Request(url, { method: "GET" });
}

function row(over: Partial<(typeof dbState.rows)[number]>): (typeof dbState.rows)[number] {
  return {
    id: over.id ?? "p1",
    displayName: over.displayName ?? "Test Provider",
    displayNameJa: over.displayNameJa ?? null,
    originCountry: over.originCountry ?? null,
    bio: over.bio ?? null,
    hourlyRate: over.hourlyRate ?? 3000,
    verificationStatus: over.verificationStatus ?? "VERIFIED",
    responseTimeAvgMin: over.responseTimeAvgMin ?? 60,
    videoIntroUrl: over.videoIntroUrl ?? null,
    skills: over.skills ?? [],
    languages: over.languages ?? [],
    serviceAreas: over.serviceAreas ?? [],
    reviewsReceived: over.reviewsReceived ?? [],
    _count: over._count ?? { vouchesReceived: 0, reviewsReceived: 0 },
  };
}

beforeEach(() => {
  dbState.findManyCalls = [];
  dbState.rows = [
    row({
      id: "p-arun",
      displayName: "Arun",
      hourlyRate: 3500,
      verificationStatus: "VERIFIED",
      _count: { vouchesReceived: 8, reviewsReceived: 0 },
      skills: [{ skillLabelJa: "水道修理", category: { slug: "repair" } }],
      languages: [{ language: "ja" }, { language: "en" }],
    }),
    row({
      id: "p-yuki",
      displayName: "Yuki",
      hourlyRate: 2500,
      verificationStatus: "VERIFIED",
      _count: { vouchesReceived: 9, reviewsReceived: 0 },
      skills: [{ skillLabelJa: "英語指導", category: { slug: "tutor" } }],
      languages: [{ language: "ja" }, { language: "en" }],
    }),
    row({
      id: "p-kenji",
      displayName: "Kenji",
      hourlyRate: 4000,
      verificationStatus: "VERIFIED",
      _count: { vouchesReceived: 15, reviewsReceived: 0 },
      skills: [{ skillLabelJa: "大工仕事", category: { slug: "repair" } }],
      languages: [{ language: "ja" }],
    }),
  ];
});

describe("GET /api/providers", () => {
  it("returns 200 with items + echoed filters", async () => {
    const res = await GET(makeReq());
    expect(res.status).toBe(200);
    const body = (await res.json()) as ProvidersListResponse;
    expect(Array.isArray(body.items)).toBe(true);
    expect(body.items.length).toBe(3);
    expect(body.filters.sort).toBe("trust");
    expect(body.filters.limit).toBe(24);
  });

  it("does not leak forbidden fields anywhere in the response tree (recursive)", async () => {
    const res = await GET(makeReq());
    const body = (await res.json()) as ProvidersListResponse;
    const forbidden = [
      "email",
      "phone",
      "userId",
      "user",
      "stripeCustomerId",
      "stripeAccountId",
      "createdAt",
      "updatedAt",
      "source",
      // Raw moderation enum and unproven counter must never reach public output.
      "verificationStatus",
      "completedJobsCount",
    ];
    // Walk every item and any nested object/array; catches leaks at any depth.
    const walk = (value: unknown, path: string): void => {
      if (Array.isArray(value)) {
        value.forEach((v, i) => walk(v, `${path}[${i}]`));
        return;
      }
      if (value !== null && typeof value === "object") {
        for (const [k, v] of Object.entries(value)) {
          if (forbidden.includes(k)) {
            throw new Error(`Forbidden field "${k}" leaked at ${path}.${k}`);
          }
          walk(v, `${path}.${k}`);
        }
      }
    };
    walk(body.items, "$.items");
  });

  it("each item carries trust.scoreVersion = 2", async () => {
    const res = await GET(makeReq());
    const body = (await res.json()) as ProvidersListResponse;
    for (const item of body.items) {
      expect(item.trust.scoreVersion).toBe(2);
    }
  });

  it("each item exposes the narrow profileListing status, not the raw enum", async () => {
    const res = await GET(makeReq());
    const body = (await res.json()) as ProvidersListResponse;
    for (const item of body.items) {
      expect(item.profileListing.status).toBe("approved");
      expect(item).not.toHaveProperty("verificationStatus");
      expect(item).not.toHaveProperty("completedJobsCount");
    }
  });

  it("malformed sort falls back to 'trust'", async () => {
    const res = await GET(makeReq("sort=DROP_TABLE"));
    const body = (await res.json()) as ProvidersListResponse;
    expect(body.filters.sort).toBe("trust");
  });

  it("malformed limit clamps and never exceeds the cap", async () => {
    const r1 = (await (await GET(makeReq("limit=999999"))).json()) as ProvidersListResponse;
    expect(r1.filters.limit).toBeLessThanOrEqual(50);

    const r2 = (await (await GET(makeReq("limit=-3"))).json()) as ProvidersListResponse;
    expect(r2.filters.limit).toBe(24);

    const r3 = (await (await GET(makeReq("limit=abc"))).json()) as ProvidersListResponse;
    expect(r3.filters.limit).toBe(24);
  });

  it("large q strings are bounded", async () => {
    const big = "a".repeat(500);
    const res = await GET(makeReq(`q=${encodeURIComponent(big)}`));
    const body = (await res.json()) as ProvidersListResponse;
    expect(body.filters.q?.length ?? 0).toBeLessThanOrEqual(80);
  });

  // The list where is now [PUBLIC_PROVIDER_WHERE, buildProviderListWhere(...)].
  // The user filters live in the nested buildProviderListWhere block (the outer
  // element that itself carries an `AND` array).
  function filterClauses(where: unknown): Array<Record<string, unknown>> {
    const outer = (where as { AND?: Array<Record<string, unknown>> }).AND ?? [];
    const block = outer.find((c) => Array.isArray((c as { AND?: unknown }).AND)) as
      | { AND: Array<Record<string, unknown>> }
      | undefined;
    return block?.AND ?? [];
  }

  // True when a clause array contains the canonical public-eligibility
  // predicate (VERIFIED listing AND an ACTIVE backing user).
  function hasPublicPredicate(clauses: Array<Record<string, unknown>>): boolean {
    return clauses.some(
      (c) =>
        c.verificationStatus === "VERIFIED" &&
        JSON.stringify(c.user) === JSON.stringify({ is: { status: "ACTIVE" } }),
    );
  }

  it("public eligibility predicate is ANDed into the list where", async () => {
    await GET(makeReq());
    const where = dbState.findManyCalls[0]?.where as { AND: Array<Record<string, unknown>> };
    expect(
      where.AND.some(
        (c) =>
          c.verificationStatus === "VERIFIED" &&
          JSON.stringify(c.user) === JSON.stringify({ is: { status: "ACTIVE" } }),
      ),
    ).toBe(true);
  });

  it("category filter reaches Prisma as skills.some.category.slug", async () => {
    await GET(makeReq("category=repair"));
    const clauses = filterClauses(dbState.findManyCalls[0]?.where) as {
      skills?: { some: { category: { slug: string } } };
    }[];
    expect(clauses.some((c) => c.skills?.some.category.slug === "repair")).toBe(true);
  });

  it("language filter reaches Prisma as languages.some.language", async () => {
    await GET(makeReq("language=en"));
    const clauses = filterClauses(dbState.findManyCalls[0]?.where) as {
      languages?: { some: { language: string } };
    }[];
    expect(clauses.some((c) => c.languages?.some.language === "en")).toBe(true);
  });

  it("rate_asc sort orders by hourlyRate asc + id tiebreaker", async () => {
    await GET(makeReq("sort=rate_asc"));
    const orderBy = dbState.findManyCalls[0]?.orderBy as { hourlyRate?: string }[];
    expect(orderBy[0].hourlyRate).toBe("asc");
    expect(orderBy[orderBy.length - 1]).toEqual({ id: "asc" });
  });

  it("trust sort returns items by computed score, not raw DB order", async () => {
    // p-kenji has the most vouches+jobs+verified → highest score in fixture.
    const res = await GET(makeReq("sort=trust"));
    const body = (await res.json()) as ProvidersListResponse;
    const ids = body.items.map((i) => i.id);
    expect(ids[0]).toBe("p-kenji");
    // Verified+vouched providers come before less-vouched ones.
    expect(ids).toContain("p-arun");
    expect(ids).toContain("p-yuki");
  });

  it("trust sort uses two-pass approach: pass 1 bounded by TRUST_SORT_SCAN_LIMIT, pass 2 fetches page IDs", async () => {
    await GET(makeReq("sort=trust"));
    // Two findMany calls: pass 1 (scoring) + pass 2 (full payload).
    expect(dbState.findManyCalls.length).toBe(2);
    const pass1 = dbState.findManyCalls[0];
    const pass2 = dbState.findManyCalls[1];
    // Pass 1: lightweight scoring query with hard scan cap.
    expect(pass1?.take).toBe(TRUST_SORT_SCAN_LIMIT);
    // Pass 1: must have a deterministic orderBy so the scan window is stable
    // across repeated requests (take without orderBy returns arbitrary rows).
    const pass1OrderBy = pass1?.orderBy as Array<Record<string, unknown>>;
    expect(Array.isArray(pass1OrderBy)).toBe(true);
    expect(pass1OrderBy.length).toBeGreaterThan(0);
    // id tiebreaker guarantees full determinism.
    expect(pass1OrderBy.at(-1)).toEqual({ id: "asc" });
    // Pass 2: full payload for page IDs only; DB does not pre-limit.
    expect(pass2?.take).toBeUndefined();
    // The id filter is now ANDed alongside the eligibility predicate.
    const pass2where = pass2?.where as { AND: Array<Record<string, unknown>> };
    expect(Array.isArray(pass2where.AND)).toBe(true);
    const idClause = pass2where.AND.find(
      (c) => (c as { id?: { in?: unknown } }).id?.in !== undefined,
    ) as { id: { in: string[] } } | undefined;
    expect(Array.isArray(idClause?.id.in)).toBe(true);
  });

  it("both trust-sort queries carry the public eligibility predicate (VERIFIED + ACTIVE user)", async () => {
    await GET(makeReq("sort=trust"));
    const [pass1, pass2] = dbState.findManyCalls;
    // Pass 1 (scoring window) is gated.
    const p1 = pass1?.where as { AND: Array<Record<string, unknown>> };
    expect(hasPublicPredicate(p1.AND)).toBe(true);
    // Pass 2 (payload) MUST also be gated, so a provider that became ineligible
    // between the two passes cannot be serialized into the public list.
    const p2 = pass2?.where as { AND: Array<Record<string, unknown>> };
    expect(hasPublicPredicate(p2.AND)).toBe(true);
  });

  it("the trust-sort admission query (pass 1) is not ordered by any raw vouch relation count", async () => {
    await GET(makeReq("sort=trust"));
    const pass1 = dbState.findManyCalls[0];
    const serialized = JSON.stringify(pass1?.orderBy);
    // Admission ordering must be provenance-clean so excluded-source vouches
    // cannot influence which providers enter the bounded scoring window.
    expect(serialized).not.toContain("vouchesReceived");
    expect(serialized).not.toContain("_count");
    expect(pass1?.orderBy).toEqual([{ createdAt: "desc" }, { id: "asc" }]);
  });

  it("public vouch count is filtered to provenance-eligible sources (excludes LEGACY_SEED/ADMIN_IMPORT)", async () => {
    await GET(makeReq("sort=rate_asc"));
    const select = dbState.findManyCalls[0]?.select as {
      _count: { select: { vouchesReceived: { where: { source: { in: string[] } } } } };
    };
    const sources = select._count.select.vouchesReceived.where.source.in;
    expect(sources).toContain("BOOKING");
    expect(sources).toContain("NEIGHBOR");
    expect(sources).not.toContain("LEGACY_SEED");
    expect(sources).not.toContain("ADMIN_IMPORT");
  });

  it("non-trust sort passes take=limit to Prisma", async () => {
    await GET(makeReq("sort=rate_asc&limit=5"));
    const call = dbState.findManyCalls[0];
    expect(call?.take).toBe(5);
  });
});
