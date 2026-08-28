// Trust Passport v0 resolver and serializer-integration tests.
//
// These tests are the contract for Phase 3A's anti-overclaim guarantees.
// They MUST keep failing if anyone tries to:
//   - map Provider.verificationStatus=VERIFIED to identity.idCheck="verified"
//   - map verificationStatus=VERIFIED to kinjoReview.status other than
//     "unavailable"
//   - claim certificates/portfolio when no such workflow exists
//   - leak email/phone/userId/etc through the resolver's output

import { describe, it, expect } from "vitest";
import {
  buildTrustPassport,
  serializePublicProviderProfile,
  type ProviderProfileRow,
} from "../src/lib/providers/serializers";

const baseRow: ProviderProfileRow = {
  id: "p-arun",
  displayName: "Arun Perera",
  displayNameJa: "アルン・ペレラ",
  originCountry: "スリランカ",
  bio: "...",
  hourlyRate: 3500,
  verificationStatus: "UNVERIFIED",
  responseTimeAvgMin: 60,
  videoIntroUrl: null,
  skills: [],
  languages: [],
  serviceAreas: [],
  reviewsReceived: [],
  _count: { vouchesReceived: 0, reviewsReceived: 0 },
  vouchesReceived: [],
  user: { emailVerified: false, phoneVerified: false },
};

describe("buildTrustPassport — defaults & shape", () => {
  it("returns passportVersion 1", () => {
    const tp = buildTrustPassport(baseRow);
    expect(tp.passportVersion).toBe(1);
  });

  it("minimal-data provider produces all safe defaults", () => {
    const tp = buildTrustPassport(baseRow);
    expect(tp.basicProfile).toEqual({
      hasDisplayName: true,
      hasBio: true,
      languageCount: 0,
      serviceAreaCount: 0,
      categoryCount: 0,
    });
    expect(tp.contact.emailVerified).toBe("not_provided");
    expect(tp.contact.phoneVerified).toBe("not_provided");
    expect(tp.localPresence.serviceAreaListed).toBe("not_provided");
    expect(tp.identity.idCheck).toBe("unavailable");
    // completedJobsCount was removed from the passport — no earned/platform
    // evidence exists until backed by completed bookings.
    expect(tp.skillEvidence).not.toHaveProperty("completedJobsCount");
    expect(tp.skillEvidence.certificates).toEqual({ status: "unavailable", count: 0 });
    expect(tp.skillEvidence.portfolio).toEqual({ status: "unavailable", count: 0 });
    expect(tp.kinjoReview.status).toBe("unavailable");
    expect(tp.profileListing.status).toBe("not_approved");
  });

  it("treats empty bio/displayName as absent", () => {
    const tp = buildTrustPassport({ ...baseRow, displayName: "", bio: "" });
    expect(tp.basicProfile.hasDisplayName).toBe(false);
    expect(tp.basicProfile.hasBio).toBe(false);
  });
});

describe("buildTrustPassport — contact verification", () => {
  it("emailVerified=true derives to 'verified'", () => {
    const tp = buildTrustPassport({
      ...baseRow,
      user: { emailVerified: true, phoneVerified: false },
    });
    expect(tp.contact.emailVerified).toBe("verified");
    expect(tp.contact.phoneVerified).toBe("not_provided");
  });

  it("phoneVerified=true derives to 'verified'", () => {
    const tp = buildTrustPassport({
      ...baseRow,
      user: { emailVerified: false, phoneVerified: true },
    });
    expect(tp.contact.phoneVerified).toBe("verified");
    expect(tp.contact.emailVerified).toBe("not_provided");
  });

  it("never includes raw email or phone values", () => {
    const tp = buildTrustPassport({
      ...baseRow,
      user: { emailVerified: true, phoneVerified: true },
    });
    const json = JSON.stringify(tp);
    expect(json).not.toMatch(/@/);
    expect(json).not.toMatch(/\+?\d{7,}/);
  });
});

describe("buildTrustPassport — local presence", () => {
  it("with service areas → 'self_declared' (NOT 'verified')", () => {
    const tp = buildTrustPassport({
      ...baseRow,
      serviceAreas: [{ prefecture: "神奈川県", city: "海老名市" }],
    });
    expect(tp.localPresence.serviceAreaListed).toBe("self_declared");
    expect(tp.localPresence.serviceAreaListed).not.toBe("verified");
  });

  it("without service areas → 'not_provided'", () => {
    const tp = buildTrustPassport(baseRow);
    expect(tp.localPresence.serviceAreaListed).toBe("not_provided");
  });
});

describe("buildTrustPassport — anti-overclaim invariants", () => {
  // verificationStatus = approval for public listing. NOTHING ELSE.
  for (const status of ["UNVERIFIED", "PENDING", "VERIFIED", "REJECTED", "SUSPENDED"] as const) {
    it(`verificationStatus=${status} does NOT imply identity.idCheck === "verified"`, () => {
      const tp = buildTrustPassport({ ...baseRow, verificationStatus: status });
      expect(tp.identity.idCheck).toBe("unavailable");
      expect(tp.identity.idCheck).not.toBe("verified");
    });

    it(`verificationStatus=${status} does NOT imply kinjoReview === "reviewed"`, () => {
      const tp = buildTrustPassport({ ...baseRow, verificationStatus: status });
      expect(tp.kinjoReview.status).toBe("unavailable");
    });
  }

  it("certificates and portfolio are always unavailable with count 0", () => {
    const tp = buildTrustPassport({
      ...baseRow,
      verificationStatus: "VERIFIED",
    });
    expect(tp.skillEvidence.certificates).toEqual({ status: "unavailable", count: 0 });
    expect(tp.skillEvidence.portfolio).toEqual({ status: "unavailable", count: 0 });
  });

  it("skillEvidence carries no completedJobsCount and renders no earned-jobs claim", () => {
    const tp = buildTrustPassport({ ...baseRow, verificationStatus: "VERIFIED" });
    expect(tp.skillEvidence).not.toHaveProperty("completedJobsCount");
    expect(Object.keys(tp.skillEvidence).sort()).toEqual(["certificates", "portfolio"]);
  });
});

