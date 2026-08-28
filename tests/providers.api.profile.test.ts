// /api/providers/[id] profile route — end-to-end with prisma mocked.
//
// Coverage:
//   - 200 with full profile shape
//   - 404 when provider doesn't exist
//   - 404 for malformed/oversized ids (no DB call required)
//   - vouches projected to safe fields only
//   - forbidden fields never leak

import { describe, it, expect, vi, beforeEach } from "vitest";

const dbState = {
  findFirstCalls: [] as Array<{ where: Record<string, unknown> }>,
  row: null as null | {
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
    vouchesReceived: {
      id: string;
      voucher: { displayName: string | null };
    }[];
    user: { emailVerified: boolean; phoneVerified: boolean };
  },
};

vi.mock("../src/lib/db", () => ({
  prisma: {
    provider: {
      // Route now uses findFirst so the public-eligibility predicate can be
      // ANDed into the where clause.
      findFirst: async (args: { where: Record<string, unknown> }) => {
        dbState.findFirstCalls.push(args);
        return dbState.row;
      },
    },
  },
}));

import { GET } from "../src/app/api/providers/[id]/route";
import type { ProviderProfileResponse } from "../src/app/api/providers/[id]/route";

function makeReq(): Request {
  return new Request("http://localhost/api/providers/x", { method: "GET" });
}

beforeEach(() => {
  dbState.findFirstCalls = [];
  dbState.row = {
    id: "p-arun",
    displayName: "Arun Perera",
    displayNameJa: "アルン・ペレラ",
    originCountry: "スリランカ",
    bio: "...",
    hourlyRate: 3500,
    verificationStatus: "VERIFIED",
    responseTimeAvgMin: 60,
    videoIntroUrl: null,
    skills: [{ skillLabelJa: "水道修理", category: { slug: "repair" } }],
    languages: [{ language: "ja" }, { language: "en" }],
    serviceAreas: [{ prefecture: "神奈川県", city: "海老名市" }],
    reviewsReceived: [],
    _count: { vouchesReceived: 1, reviewsReceived: 0 },
    // `vouchesReceived` is the real Prisma relation name. The serializer maps
    // it to the public key `vouches` in the API response.
    vouchesReceived: [
      {
        id: "v1",
        voucher: { displayName: "田中美咲" },
      },
    ],
    user: { emailVerified: true, phoneVerified: false },
  };
});

// EXACT-key forbidden list. emailVerified / phoneVerified are SAFE derived
// booleans (Trust Passport) and must NOT be flagged by substring matching.
const FORBIDDEN_FIELDS = [
  "email",
  "phone",
  "userId",
  "customerId",
  "user",
  "stripeCustomerId",
  "stripeAccountId",
  "paymentAccountId",
  "createdAt",
  "updatedAt",
  "source",
  "note",
  "voucherUserId",
  "lat",
  "lng",
  "legalName",
  "address",
  "exactAddress",
  "dob",
  "birthdate",
  "documentNumber",
  "verificationNotes",
  "internalNotes",
  // Raw moderation enum and unproven counter must never reach public output.
  "verificationStatus",
  "completedJobsCount",
];

// Walks objects and arrays asserting no key matches the forbidden list.
// Catches nested leaks (e.g. vouches[].source) that a top-level keys check
// would miss.
function assertNoForbiddenFieldsDeep(value: unknown, path = "$"): void {
  if (Array.isArray(value)) {
    value.forEach((v, i) => assertNoForbiddenFieldsDeep(v, `${path}[${i}]`));
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      if (FORBIDDEN_FIELDS.includes(k)) {
        throw new Error(`Forbidden field "${k}" leaked at ${path}.${k}`);
      }
      assertNoForbiddenFieldsDeep(v, `${path}.${k}`);
    }
  }
}

