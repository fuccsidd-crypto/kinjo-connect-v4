// VouchList — recommendation chips on the provider profile.
// Voucher display name only. Vouch provenance and free-text notes are
// intentionally NOT shown — see `PublicVouch` in lib/providers/types.ts.

import type { PublicVouch } from "@/lib/providers/types";

export function VouchList({ vouches }: { vouches: PublicVouch[] }) {
  if (vouches.length === 0) {
    return (
      <div style={{ fontSize: 13, color: "#A0AEC0", lineHeight: 1.6 }}>
        まだ推薦はありません。
      </div>
    );
  }
  return (
    <ul
      style={{
        listStyle: "none",
        padding: 0,
        margin: 0,
        display: "flex",
        flexDirection: "column",
        gap: 8,
      }}
    >
      {vouches.map((v) => (
        <li
          key={v.id}
          style={{
            background: "#FAFBFE",
            border: "1px solid #EDF2F7",
            borderRadius: 12,
            padding: "10px 12px",
          }}
        >
          <span style={{ fontSize: 13, fontWeight: 700, color: "#1A202C" }}>
            {v.voucherDisplayName ?? "ご近所さん"}
          </span>
        </li>
      ))}
    </ul>
  );
}
