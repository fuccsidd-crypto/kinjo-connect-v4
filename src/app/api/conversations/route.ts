// POST /api/conversations — find-or-create an ACTIVE conversation between
// the signed-in user (as customer) and a provider.
//
// requestId is null intentionally: this route handles provider-profile-initiated
// conversations that exist before the formal Request creation flow. The schema
// already supports requestId as optional on Conversation for exactly this case.
//
// Duplicate prevention: Serializable transaction + retry (best-effort). No DB
// unique constraint exists for (customerId, providerId, ACTIVE) in Phase 2A,
// so a tiny window remains under extreme contention. A future partial unique
// index can close this. P2034 (transaction conflict) is retried up to
// MAX_TX_ATTEMPTS total; other errors surface immediately.

import { NextResponse } from "next/server";
import { ConversationStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireUser, AuthError, blockBetweenWhere } from "@/lib/auth-helpers";
import { audit } from "@/lib/audit";
import { PUBLIC_PROVIDER_WHERE } from "@/lib/providers/query";

const MAX_TX_ATTEMPTS = 3;

function isSerializationConflict(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2034";
}

export async function POST(req: Request) {
  // 1. Auth
  let user;
  try {
    user = await requireUser();
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: "unauthorized" }, { status: e.status });
    }
    throw e;
  }

  // 2. Parse + validate body
  let payload: { providerId?: unknown };
  try {
    payload = await req.json();
  } catch {
    return NextResponse.json(
      { error: "bad_request", message: "Invalid JSON" },
      { status: 400 },
    );
  }

  const providerId =
    typeof payload.providerId === "string" ? payload.providerId.trim() : null;
  if (!providerId) {
    return NextResponse.json(
      { error: "bad_request", message: "providerId is required" },
      { status: 400 },
    );
  }
  if (providerId.length > 128) {
    return NextResponse.json(
      { error: "bad_request", message: "providerId too long" },
      { status: 400 },
    );
  }

  // 3. Fetch provider — only id and userId needed. Gated by the public
  // eligibility predicate (findFirst, not findUnique) so a non-public provider
  // (UNVERIFIED/PENDING/REJECTED/SUSPENDED, or inactive backing user) cannot be
  // contacted via a direct POST. It resolves to null → safe 404, indistinct
  // from a genuinely missing provider.
  const provider = await prisma.provider.findFirst({
    where: { id: providerId, ...PUBLIC_PROVIDER_WHERE },
    select: { id: true, userId: true },
  });
  if (!provider) {
    return NextResponse.json(
      { error: "not_found", message: "Provider not found" },
      { status: 404 },
    );
  }

  // 4. Self-conversation guard
  if (provider.userId === user.id) {
    return NextResponse.json(
      {
        error: "forbidden",
        message: "Cannot start a conversation with your own provider profile",
      },
      { status: 403 },
    );
  }

  // 5. Find-or-create with Serializable transaction + P2034 retry.
  //
  // The block / prior-BLOCKED-conversation guard runs INSIDE the transaction,
  // immediately before the find-or-create, so the availability read and the
  // create/reuse share one Serializable snapshot and are re-evaluated on every
  // P2034 retry — instead of reading block state and then racing an unguarded
  // create afterwards. NOTE: this narrows but does not fully close a race with
  // a block committed by a *separate* transaction, because there is no
  // block-creation flow to coordinate with under SSI (see repair notes / report
  // — closing it fully requires writer-side coordination or a DB constraint).
  // The refusal is intentionally generic and must NOT reveal who blocked whom.
  type TxResult =
    | { kind: "blocked" }
    | { kind: "ok"; conversationId: string; created: boolean };
  let txResult: TxResult | undefined;
  let lastError: unknown;

  for (let attempt = 1; attempt <= MAX_TX_ATTEMPTS; attempt++) {
    try {
      txResult = await prisma.$transaction(
        async (tx) => {
          const [block, blockedConversation] = await Promise.all([
            tx.block.findFirst({
              where: blockBetweenWhere(user.id, provider.userId),
              select: { id: true },
            }),
            tx.conversation.findFirst({
              where: {
                customerId: user.id,
                providerId: provider.id,
                status: ConversationStatus.BLOCKED,
              },
              select: { id: true },
            }),
          ]);
          if (block || blockedConversation) {
            return { kind: "blocked" as const };
          }

          const existing = await tx.conversation.findFirst({
            where: {
              customerId: user.id,
              providerId: provider.id,
              status: ConversationStatus.ACTIVE,
            },
            select: { id: true },
            orderBy: { updatedAt: "desc" },
          });
          if (existing) {
            return { kind: "ok" as const, conversationId: existing.id, created: false };
          }
          const conv = await tx.conversation.create({
            data: {
              customerId: user.id,
              providerId: provider.id,
              requestId: null,
              status: ConversationStatus.ACTIVE,
            },
            select: { id: true },
          });
          return { kind: "ok" as const, conversationId: conv.id, created: true };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
      lastError = undefined;
      break;
    } catch (e) {
      lastError = e;
      if (isSerializationConflict(e) && attempt < MAX_TX_ATTEMPTS) {
        continue; // retry on P2034
      }
      break; // non-retriable error or retries exhausted
    }
  }

  if (txResult === undefined) {
    if (isSerializationConflict(lastError)) {
      // eslint-disable-next-line no-console
      console.error("conversations.create.conflict_exhausted", {
        userId: user.id,
        providerId: provider.id,
        attempts: MAX_TX_ATTEMPTS,
      });
      return NextResponse.json(
        {
          error: "conflict",
          message: "Conversation creation conflicted. Please try again.",
        },
        { status: 409 },
      );
    }
    // eslint-disable-next-line no-console
    console.error("conversations.create.transaction_failed", {
      userId: user.id,
      providerId: provider.id,
      error: lastError instanceof Error ? lastError.message : String(lastError),
    });
    return NextResponse.json(
      {
        error: "internal_error",
        message: "Failed to create conversation. Please try again.",
      },
      { status: 500 },
    );
  }

  // Contact refused inside the transaction — generic 403 + generic audit.
  if (txResult.kind === "blocked") {
    await audit({
      action: "conversation.blocked",
      userId: user.id,
      metadata: { providerId: provider.id },
    });
    return NextResponse.json(
      { error: "forbidden", message: "Contact is unavailable." },
      { status: 403 },
    );
  }

  const { conversationId, created } = txResult;

  await audit({
    action: created ? "conversation.created" : "conversation.reused",
    userId: user.id,
    metadata: { conversationId, providerId: provider.id, created },
  });

  return NextResponse.json({ conversationId, created });
}
