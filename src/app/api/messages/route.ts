// POST /api/messages — send a message in a conversation.
// Authorization: sender must be a member of the conversation.

import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  requireUser,
  requireWritableConversation,
  ContactBlockedError,
  AuthError,
} from "@/lib/auth-helpers";
import { audit } from "@/lib/audit";

export async function POST(req: Request) {
  let user;
  try {
    user = await requireUser();
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: "unauthorized" }, { status: e.status });
    }
    throw e;
  }

  let payload: { conversationId?: unknown; body?: unknown; sourceLanguage?: unknown };
  try {
    payload = await req.json();
  } catch {
    return NextResponse.json({ error: "bad_request", message: "Invalid JSON" }, { status: 400 });
  }
  const conversationId = typeof payload.conversationId === "string" ? payload.conversationId : null;
  const body = typeof payload.body === "string" ? payload.body.trim() : null;
  const sourceLanguage =
    typeof payload.sourceLanguage === "string" ? payload.sourceLanguage : null;
  if (!conversationId || !body) {
    return NextResponse.json(
      { error: "bad_request", message: "conversationId and body are required" },
      { status: 400 },
    );
  }
  if (body.length > 4000) {
    return NextResponse.json(
      { error: "bad_request", message: "body too long (max 4000)" },
      { status: 400 },
    );
  }

  try {
    // Contact-write gate: membership AND not blocked (BLOCKED conversation or a
    // Block row in either direction). Reads are handled separately.
    await requireWritableConversation(user.id, conversationId);
  } catch (e) {
    if (e instanceof ContactBlockedError) {
      // Audit the refusal, but return the same generic 403 — no disclosure of
      // block direction or that a block (vs. other unavailability) is the cause.
      await audit({
        action: "conversation.blocked",
        userId: user.id,
        metadata: { conversationId },
      });
      return NextResponse.json({ error: "forbidden", message: e.message }, { status: e.status });
    }
    if (e instanceof AuthError) {
      return NextResponse.json({ error: "forbidden", message: e.message }, { status: e.status });
    }
    throw e;
  }

  const message = await prisma.message.create({
    data: { conversationId, senderId: user.id, body, sourceLanguage },
    select: { id: true, conversationId: true, senderId: true, body: true, sourceLanguage: true, createdAt: true },
  });

  await audit({
    action: "message.send",
    userId: user.id,
    metadata: { messageId: message.id, conversationId, length: body.length },
  });

  return NextResponse.json({ message });
}
