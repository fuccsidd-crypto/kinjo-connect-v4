// TrustPassport — public, layered trust-evidence surface for provider
// profiles. Each row declares its OWN provenance so the UI cannot collapse
// self-declared profile info into a verification claim.
//
// Hard wording rules baked into this component:
//   - Never render "本人確認済み" or "Kinjo-reviewed" anywhere.
//   - "verified" affordance (green check) is reserved for evidence the
//     platform actually confirmed (email/phone booleans).
//   - "self_declared" uses a neutral dot — not a check.
//   - "not_provided" / "unavailable" use muted tone; never punitive copy.

import type { TrustPassport, TrustEvidenceStatus } from "@/lib/providers/types";

// Five visually-distinct tones so the UI cannot collapse different evidence
// categories into a single affordance:
//
//   verified — platform-confirmed (email/phone booleans). Green check tone.
//   approved — profile/listing approval ONLY. Blue tone — visually distinct
//              from "verified" so listing-approval is not mistaken for
//              identity verification or Kinjo trust review.
//   earned   — platform-recorded counts (completed Kinjo jobs). Amber tone.
//              NOT self-declared — the platform produced this number.
//   declared — self-declared profile info (service area listed). Neutral.
//   muted    — not_provided / unavailable. Lightest tone, no claim.
type Tone = "verified" | "approved" | "earned" | "declared" | "muted";

function toneFor(status: TrustEvidenceStatus): Tone {
  if (status === "verified") return "verified";
  if (status === "self_declared") return "declared";
  return "muted";
}

function statusLabel(status: TrustEvidenceStatus): { ja: string; en: string } {
  switch (status) {
    case "verified":
      return { ja: "確認済み", en: "Verified" };
    case "self_declared":
      return { ja: "本人記入", en: "Self-declared" };
    case "not_provided":
      return { ja: "未登録", en: "Not provided" };
    case "unavailable":
      return { ja: "未対応", en: "Not yet available" };
  }
}

function Pill({ tone, label }: { tone: Tone; label: string }) {
  const palette: Record<Tone, { bg: string; fg: string; dot: string }> = {
    verified: { bg: "#E6F4EE", fg: "#1F7A52", dot: "#2D9F6F" },
    // Approved (profile listing) — distinct blue so it doesn't read as
    // "identity verified" or "trusted".
    approved: { bg: "#E8EEF8", fg: "#2A4A7F", dot: "#3A6AC4" },
    // Earned (completed Kinjo jobs) — amber, platform-recorded count.
    earned: { bg: "#FBF1DC", fg: "#8A5A1F", dot: "#C28C2C" },
    declared: { bg: "#F2F4F6", fg: "#4A5568", dot: "#A0AEC0" },
    muted: { bg: "#F7F8FA", fg: "#A0AEC0", dot: "#CBD5E0" },
  };
  const c = palette[tone];
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        background: c.bg,
        color: c.fg,
        fontSize: 11,
        fontWeight: 700,
        padding: "3px 9px",
        borderRadius: 999,
        whiteSpace: "nowrap",
      }}
    >
      <span
        aria-hidden
        style={{
          width: 6,
          height: 6,
          borderRadius: "50%",
          background: c.dot,
          display: "inline-block",
        }}
      />
      {label}
    </span>
  );
}

function Row({
  labelJa,
  labelEn,
  status,
  detail,
  pillOverride,
}: {
  labelJa: string;
  labelEn: string;
  status?: TrustEvidenceStatus;
  detail?: string;
  // For evidence categories that don't map cleanly to TrustEvidenceStatus
  // (earned platform counts, profile/listing approval). Bypasses statusLabel.
  pillOverride?: { tone: Tone; labelJa: string };
}) {
  const tone = pillOverride ? pillOverride.tone : toneFor(status ?? "not_provided");
  const labelText = pillOverride ? pillOverride.labelJa : statusLabel(status ?? "not_provided").ja;
  return (
    <div
      style={{
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "space-between",
        gap: 10,
        padding: "10px 0",
        borderTop: "1px solid #EDF2F7",
      }}
    >
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: "#1A202C" }}>
          {labelJa}
        </div>
        <div style={{ fontSize: 11, color: "#A0AEC0", marginTop: 1 }}>
          {labelEn}
        </div>
        {detail && (
          <div style={{ fontSize: 11, color: "#718096", marginTop: 4 }}>
            {detail}
          </div>
        )}
      </div>
      <Pill tone={tone} label={labelText} />
    </div>
  );
}

