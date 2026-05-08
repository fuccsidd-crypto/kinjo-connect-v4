// GET /api/conversations/[id]/messages — load all messages in a conversation.
// Authorization: caller must be a member.

import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser, requireConversationMember, AuthError } from "@/lib/auth-helpers";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  let user;
  try {
    user = await requireUser();
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: "unauthorized" }, { status: e.status });
    }
    throw e;
  }

  const { id: conversationId } = await ctx.params;

  try {
    await requireConversationMember(user.id, conversationId);
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: "forbidden", message: e.message }, { status: e.status });
    }
    throw e;
  }

  const messages = await prisma.message.findMany({
    where: { conversationId },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      senderId: true,
      body: true,
      sourceLanguage: true,
      createdAt: true,
    },
  });

  return NextResponse.json({ messages });
}
