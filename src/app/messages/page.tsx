// Messages — list of conversations the signed-in user is part of.
//
// Auth-gated. This is the page that lived at `/` in Phase 0; Phase 1A moved
// it here so the homepage can host the public marketplace. The seeded demo
// conversation, mock-translation flow, and conversation membership checks
// are unchanged.

import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth-helpers";

export default async function MessagesPage() {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");

  const provider = await prisma.provider.findUnique({ where: { userId: user.id } });
  const conversations = await prisma.conversation.findMany({
    where: {
      OR: [
        { customerId: user.id },
        ...(provider ? [{ providerId: provider.id }] : []),
      ],
    },
    orderBy: { updatedAt: "desc" },
    include: {
      provider: { select: { displayNameJa: true, displayName: true } },
      customer: { select: { displayName: true, email: true } },
      messages: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { body: true, createdAt: true },
      },
    },
  });

  return (
    <div style={{ padding: "20px", maxWidth: 480, margin: "0 auto" }}>
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "8px 0 22px",
        }}
      >
        <div>
          <Link
            href="/"
            style={{
              color: "#718096",
              fontSize: 13,
              textDecoration: "none",
              display: "inline-block",
              marginBottom: 4,
            }}
          >
            ← マーケットプレイス
          </Link>
          <div style={{ fontWeight: 800, fontSize: 18 }}>メッセージ</div>
          <div style={{ fontSize: 12, color: "#A0AEC0", marginTop: 2 }}>{user.email}</div>
        </div>
        <form action="/api/auth/sign-out" method="POST">
          <button
            type="submit"
            style={{
              background: "#fff",
              border: "1px solid #EDF2F7",
              borderRadius: 10,
              padding: "8px 12px",
              fontSize: 12,
              color: "#4A5568",
              cursor: "pointer",
            }}
          >
            サインアウト
          </button>
        </form>
      </header>

      {conversations.length === 0 ? (
        <div
          style={{
            textAlign: "center",
            padding: "60px 20px",
            color: "#A0AEC0",
            fontSize: 14,
          }}
        >
          まだ会話はありません。
          <div style={{ fontSize: 12, marginTop: 8 }}>
            (シードデータを投入すると、デモ会話が表示されます: <code>pnpm prisma db seed</code>)
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {conversations.map((c) => {
            const otherName =
              c.customerId === user.id
                ? c.provider.displayNameJa ?? c.provider.displayName
                : c.customer.displayName ?? c.customer.email;
            const last = c.messages[0];
            return (
              <Link
                key={c.id}
                href={`/conversations/${c.id}`}
                style={{
                  background: "#fff",
                  borderRadius: 16,
                  padding: "14px 16px",
                  textDecoration: "none",
                  color: "inherit",
                  display: "block",
                  border: "1px solid #EDF2F7",
                }}
              >
                <div style={{ fontWeight: 700, fontSize: 15 }}>{otherName}</div>
                <div
                  style={{
                    fontSize: 13,
                    color: "#718096",
                    marginTop: 4,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {last?.body ?? "(メッセージなし)"}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