function profileListingPill(
  status: TrustPassport["profileListing"]["status"],
): { tone: Tone; labelJa: string } {
  // "approved" gets its OWN approved tone — NOT the green verified tone, so
  // listing approval cannot be visually confused with identity verification
  // or Kinjo trust review. Wording stays narrow.
  if (status === "approved") return { tone: "approved", labelJa: "プロフィール承認済み" };
  if (status === "pending") return { tone: "muted", labelJa: "プロフィール審査中" };
  return { tone: "muted", labelJa: "プロフィール未承認" };
}

function completedJobsPill(count: number): { tone: Tone; labelJa: string } {
  // Earned/platform evidence — NOT self-declared. The platform recorded
  // these completions. A neutral muted tone when there are no completions
  // yet (avoid implying the provider failed to do something).
  if (count <= 0) return { tone: "muted", labelJa: "実績なし" };
  return { tone: "earned", labelJa: `実績 ${count}件` };
}

export function TrustPassport({ passport }: { passport: TrustPassport }) {
  const listing = profileListingPill(passport.profileListing.status);
  const jobs = completedJobsPill(passport.skillEvidence.completedJobsCount);

  return (
    <section
      aria-label="信頼パスポート"
      style={{
        background: "#fff",
        border: "1px solid #EDF2F7",
        borderRadius: 18,
        padding: "14px 16px",
      }}
    >
      <header
        style={{
          display: "flex",
          alignItems: "baseline",
          justifyContent: "space-between",
          marginBottom: 6,
        }}
      >
        <h2 style={{ fontSize: 14, fontWeight: 800, color: "#1A202C", margin: 0 }}>
          信頼パスポート
        </h2>
        <span style={{ fontSize: 10, color: "#A0AEC0" }}>v{passport.passportVersion}</span>
      </header>
      <p style={{ fontSize: 11, color: "#718096", lineHeight: 1.6, margin: "0 0 6px" }}>
        Kinjoが確認できた項目と、本人が記入した項目を分けて表示しています。
        本人確認や資格証明は現時点では未対応です。
      </p>

      {/* Level 1 — Contact verified */}
      <Row
        labelJa="メール確認"
        labelEn="Email verified"
        status={passport.contact.emailVerified}
      />
      <Row
        labelJa="電話番号確認"
        labelEn="Phone verified"
        status={passport.contact.phoneVerified}
      />

      {/* Level 2 — Local presence (LISTED, not verified) */}
      <Row
        labelJa="対応エリア登録"
        labelEn="Service area listed"
        status={passport.localPresence.serviceAreaListed}
        detail={
          passport.basicProfile.serviceAreaCount > 0
            ? `登録エリア ${passport.basicProfile.serviceAreaCount}件（本人記入）`
            : undefined
        }
      />

      {/* Level 3 — Identity check (always unavailable in v0) */}
      <Row
        labelJa="本人確認"
        labelEn="ID check"
        status={passport.identity.idCheck}
        detail="本人確認のしくみは現時点では未対応です。"
      />

      {/* Level 4 — Skill evidence.
          Completed Kinjo jobs are EARNED platform-recorded counts — not
          self-declared. Render with the dedicated `earned` tone so this
          row reads differently from the self-declared service-area row. */}
      <Row
        labelJa="Kinjo完了案件"
        labelEn="Completed Kinjo jobs"
        pillOverride={jobs}
        detail={`${passport.skillEvidence.completedJobsCount}件（プラットフォーム記録）`}
      />
      <Row
        labelJa="資格・ライセンス"
        labelEn="Certificates / licenses"
        status={passport.skillEvidence.certificates.status}
        detail="登録のしくみは現時点では未対応です。"
      />
      <Row
        labelJa="ポートフォリオ"
        labelEn="Portfolio"
        status={passport.skillEvidence.portfolio.status}
        detail="登録のしくみは現時点では未対応です。"
      />

      {/* Level 5 — Kinjo trust review (always unavailable in v0).
          Deliberately NOT mapped from verificationStatus. */}
      <Row
        labelJa="Kinjoによる信頼レビュー"
        labelEn="Kinjo trust review"
        status={passport.kinjoReview.status}
        detail="人によるレビューのしくみは現時点では未対応です。"
      />

      {/* Profile/listing status — narrowly scoped, separate from trust review.
          Uses its own `approved` tone so it cannot be misread as identity
          verification or Kinjo trust review. */}
      <Row
        labelJa="掲載ステータス"
        labelEn="Profile listing status"
        pillOverride={listing}
        detail="掲載審査のみ。本人確認や信頼レビューではありません。"
      />
    </section>
  );
}
