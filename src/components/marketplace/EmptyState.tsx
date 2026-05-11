// EmptyState — warm, on-brand "no results" copy. Not a generic 404 vibe.

import Link from "next/link";

export function EmptyState({ hasFilters }: { hasFilters: boolean }) {
  return (
    <div
      style={{
        background: "#fff",
        border: "1px solid #EDF2F7",
        borderRadius: 16,
        padding: "32px 20px",
        textAlign: "center",
      }}
    >
      <div style={{ fontSize: 32, marginBottom: 8 }} aria-hidden>
        🌱
      </div>
      <div style={{ fontSize: 15, fontWeight: 700, color: "#1A202C" }}>
        {hasFilters ? "条件に合うプロが見つかりません" : "まだプロの登録がありません"}
      </div>
      <div style={{ fontSize: 13, color: "#718096", marginTop: 6, lineHeight: 1.7 }}>
        {hasFilters
          ? "条件を緩めて、もう一度お試しください。"
          : "このエリアのプロは現在準備中です。またお立ち寄りください。"}
      </div>
      {hasFilters && (
        <Link
          href="/"
          style={{
            display: "inline-block",
            marginTop: 14,
            background: "#2D9F6F",
            color: "#fff",
            textDecoration: "none",
            fontSize: 13,
            fontWeight: 700,
            padding: "9px 18px",
            borderRadius: 12,
          }}
        >
          条件をリセット
        </Link>
      )}
    </div>
  );
}
