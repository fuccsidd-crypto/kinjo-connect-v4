// POST /api/messages — contact-write enforcement (block guard on the existing
// conversation), with mocked prisma + auth.
//
// This exercises the WRITE path directly (not the conversation-start route),
// proving that an existing conversation cannot be used to send messages once
// contact is barred — either because the conversation is BLOCKED or because a
// Block row exists in either direction between the two parties.
//
// Read access to history is a separate, preserved capability and is NOT
// asserted here (see the block/read decision in the repair notes).

import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Auth mock ──────────────────────────────────────────────────────────────

const session: { user: { id: string; email: string } | null } = {
  user: { id: "user-customer", email: "customer@test.com" },
};

vi.mock("../src/lib/auth", () => ({
  auth: {
    api: {
      getSession: async () => (session.user ? { user: session.user } : null),
    },
  },
}));

vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
}));

// ─── DB mock ────────────────────────────────────────────────────────────────

const dbState = {
  // Conversation returned by requireConversationMember's findUnique.
  conversation: null as
    | null
    | {
        id: string;
        customerId: string;
        status: "ACTIVE" | "ARCHIVED" | "BLOCKED";
        provider: { userId: string };
      },
  block: null as null | { id: string },
  blockWhereArgs: [] as Array<Record<string, unknown>>,
  createdMessages: [] as Array<Record<string, unknown>>,
  audits: [] as Array<{ action: string; userId?: string | null; metadata?: Record<string, unknown> }>,
};

vi.mock("../src/lib/db", () => ({
  prisma: {
    conversation: {
      findUnique: async () => dbState.conversation,
    },
    block: {
      findFirst: async ({ where }: { where: Record<string, unknown> }) => {
        dbState.blockWhereArgs.push(where);
        return dbState.block;
      },
    },
    message: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        dbState.createdMessages.push(data);
        return {
          id: "msg-new",
          conversationId: data["conversationId"],
          senderId: data["senderId"],
          body: data["body"],
          sourceLanguage: data["sourceLanguage"] ?? null,
          createdAt: new Date(),
        };
      },
    },
    auditLog: {
      create: async ({
        data,
      }: {
        data: { action: string; userId?: string | null; metadata?: Record<string, unknown> };
      }) => {
        dbState.audits.push(data);
        return data;
      },
    },
  },
}));

import { POST } from "../src/app/api/messages/route";

function makeReq(body: unknown): Request {
  return new Request("http://localhost/api/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  session.user = { id: "user-customer", email: "customer@test.com" };
  dbState.conversation = {
    id: "conv-1",
    customerId: "user-customer",
    status: "ACTIVE",
    provider: { userId: "user-provider" },
  };
  dbState.block = null;
  dbState.blockWhereArgs = [];
  dbState.createdMessages = [];
  dbState.audits = [];
});

describe("POST /api/messages — contact-write enforcement", () => {
  // ── Regression: normal write still works ──────────────────────────────────
  it("sends a message in an ACTIVE conversation with no block (regression)", async () => {
    const res = await POST(makeReq({ conversationId: "conv-1", body: "hello" }));
    expect(res.status).toBe(200);
    expect(dbState.createdMessages.length).toBe(1);
  });

  // ── BLOCKED conversation bars writes ──────────────────────────────────────
  it("refuses to send into a BLOCKED conversation (403, no message written)", async () => {
    dbState.conversation!.status = "BLOCKED";
    const res = await POST(makeReq({ conversationId: "conv-1", body: "hello" }));
    expect(res.status).toBe(403);
    expect(dbState.createdMessages.length).toBe(0);
  });

  // ── Block row bars writes (both directions) ───────────────────────────────
  it("refuses to send when a Block row exists customer→provider (403, no message)", async () => {
    dbState.block = { id: "blk-1" };
    const res = await POST(makeReq({ conversationId: "conv-1", body: "hello" }));
    expect(res.status).toBe(403);
    expect(dbState.createdMessages.length).toBe(0);
  });

  it("refuses to send when a Block row exists provider→customer (other direction)", async () => {
    // The block predicate ORs both directions, so a provider→customer block
    // still bars the customer's write. The mock returns the block regardless of
    // stored direction; we assert the predicate covers both directions below.
    dbState.block = { id: "blk-2" };
    const res = await POST(makeReq({ conversationId: "conv-1", body: "hello" }));
    expect(res.status).toBe(403);
    expect(dbState.createdMessages.length).toBe(0);
    const where = dbState.blockWhereArgs[0] as {
      OR: Array<{ blockerId: string; blockedId: string }>;
    };
    expect(where.OR).toEqual(
      expect.arrayContaining([
        { blockerId: "user-customer", blockedId: "user-provider" },
        { blockerId: "user-provider", blockedId: "user-customer" },
      ]),
    );
  });

  // ── Generic, non-disclosing refusal ───────────────────────────────────────
  it("the 403 is generic and does not reveal block direction or mechanism", async () => {
    dbState.block = { id: "blk-1" };
    const res = await POST(makeReq({ conversationId: "conv-1", body: "hello" }));
    const json = (await res.json()) as Record<string, unknown>;
    expect(json.message).toBe("Contact is unavailable.");
    expect(JSON.stringify(json)).not.toMatch(/block/i);
    expect(JSON.stringify(json)).not.toContain("user-provider");
    expect(JSON.stringify(json)).not.toContain("user-customer");
  });

  // ── Audit ─────────────────────────────────────────────────────────────────
  it("writes a conversation.blocked audit row (metadata does not leak direction)", async () => {
    dbState.block = { id: "blk-1" };
    await POST(makeReq({ conversationId: "conv-1", body: "hello" }));
    const row = dbState.audits.find((a) => a.action === "conversation.blocked");
    expect(row).toBeTruthy();
    expect(row?.userId).toBe("user-customer");
    // Only the conversation id is recorded — no blocker/blocked identities.
    expect(JSON.stringify(row?.metadata ?? {})).not.toContain("user-provider");
  });
});
