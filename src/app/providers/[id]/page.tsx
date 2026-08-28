// Provider profile — public read.
//
// Same canonical pipeline as the homepage and /api/providers. The page itself
// never creates a conversation on render; conversation creation is explicit,
// happening only when the signed-in visitor clicks StartConversationButton,
// which calls POST /api/conversations (find-or-create on ACTIVE).
//
// CTA states (resolved by lib/providers/cta.ts):
//   - anonymous visitor → "サインインして問い合わせる" link to /sign-in
//   - signed-in + existing ACTIVE conversation → "メッセージを開く" deep link
//   - signed-in + no ACTIVE conversation → StartConversationButton, which on
//     click POSTs to /api/conversations and routes to /conversations/{id}.
//
// Archived/blocked conversations do not count as active reuse — a fresh ACTIVE
// conversation is created instead.

import Link from "next/link";
import { notFound } from "next/navigation";
import { ConversationStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth-helpers";
import { getPublicProviderProfile } from "@/lib/providers/service";
import { resolveProviderCtaState } from "@/lib/providers/cta";
import { TrustMeter } from "@/components/marketplace/TrustMeter";
import { TrustPassport } from "@/components/marketplace/TrustPassport";
import { LanguageBadges } from "@/components/marketplace/LanguageBadges";
import { VouchList } from "@/components/marketplace/VouchList";
import { StartConversationButton } from "@/components/marketplace/StartConversationButton";

function formatRate(yen: number): string {
  return `¥${yen.toLocaleString("ja-JP")}/時`;
}

function formatResponseTime(min: number | null): string | null {
  if (min == null) return null;
  if (min < 60) return `平均返信 約${min}分`;
  const h = Math.round(min / 60);
  return `平均返信 約${h}時間`;
}

export default async function ProviderProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const profile = await getPublicProviderProfile(id);
  if (!profile) notFound();

  const user = await getSessionUser();

  // CTA wiring: only reuse ACTIVE conversations. Archived/blocked conversations
  // do not count — the user should be able to start a fresh one.
  let existingConversationId: string | null = null;
  if (user) {
    const conv = await prisma.conversation.findFirst({
      where: { customerId: user.id, providerId: profile.id, status: ConversationStatus.ACTIVE },
      select: { id: true },
      orderBy: { updatedAt: "desc" },
    });
    existingConversationId = conv?.id ?? null;
  }
  const ctaState = resolveProviderCtaState(user?.id ?? null, existingConversationId, profile.id);

  const name = profile.displayNameJa ?? profile.displayName;
  const subName = profile.displayNameJa ? profile.displayName : null;
  const responseLabel = formatResponseTime(profile.responseTimeAvgMin);

  return (
    <div style={{ padding: "20px 20px 60px" }}>
      {/* On desktop the shell can be 1100px wide; constrain profile to 760px
          so the single-column layout stays readable and doesn't over-stretch. */}
      <div style={{ maxWidth: 760, margin: "0 auto" }}>
      <Link
        href="/"
        style={{
          color: "#718096",
          fontSize: 14,
          textDecoration: "none",
          display: "inline-block",
          marginBottom: 12,
        }}
      >
        ← マーケットプレイス
      </Link>

      <section
        style={{
          background: "#fff",
          border: "1px solid #EDF2F7",
          borderRadius: 18,
          padding: 18,
        }}
      >
        <div style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
          <div
            aria-hidden
            style={{
              width: 64,
              height: 64,
              borderRadius: "50%",
              background: "#F2F4F6",
              color: "#2D9F6F",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: 800,
              fontSize: 22,
              flexShrink: 0,
            }}
          >
            {profile.displayName.slice(0, 2).toUpperCase()}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 18, fontWeight: 800, color: "#1A202C" }}>{name}</div>
            {subName && (
              <div style={{ fontSize: 12, color: "#A0AEC0", marginTop: 2 }}>{subName}</div>
            )}
            {profile.originCountry && (
              <div style={{ fontSize: 13, color: "#718096", marginTop: 4 }}>
                {profile.originCountry}出身
              </div>
            )}
            <div
              style={{
                marginTop: 8,
                display: "flex",
                gap: 12,
                alignItems: "center",
                flexWrap: "wrap",
              }}
            >
              <span style={{ fontSize: 14, fontWeight: 800, color: "#2D9F6F" }}>
                {formatRate(profile.hourlyRate)}
              </span>
              {responseLabel && (
                <span style={{ fontSize: 12, color: "#718096" }}>{responseLabel}</span>
              )}
              {/* "対応実績 N件" (completed-jobs count) intentionally removed:
                  the underlying counter has no completed-Booking provenance, so
                  it must not be shown publicly as earned evidence until it does. */}
            </div>
          </div>
        </div>

        {profile.bio && (
          <div
            style={{
              fontSize: 14,
              color: "#4A5568",
              marginTop: 14,
              lineHeight: 1.8,
            }}
          >
            {profile.bio}
          </div>
        )}

        <div style={{ marginTop: 14 }}>
          <TrustMeter
            trust={profile.trust}
            listingStatus={profile.profileListing.status}
          />
        </div>

        <div style={{ marginTop: 16 }}>
          {ctaState.kind === "open_conversation" ? (
            <Link
              href={`/conversations/${ctaState.conversationId}`}
              style={primaryButton}
            >
              メッセージを開く
            </Link>
          ) : ctaState.kind === "sign_in" ? (
            <Link href="/sign-in" style={primaryButton}>
              サインインして問い合わせる
            </Link>
          ) : (
            <StartConversationButton providerId={ctaState.providerId} />
          )}
        </div>
      </section>

      <div style={{ marginTop: 18 }}>
        <TrustPassport passport={profile.trustPassport} />
      </div>

      <Section title="対応分野">
        {profile.skillsJa.length === 0 ? (
          <div style={{ fontSize: 13, color: "#A0AEC0" }}>登録されていません</div>
        ) : (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {profile.skillsJa.map((skill) => (
              <span
                key={skill}
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  background: "#F0F7F4",
                  color: "#2D9F6F",
                  padding: "5px 11px",
                  borderRadius: 999,
                }}
              >
                {skill}
              </span>
            ))}
          </div>
        )}
      </Section>

      <Section title="対応言語">
        <LanguageBadges languages={profile.languages} />
      </Section>

      <Section title="対応エリア">
        {profile.serviceAreas.length === 0 ? (
          <div style={{ fontSize: 13, color: "#A0AEC0" }}>登録されていません</div>
        ) : (
          <div style={{ fontSize: 13, color: "#4A5568", lineHeight: 1.8 }}>
            {profile.serviceAreas
              .map((a) => `${a.prefecture} ${a.city}`)
              .join(" ・ ")}
          </div>
        )}
      </Section>

      <Section title={`ご近所からの推薦（${profile.trust.vouchCount}件）`}>
        <VouchList vouches={profile.vouches} />
      </Section>

      <footer
        style={{
          marginTop: 36,
          fontSize: 11,
          color: "#A0AEC0",
          textAlign: "center",
          lineHeight: 1.7,
        }}
      >
        信頼スコアは目安であり、本人確認・法的認証ではありません。
      </footer>
      </div>{/* end desktop-width constraint */}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section style={{ marginTop: 18 }}>
      <h2
        style={{
          fontSize: 14,
          fontWeight: 800,
          color: "#1A202C",
          margin: "0 0 10px",
        }}
      >
        {title}
      </h2>
      {children}
    </section>
  );
}

const primaryButton: React.CSSProperties = {
  display: "inline-block",
  background: "#2D9F6F",
  color: "#fff",
  border: "none",
  borderRadius: 12,
  padding: "12px 18px",
  fontSize: 14,
  fontWeight: 700,
  textDecoration: "none",
  cursor: "pointer",
};