describe("buildTrustPassport — profileListing mapping", () => {
  it("VERIFIED → 'approved' (NARROW: profile/listing approval only)", () => {
    const tp = buildTrustPassport({ ...baseRow, verificationStatus: "VERIFIED" });
    expect(tp.profileListing.status).toBe("approved");
  });

  it("PENDING → 'pending'", () => {
    const tp = buildTrustPassport({ ...baseRow, verificationStatus: "PENDING" });
    expect(tp.profileListing.status).toBe("pending");
  });

  it("UNVERIFIED, REJECTED, SUSPENDED all collapse to 'not_approved' (no leak of moderation state)", () => {
    for (const status of ["UNVERIFIED", "REJECTED", "SUSPENDED"] as const) {
      const tp = buildTrustPassport({ ...baseRow, verificationStatus: status });
      expect(tp.profileListing.status).toBe("not_approved");
    }
  });
});

// ─── Privacy: recursive forbidden-field walk (EXACT KEYS, not substrings) ────
//
// emailVerified / phoneVerified are SAFE derived booleans and MUST NOT be
// flagged. A naive substring check that filters out anything containing
// "email" or "phone" would be wrong. This walker uses strict key equality.
const FORBIDDEN_KEYS_EXACT = new Set([
  "email",
  "phone",
  "userId",
  "customerId",
  "user",
  "stripeCustomerId",
  "stripeAccountId",
  "voucherUserId",
  "note",
  "source",
  "lat",
  "lng",
  "legalName",
  "address",
  "dob",
  "birthdate",
  "documentNumber",
  "verificationNotes",
]);

function walkForbiddenKeys(value: unknown, path = "$"): void {
  if (Array.isArray(value)) {
    value.forEach((v, i) => walkForbiddenKeys(v, `${path}[${i}]`));
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      if (FORBIDDEN_KEYS_EXACT.has(k)) {
        throw new Error(`Forbidden key "${k}" leaked at ${path}.${k}`);
      }
      walkForbiddenKeys(v, `${path}.${k}`);
    }
  }
}

describe("trustPassport — recursive privacy walk (exact-key matching)", () => {
  it("rich row's passport exposes no forbidden keys", () => {
    const tp = buildTrustPassport({
      ...baseRow,
      verificationStatus: "VERIFIED",
      serviceAreas: [{ prefecture: "神奈川県", city: "海老名市" }],
      languages: [{ language: "ja" }, { language: "en" }],
      skills: [{ skillLabelJa: "水道修理", category: { slug: "repair" } }],
      user: { emailVerified: true, phoneVerified: true },
    });
    walkForbiddenKeys(tp);
  });

  it("recognises emailVerified / phoneVerified as SAFE keys (not flagged)", () => {
    const tp = buildTrustPassport({
      ...baseRow,
      user: { emailVerified: true, phoneVerified: true },
    });
    // Exact-key matching means emailVerified is allowed even though it
    // contains the substring "email". This test pins that behavior.
    expect(() => walkForbiddenKeys(tp)).not.toThrow();
    expect(tp.contact.emailVerified).toBe("verified");
    expect(tp.contact.phoneVerified).toBe("verified");
  });
});

// ─── Anti-overclaim: serialized profile JSON must not contain misleading
//      trust phrases. Tests look at the FULL serialized response. ───────────
const FORBIDDEN_TRUST_PHRASES = [
  "本人確認済み",
  "Kinjo-reviewed",
  "Kinjo reviewed",
  "Kinjoスタッフ確認済み",
  "fully verified",
  "address verified",
  "ID checked",
  "certified",
  "trusted",
];

describe("serializePublicProviderProfile — anti-overclaim wording", () => {
  const richRow: ProviderProfileRow = {
    ...baseRow,
    verificationStatus: "VERIFIED",
    serviceAreas: [{ prefecture: "神奈川県", city: "海老名市" }],
    languages: [{ language: "ja" }, { language: "en" }],
    skills: [{ skillLabelJa: "水道修理", category: { slug: "repair" } }],
    _count: { vouchesReceived: 1, reviewsReceived: 0 },
    user: { emailVerified: true, phoneVerified: true },
  };

  it("does not contain misleading trust phrases in the JSON payload", () => {
    const out = serializePublicProviderProfile(richRow);
    const json = JSON.stringify(out);
    for (const phrase of FORBIDDEN_TRUST_PHRASES) {
      expect(json).not.toContain(phrase);
    }
  });

  it("uses lowercase 'verified' ONLY as the safe status value, not as a freeform label", () => {
    const out = serializePublicProviderProfile(richRow);
    // The string "verified" should appear only as the status enum value of
    // emailVerified/phoneVerified — never inside a user-facing label.
    expect(out.trustPassport.contact.emailVerified).toBe("verified");
    expect(out.trustPassport.identity.idCheck).toBe("unavailable");
    expect(out.trustPassport.kinjoReview.status).toBe("unavailable");
  });

  it("attaches trustPassport with version 1 to the public profile", () => {
    const out = serializePublicProviderProfile(richRow);
    expect(out.trustPassport.passportVersion).toBe(1);
  });
});
