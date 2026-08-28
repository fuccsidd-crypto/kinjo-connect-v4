// Homepage hero "ご近所推薦" (neighborhood recommendation) count — provenance
// gating. The displayed total must count only provenance-eligible vouches
// (PUBLIC_TRUST_VOUCH_SOURCES) that belong to a currently public provider
// (PUBLIC_PROVIDER_WHERE), so synthetic/bulk/hidden-provider vouches never
// masquerade as public neighborhood recommendation evidence.
//
// The page is an async server component; we invoke it and inspect the mocked
// prisma call + the rendered hero text (no DOM rendering needed).

import { describe, it, expect, vi, beforeEach } from "vitest";
import { PUBLIC_PROVIDER_WHERE } from "../src/lib/providers/query";
import { PUBLIC_TRUST_VOUCH_SOURCES } from "../src/lib/providers/trust";

type VouchFixture = { source: string; providerPublic: boolean };

const dbState = {
  vouchCountCalls: [] as Array<{ where?: Record<string, unknown> }>,
  vouches: [] as VouchFixture[],
};

vi.mock("../src/lib/auth-helpers", () => ({
  getSessionUser: async () => null,
}));

vi.mock("../src/lib/providers/service", () => ({
  listPublicProviders: async () => [],
}));

vi.mock("../src/lib/db", () => ({
  prisma: {
    category: { findMany: async () => [] },
    provider: { count: async () => 0 },
    vouch: {
      count: async (args?: { where?: Record<string, unknown> }) => {
        dbState.vouchCountCalls.push(args ?? {});
        const where = args?.where as
          | { source?: { in?: string[] }; provider?: { is?: unknown } }
          | undefined;
        // Faithful-enough emulation of the where: source allowlist AND a
        // public-provider gate.
        return dbState.vouches.filter((v) => {
          const sourceOk = where?.source?.in ? where.source.in.includes(v.source) : true;
          const providerOk = where?.provider?.is ? v.providerPublic : true;
          return sourceOk && providerOk;
        }).length;
      },
    },
  },
}));

import HomePage from "../src/app/page";

// Walk a React element tree collecting string/number leaves in order. Host
// elements (div/span) carry the literal hero text; component elements are not
// rendered (their output is not produced), which is fine — the hero lives in
// plain host elements.
function collectText(node: unknown): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(collectText).join("");
  if (typeof node === "object" && "props" in (node as { props?: unknown })) {
    return collectText((node as { props?: { children?: unknown } }).props?.children);
  }
  return "";
}

beforeEach(() => {
  dbState.vouchCountCalls = [];
  dbState.vouches = [];
});

describe("Homepage hero recommendation count", () => {
  it("queries the vouch count with the eligible-source allowlist AND a public-provider gate", async () => {
    dbState.vouches = [{ source: "BOOKING", providerPublic: true }];
    await HomePage({ searchParams: Promise.resolve({}) });
    const where = dbState.vouchCountCalls[0]?.where as {
      source: { in: string[] };
      provider: { is: unknown };
    };
    // Reuses the canonical constants — no duplicated/inlined predicates.
    expect(where.source.in).toEqual(PUBLIC_TRUST_VOUCH_SOURCES);
    expect(where.provider.is).toEqual(PUBLIC_PROVIDER_WHERE);
  });

  it("counts BOOKING/NEIGHBOR for public providers; excludes LEGACY_SEED, ADMIN_IMPORT, and non-public-provider vouches", async () => {
    dbState.vouches = [
      { source: "BOOKING", providerPublic: true },      // ✓ counts
      { source: "NEIGHBOR", providerPublic: true },     // ✓ counts
      { source: "LEGACY_SEED", providerPublic: true },  // ✗ excluded source
      { source: "ADMIN_IMPORT", providerPublic: true }, // ✗ excluded source
      { source: "BOOKING", providerPublic: false },     // ✗ non-public provider
      { source: "NEIGHBOR", providerPublic: false },    // ✗ non-public provider
    ];
    const el = await HomePage({ searchParams: Promise.resolve({}) });
    const text = collectText(el);
    // Only the 2 eligible-source, public-provider vouches are counted.
    expect(text).toContain("2件のご近所推薦");
    expect(text).not.toContain("6件のご近所推薦");
    expect(text).not.toContain("4件のご近所推薦");
  });
});
