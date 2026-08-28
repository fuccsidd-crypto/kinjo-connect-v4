// TrustMeter — visual representation of a provider's trust score.
//
// Heuristic guidance, not certification. The accompanying caption keeps
// that promise honest in copy. Scores below the verified threshold show a
// neutral color; verified+strong scores fill warm green.

import type { ProfileListingStatus, TrustSnapshot } from "@/lib/providers/types";

export function TrustMeter({
  trust,
  listingStatus,
  compact = false,
}: {
  trust: TrustSnapshot;
  // Narrow public listing-approval status — NOT the raw moderation enum.
  listingStatus: ProfileListingStatus;
  compact?: boolean;
}) {
  const pct = Math.max(0, Math.min(100, trust.score));
  const verified = listingStatus === "approved";
  const fill = verified ? "#2D9F6F" : "#A0AEC0";

  return (
    <div aria-label={`信頼スコア ${pct} / 100`} style={{ width: "100%" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          fontSize: 11,
          color: "#718096",
          marginBottom: 4,
        }}
      >
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          {verified && (
            // Provider.verificationStatus === VERIFIED means the provider's
            // public profile/listing has been approved for display. It does
            // NOT mean identity was verified, background was checked, or a
            // manual Kinjo trust review occurred. Wording must reflect that.
            <span
              aria-label="プロフィール承認済み"
              title="プロフィール承認済み"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: 14,
                height: 14,
                borderRadius: "50%",
                background: "#2D9F6F",
                color: "#fff",
                fontSize: 9,
                fontWeight: 800,
              }}
            >
              ✓
            </span>
          )}
          <span>信頼スコア</span>
        </span>
        <span style={{ color: verified ? "#2D9F6F" : "#A0AEC0", fontWeight: 700 }}>
          {pct}
        </span>
      </div>
      <div
        style={{
          width: "100%",
          height: compact ? 4 : 6,
          background: "#EDF2F7",
          borderRadius: 999,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            width: `${pct}%`,
            height: "100%",
            background: fill,
            transition: "width 240ms ease",
          }}
        />
      </div>
      {!compact && (
        <div style={{ fontSize: 10, color: "#A0AEC0", marginTop: 4 }}>
          推薦 {trust.vouchCount}件
          {trust.reviewCount > 0 && trust.avgRating != null && (
            <> · レビュー平均 {trust.avgRating.toFixed(1)}（{trust.reviewCount}件）</>
          )}
        </div>
      )}
    </div>
  );
}
