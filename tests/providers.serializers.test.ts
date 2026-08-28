// Serializer tests — these pin the public contract for marketplace
// providers. The "no forbidden fields" assertion is intentionally
// brittle: if a future schema change adds a sensitive field and someone
// forgets to project it out, this test must fail loudly.

import { describe, it, expect } from "vitest";
import {
  serializePublicProvider,
  serializePublicProviderProfile,
  type ProviderListRow,
  type ProviderProfileRow,
} from "../src/lib/providers/serializers";

// EXACT-key forbidden list. Substring matching would incorrectly flag the
// SAFE derived booleans emailVerified / phoneVerified, which are part of
// the Trust Passport contract — those must remain allowed.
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
  "user_id",
  "stripe_customer_id",
  "stripe_account_id",
];

// Recursive: catches nested leaks (e.g. vouches[].source) that a top-level
// keys check would miss. Walks objects and arrays; ignores primitives.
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

function assertNoForbiddenFields(obj: object) {
  assertNoForbiddenFieldsDeep(obj);
}

const baseRow: ProviderListRow = {
  id: "prov-1",
  displayName: "Arun Perera",
  displayNameJa: "アルン・ペレラ",
  originCountry: "スリランカ",
  bio: "...",
  hourlyRate: 3500,
  verificationStatus: "VERIFIED",
  responseTimeAvgMin: 60,
  videoIntroUrl: null,
  skills: [
    { skillLabelJa: "水道修理", category: { slug: "repair" } },
    { skillLabelJa: "電気工事", category: { slug: "repair" } },
  ],
  languages: [{ language: "ja" }, { language: "en" }],
  serviceAreas: [{ prefecture: "神奈川県", city: "海老名市" }],
  reviewsReceived: [{ rating: 5 }, { rating: 4 }, { rating: 5 }],
  _count: { vouchesReceived: 8, reviewsReceived: 3 },
};

describe("serializePublicProvider", () => {
  it("produces the expected public shape", () => {
    const out = serializePublicProvider(baseRow);
    expect(out.id).toBe("prov-1");
    expect(out.displayName).toBe("Arun Perera");
    expect(out.displayNameJa).toBe("アルン・ペレラ");
    expect(out.categorySlugs).toEqual(["repair"]);
    expect(out.languages).toEqual(["ja", "en"]);
    expect(out.skillsJa).toEqual(["水道修理", "電気工事"]);
    expect(out.serviceAreas).toEqual([{ prefecture: "神奈川県", city: "海老名市" }]);
    expect(out.trust.vouchCount).toBe(8);
    expect(out.trust.reviewCount).toBe(3);
    expect(out.trust.avgRating).toBeCloseTo(4.7, 1);
    expect(out.trust.scoreVersion).toBe(2);
    expect(out.trust.score).toBeGreaterThan(0);
    expect(out.trust.score).toBeLessThanOrEqual(100);
    // Narrow derived listing status is exposed; raw moderation enum is not.
    expect(out.profileListing.status).toBe("approved");
  });

  it("does NOT expose raw verificationStatus or unproven completedJobsCount", () => {
    const out = serializePublicProvider(baseRow);
    expect(out).not.toHaveProperty("verificationStatus");
    expect(out).not.toHaveProperty("completedJobsCount");
    // The only public surface for verificationStatus is the collapsed status.
    expect(Object.keys(out.profileListing)).toEqual(["status"]);
  });

  it("does not expose forbidden fields at the top level", () => {
    const out = serializePublicProvider(baseRow);
    assertNoForbiddenFields(out);
  });

  it("dedupes category slugs from multiple skills in the same category", () => {
    const out = serializePublicProvider(baseRow);
    expect(out.categorySlugs).toEqual(["repair"]);
  });

  it("returns avgRating: null and reviewCount: 0 when no reviews exist", () => {
    const out = serializePublicProvider({
      ...baseRow,
      reviewsReceived: [],
      _count: { vouchesReceived: 0, reviewsReceived: 0 },
    });
    expect(out.trust.avgRating).toBeNull();
    expect(out.trust.reviewCount).toBe(0);
  });
});

describe("serializePublicProviderProfile", () => {
  // `vouchesReceived` matches the real Prisma relation name on Provider.
  // The serializer maps it to the public key `vouches` in ProviderProfile.
  const profileRow: ProviderProfileRow = {
    ...baseRow,
    vouchesReceived: [
      {
        id: "v1",
        voucher: { displayName: "田中美咲" },
      },
      {
        id: "v2",
        voucher: { displayName: null },
      },
    ],
    user: { emailVerified: true, phoneVerified: false },
  };

  it("returns vouches with display name only", () => {
    const out = serializePublicProviderProfile(profileRow);
    expect(out.vouches).toHaveLength(2);
    expect(out.vouches[0]).toEqual({
      id: "v1",
      voucherDisplayName: "田中美咲",
    });
    expect(out.vouches[1].voucherDisplayName).toBeNull();
  });

  it("vouch shape is exactly { id, voucherDisplayName } — no note, no source, no userId, no timestamps", () => {
    const out = serializePublicProviderProfile(profileRow);
    for (const v of out.vouches) {
      expect(Object.keys(v).sort()).toEqual(["id", "voucherDisplayName"]);
    }
  });

  it("does not expose forbidden fields anywhere in the response tree (recursive)", () => {
    const out = serializePublicProviderProfile(profileRow);
    assertNoForbiddenFields(out);
  });
});
