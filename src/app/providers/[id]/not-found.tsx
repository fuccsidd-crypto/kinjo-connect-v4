// Warm 404 for provider profiles. Branded, not generic.

import Link from "next/link";

export default function ProviderNotFound() {
  return (
    <div style={{ padding: "60px 24px", textAlign: "center" }}>
      <div style={{ fontSize: 48, marginBottom: 8 }} aria-hidden>
        🍵
      </div>
      <h1 style={{ fontSize: 18, fontWeight: 800, color: "#1A202C", margin: "0 0 6px" }}>
        プロが見つかりません
      </h1>
      <p style={{ fontSize: 13, color: "#718096", lineHeight: 1.7, margin: "0 0 18px" }}>
        このプロフィールは存在しないか、削除された可能性があります。
      </p>
      <Link
        href="/"
        style={{
          display: "inline-block",
          background: "#2D9F6F",
          color: "#fff",
          textDecoration: "none",
          fontSize: 14,
          fontWeight: 700,
          padding: "10px 18px",
          borderRadius: 12,
        }}
      >
        マーケットプレイスへ戻る
      </Link>
    </div>
  );
}
