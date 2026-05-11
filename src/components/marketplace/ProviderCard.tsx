// ProviderCard — V3-style provider card.
// Warm, neighborhood-marketplace tone: name + origin + warm bio snippet,
// language badges, trust meter, top skill chips, hourly rate, response time.

import Link from "next/link";
import type { Route } from "next";
import type { ProviderListItem } from "@/lib/providers/types";
import { TrustMeter } from "./TrustMeter";
import { LanguageBadges } from "./LanguageBadges";

function initials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "👤";
  const parts = trimmed.split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2);
  return (parts[0][0] ?? "") + (parts[1][0] ?? "");
}

function formatRate(yen: number): string {
  return `¥${yen.toLocaleString("ja-JP")}/時`;
}

function formatResponseTime(min: number | null): string | null {
  if (min == null) return null;
  if (min < 60) return `平均返信 ${min}分`;
  const h = Math.round(min / 60);
  return `平均返信 約${h}時間`;
}

export function ProviderCard({ provider }: { provider: ProviderListItem }) {
  const name = provider.displayNameJa ?? provider.displayName;
  const subName = provider.displayNameJa ? provider.displayName : null;
  const responseLabel = formatResponseTime(provider.responseTimeAvgMin);

  return (
    <Link
      href={`/providers/${provider.id}` as Route}
      style={{
        display: "block",
        background: "#fff",
        borderRadius: 18,
        padding: 16,
        textDecoration: "none",
        color: "inherit",
        border: "1px solid #EDF2F7",
      }}
    >
      <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
        <div
          aria-hidden
          style={{
            width: 48,
            height: 48,
            borderRadius: "50%",
            background: "#F2F4F6",
            color: "#2D9F6F",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontWeight: 800,
            fontSize: 16,
            flexShrink: 0,
          }}
        >
          {initials(provider.displayName)}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              fontWeight: 800,
              fontSize: 15,
              color: "#1A202C",
              lineHeight: 1.3,
            }}
          >
            {name}
          </div>
          {subName && (
            <div style={{ fontSize: 11, color: "#A0AEC0", marginTop: 1 }}>
              {subName}
            </div>
          )}
          {provider.originCountry && (
            <div style={{ fontSize: 12, color: "#718096", marginTop: 3 }}>
              {provider.originCountry}出身
            </div>
          )}
        </div>
        <div style={{ textAlign: "right", flexShrink: 0 }}>
          <div style={{ fontSize: 13, fontWeight: 800, color: "#2D9F6F" }}>
            {formatRate(provider.hourlyRate)}
          </div>
          {responseLabel && (
            <div style={{ fontSize: 11, color: "#A0AEC0", marginTop: 2 }}>
              {responseLabel}
            </div>
          )}
        </div>
      </div>

      {provider.bio && (
        <div
          style={{
            fontSize: 13,
            color: "#4A5568",
            marginTop: 10,
            lineHeight: 1.6,
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
          }}
        >
          {provider.bio}
        </div>
      )}

      {provider.skillsJa.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
          {provider.skillsJa.slice(0, 3).map((skill) => (
            <span
              key={skill}
              style={{
                fontSize: 11,
                fontWeight: 600,
                background: "#F0F7F4",
                color: "#2D9F6F",
                padding: "3px 9px",
                borderRadius: 999,
              }}
            >
              {skill}
            </span>
          ))}
        </div>
      )}

      <div style={{ marginTop: 12 }}>
        <LanguageBadges languages={provider.languages} />
      </div>

      <div style={{ marginTop: 12 }}>
        <TrustMeter
          trust={provider.trust}
          verificationStatus={provider.verificationStatus}
          compact
        />
      </div>
    </Link>
  );
}
