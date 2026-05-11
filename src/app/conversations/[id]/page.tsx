// Conversation view (chat). Server component loads + authorizes; client
// component handles message send and translation requests.

import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth-helpers";
import { ChatView } from "@/components/ChatView";

export default async function ConversationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");

  const { id } = await params;
  const conversation = await prisma.conversation.findUnique({
    where: { id },
    include: {
      provider: { select: { id: true, userId: true, displayName: true, displayNameJa: true } },
      customer: { select: { id: true, displayName: true, email: true } },
      messages: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!conversation) notFound();

  const isMember =
    conversation.customerId === user.id || conversation.provider.userId === user.id;
  if (!isMember) {
    return (
      <div style={{ padding: 40, color: "#C53030" }}>
        この会話にアクセスする権限がありません。
      </div>
    );
  }

  const otherName =
    conversation.customerId === user.id
      ? conversation.provider.displayNameJa ?? conversation.provider.displayName
      : conversation.customer.displayName ?? conversation.customer.email;

  return (
    <div style={{ padding: "20px", maxWidth: 480, margin: "0 auto" }}>
      <Link
        href="/messages"
        style={{ color: "#718096", fontSize: 14, textDecoration: "none", display: "inline-block", marginBottom: 12 }}
      >
        ← メッセージ一覧
      </Link>
      <h2 style={{ fontSize: 18, fontWeight: 800, margin: "0 0 4px" }}>{otherName}</h2>
      <div style={{ fontSize: 12, color: "#2D9F6F", marginBottom: 16 }}>
        🔒 このチャットは近所コネクトで保護されています
      </div>
      <ChatView
        conversationId={conversation.id}
        currentUserId={user.id}
        initialMessages={conversation.messages.map((m) => ({
          id: m.id,
          senderId: m.senderId,
          body: m.body,
          sourceLanguage: m.sourceLanguage,
          createdAt: m.createdAt.toISOString(),
        }))}
      />
    </div>
  );
}
