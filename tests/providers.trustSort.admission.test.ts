// Trust-sort candidate admission — provenance-clean windowing.
//
// The bounded pass-1 scan admits at most TRUST_SORT_SCAN_LIMIT candidates for
// in-memory scoring. Its ordering MUST NOT depend on the raw vouchesReceived
// relation count (which includes excluded provenance), so no vouch source can
// decide which providers get scored. This test emulates the DB window
// (orderBy createdAt desc, id asc + take) to prove a high-vouch provider that
// falls outside the recency window is never admitted, and that the admission
// query carries no raw vouch relation count.

import { describe, it, expect, vi, beforeEach } from "vitest";
import type { ProviderFilters } from "../src/lib/providers/types";

type FullRow = {
  id: string;
  createdAt: Date;
  eligibleVouchCount: number;
};

const dbState = {
  providers: [] as FullRow[],
  calls: [] as Array<{ where?: unknown; orderBy?: unknown; take?: number; select?: unknown }>,
};

function publicRow(p: FullRow) {
  return {
    id: p.id,
    displayName: p.id,
    displayNameJa: null,
    originCountry: null,
    bio: null,
    hourlyRate: 3000,
    verificationStatus: "VERIFIED",
    responseTimeAvgMin: 60,
    videoIntroUrl: null,
    skills: [],
    languages: [],
    serviceAreas: [],
    reviewsReceived: [],
    _count: { vouchesReceived: p.eligibleVouchCount, reviewsReceived: 0 },
  };
}

vi.mock("../src/lib/db", () => ({
  prisma: {
    provider: {
      findMany: async (args: {
        where?: { AND?: Array<{ id?: { in?: string[] } }> };
        orderBy?: unknown;
        take?: number;
      }) => {
        dbState.calls.push(args);
        // Pass 1 (scoring window) is the only call carrying `take`.
        if (typeof args.take === "number") {
          // Emulate Postgres: order by createdAt desc, id asc; take N.
          const sorted = [...dbState.providers].sort(
            (a, b) =>
              b.createdAt.getTime() - a.createdAt.getTime() ||
              a.id.localeCompare(b.id),
          );
          return sorted.slice(0, args.take).map((p) => ({
            id: p.id,
            verificationStatus: "VERIFIED",
            reviewsReceived: [],
            _count: { vouchesReceived: p.eligibleVouchCount },
          }));
        }
        // Pass 2 (payload) fetches only the ranked page IDs.
        const ids =
          args.where?.AND?.find((c) => c.id?.in !== undefined)?.id?.in ?? [];
        return dbState.providers
          .filter((p) => ids.includes(p.id))
          .map(publicRow);
      },
    },
  },
}));

import {
  listPublicProviders,
  TRUST_SORT_SCAN_LIMIT,
} from "../src/lib/providers/service";

const filters: ProviderFilters = {
  q: null,
  category: null,
  language: null,
  prefecture: null,
  city: null,
  sort: "trust",
  limit: 24,
};

beforeEach(() => {
  dbState.providers = [];
  dbState.calls = [];
});

describe("trust-sort candidate admission", () => {
  it("a high-vouch provider outside the recency window is never admitted (vouches do not drive admission)", async () => {
    const base = new Date("2026-01-01T00:00:00Z").getTime();
    // Fill the entire window with recent, eligible providers…
    for (let i = 0; i < TRUST_SORT_SCAN_LIMIT; i++) {
      dbState.providers.push({
        id: `recent-${String(i).padStart(4, "0")}`,
        createdAt: new Date(base + (i + 1) * 60_000), // newer than base
        eligibleVouchCount: 1,
      });
    }
    // …plus one OLD provider with a massive vouch count. If admission were
    // ordered by vouch count it would top the scan; by recency it is the 501st
    // row and never enters the window.
    dbState.providers.push({
      id: "old-whale",
      createdAt: new Date(base), // oldest
      eligibleVouchCount: 999,
    });

    const page = await listPublicProviders({ ...filters, limit: 24 });
    const ids = page.map((p) => p.id);

    expect(ids).not.toContain("old-whale");
    expect(page.length).toBe(24);

    // The admission query itself is provenance-clean.
    const pass1 = dbState.calls[0];
    expect(pass1.orderBy).toEqual([{ createdAt: "desc" }, { id: "asc" }]);
    expect(JSON.stringify(pass1.orderBy)).not.toContain("vouchesReceived");
    expect(pass1.take).toBe(TRUST_SORT_SCAN_LIMIT);
  });

  it("an admitted, in-window provider is not displaced by an out-of-window high-vouch provider", async () => {
    const base = new Date("2026-01-01T00:00:00Z").getTime();
    for (let i = 0; i < TRUST_SORT_SCAN_LIMIT; i++) {
      dbState.providers.push({
        id: `recent-${String(i).padStart(4, "0")}`,
        createdAt: new Date(base + (i + 1) * 60_000),
        eligibleVouchCount: 1,
      });
    }
    dbState.providers.push({
      id: "old-whale",
      createdAt: new Date(base),
      eligibleVouchCount: 999,
    });

    const page = await listPublicProviders({ ...filters, limit: 24 });
    // The page is drawn entirely from the admitted recency window.
    for (const p of page) {
      expect(p.id.startsWith("recent-")).toBe(true);
    }
  });
});