describe("GET /api/providers/[id]", () => {
  it("returns 200 with the profile shape", async () => {
    const res = await GET(makeReq(), { params: Promise.resolve({ id: "p-arun" }) });
    expect(res.status).toBe(200);
    const body = (await res.json()) as ProviderProfileResponse;
    expect(body.provider.id).toBe("p-arun");
    expect(body.provider.vouches.length).toBe(1);
    expect(body.provider.trust.scoreVersion).toBe(2);
    expect(body.provider.profileListing.status).toBe("approved");
    expect(body.provider).not.toHaveProperty("verificationStatus");
    expect(body.provider).not.toHaveProperty("completedJobsCount");
  });

  it("applies the public-eligibility predicate (VERIFIED + ACTIVE user) to the lookup", async () => {
    await GET(makeReq(), { params: Promise.resolve({ id: "p-arun" }) });
    expect(dbState.findFirstCalls.length).toBe(1);
    const where = dbState.findFirstCalls[0].where;
    expect(where.id).toBe("p-arun");
    expect(where.verificationStatus).toBe("VERIFIED");
    expect(where.user).toEqual({ is: { status: "ACTIVE" } });
  });

  it("returns 404 when provider doesn't exist", async () => {
    dbState.row = null;
    const res = await GET(makeReq(), { params: Promise.resolve({ id: "ghost" }) });
    expect(res.status).toBe(404);
    const body = (await res.json()) as { error: string };
    expect(body.error).toBe("not_found");
  });

  it("returns 404 without hitting the DB for oversized ids", async () => {
    const huge = "x".repeat(500);
    const res = await GET(makeReq(), { params: Promise.resolve({ id: huge }) });
    expect(res.status).toBe(404);
    expect(dbState.findFirstCalls.length).toBe(0);
  });

  it("returns 404 without hitting the DB for empty id", async () => {
    const res = await GET(makeReq(), { params: Promise.resolve({ id: "" }) });
    expect(res.status).toBe(404);
    expect(dbState.findFirstCalls.length).toBe(0);
  });

  it("displayed vouches and vouch count are filtered to provenance-eligible sources", async () => {
    await GET(makeReq(), { params: Promise.resolve({ id: "p-arun" }) });
    // The mock records the whole args object, so `select` is present at runtime.
    const call = dbState.findFirstCalls[0] as unknown as {
      select: {
        vouchesReceived: { where: { source: { in: string[] } } };
        _count: { select: { vouchesReceived: { where: { source: { in: string[] } } } } };
      };
    };
    const displaySources = call.select.vouchesReceived.where.source.in;
    const countSources = call.select._count.select.vouchesReceived.where.source.in;
    for (const sources of [displaySources, countSources]) {
      expect(sources).toContain("BOOKING");
      expect(sources).toContain("NEIGHBOR");
      expect(sources).not.toContain("LEGACY_SEED");
      expect(sources).not.toContain("ADMIN_IMPORT");
    }
  });

  it("vouches expose exactly { id, voucherDisplayName } — no note, no source, no userId, no timestamps", async () => {
    const res = await GET(makeReq(), { params: Promise.resolve({ id: "p-arun" }) });
    const body = (await res.json()) as ProviderProfileResponse;
    for (const v of body.provider.vouches) {
      expect(Object.keys(v).sort()).toEqual(["id", "voucherDisplayName"]);
    }
  });

  it("does not leak forbidden fields anywhere in the response tree (recursive)", async () => {
    const res = await GET(makeReq(), { params: Promise.resolve({ id: "p-arun" }) });
    const body = (await res.json()) as ProviderProfileResponse;
    // Catches nested leaks like vouches[].source / vouches[].voucher.email.
    assertNoForbiddenFieldsDeep(body.provider);
  });

  it("attaches Trust Passport v0 with correct anti-overclaim invariants", async () => {
    const res = await GET(makeReq(), { params: Promise.resolve({ id: "p-arun" }) });
    const body = (await res.json()) as ProviderProfileResponse;
    const tp = body.provider.trustPassport;
    expect(tp.passportVersion).toBe(1);
    // VERIFIED row is in the fixture, yet:
    expect(tp.identity.idCheck).toBe("unavailable");
    expect(tp.kinjoReview.status).toBe("unavailable");
    expect(tp.skillEvidence.certificates.status).toBe("unavailable");
    expect(tp.skillEvidence.portfolio.status).toBe("unavailable");
    // VERIFIED maps ONLY to the narrow profile listing status:
    expect(tp.profileListing.status).toBe("approved");
    // Contact derives from the narrow user select:
    expect(tp.contact.emailVerified).toBe("verified");
    expect(tp.contact.phoneVerified).toBe("not_provided");
  });

  it("does not include misleading trust phrases anywhere in the response body", async () => {
    const res = await GET(makeReq(), { params: Promise.resolve({ id: "p-arun" }) });
    const text = await res.text();
    for (const phrase of [
      "本人確認済み",
      "Kinjo-reviewed",
      "Kinjoスタッフ確認済み",
      "fully verified",
      "address verified",
      "ID checked",
      "certified",
      "trusted",
    ]) {
      expect(text).not.toContain(phrase);
    }
  });
});
