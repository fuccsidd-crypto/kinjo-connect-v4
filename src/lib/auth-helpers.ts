// Authorization helpers. Authentication answers "who is this".
// These answer "is this person allowed to touch this resource".
// UI hiding is decoration; only these checks are security.

import { headers } from "next/headers";
import { ConversationStatus, type Prisma } from "@prisma/client";
import { auth } from "./auth";
import { prisma } from "./db";

export type SessionUser = {
  id: string;
  email: string;
  displayName: string | null;
  preferredLanguage: string;
};

export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.status = status;
  }
}

/**
 * Generic contact-availability refusal. Extends AuthError(403) with a message
 * that MUST NOT disclose who blocked whom, or that a block (vs. some other
 * unavailability) is the specific cause. It is a distinct subtype so routes can
 * audit `conversation.blocked` without leaking anything to the client.
 */
export class ContactBlockedError extends AuthError {
  constructor() {
    super("Contact is unavailable.", 403);
  }
}

/**
 * Block predicate between two users, in either direction. Reusable with the
 * global prisma client or a transaction client so every contact path applies
 * the same rule and cannot drift.
 */
export function blockBetweenWhere(
  userA: string,
  userB: string,
): Prisma.BlockWhereInput {
  return {
    OR: [
      { blockerId: userA, blockedId: userB },
      { blockerId: userB, blockedId: userA },
    ],
  };
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return null;
  const u = session.user as {
    id: string;
    email: string;
    displayName?: string | null;
    preferredLanguage?: string;
  };
  return {
    id: u.id,
    email: u.email,
    displayName: u.displayName ?? null,
    preferredLanguage: u.preferredLanguage ?? "ja",
  };
}

export async function requireUser(): Promise<SessionUser> {
  const u = await getSessionUser();
  if (!u) throw new AuthError("Not authenticated", 401);
  return u;
}

/**
 * Confirms the given user is one of the two parties on the given conversation.
 * The conversation has a customer (User) and a provider (Provider whose
 * .userId is the provider's User row). We accept either side.
 *
 * Returns the conversation if allowed; throws AuthError(403) if not.
 */
export async function requireConversationMember(
  userId: string,
  conversationId: string,
) {
  const conv = await prisma.conversation.findUnique({
    where: { id: conversationId },
    include: { provider: { select: { userId: true } } },
  });
  if (!conv) throw new AuthError("Conversation not found", 404);
  const isCustomer = conv.customerId === userId;
  const isProvider = conv.provider.userId === userId;
  if (!isCustomer && !isProvider) {
    throw new AuthError("Not a member of this conversation", 403);
  }
  return { conversation: conv, role: isCustomer ? "customer" as const : "provider" as const };
}

/**
 * Contact-write gate. Confirms membership (via requireConversationMember) AND
 * that contact is currently permitted between the two parties: the conversation
 * is not BLOCKED, and no Block row exists in either direction. Used by every
 * write/contact path (e.g. sending a message).
 *
 * Read access to existing history is intentionally NOT gated here — blocking
 * bars future contact and writes, but does not retroactively erase a member's
 * ability to read messages that already exist (see repair notes).
 *
 * Throws ContactBlockedError (generic 403) when contact is barred, so the
 * refusal cannot be distinguished by the client from other unavailability.
 */
export async function requireWritableConversation(
  userId: string,
  conversationId: string,
) {
  const { conversation, role } = await requireConversationMember(
    userId,
    conversationId,
  );
  if (conversation.status === ConversationStatus.BLOCKED) {
    throw new ContactBlockedError();
  }
  const block = await prisma.block.findFirst({
    where: blockBetweenWhere(conversation.customerId, conversation.provider.userId),
    select: { id: true },
  });
  if (block) {
    throw new ContactBlockedError();
  }
  return { conversation, role };
}

/**
 * Confirms the given user can act on the given message — i.e. they are a
 * member of the conversation that owns it. Used by /api/translate.
 */
export async function requireMessageAccess(userId: string, messageId: string) {
  const msg = await prisma.message.findUnique({
    where: { id: messageId },
    include: {
      conversation: {
        include: { provider: { select: { userId: true } } },
      },
    },
  });
  if (!msg) throw new AuthError("Message not found", 404);
  const conv = msg.conversation;
  const isCustomer = conv.customerId === userId;
  const isProvider = conv.provider.userId === userId;
  if (!isCustomer && !isProvider) {
    throw new AuthError("Not a member of this message's conversation", 403);
  }
  return { message: msg, conversation: conv };
}
