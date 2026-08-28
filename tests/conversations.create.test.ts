// POST /api/conversations — find-or-create with mocked prisma + auth.
//
// Coverage:
//   - 401 unauthenticated
//   - 400 invalid JSON
//   - 400 missing providerId
//   - 400 non-string providerId
//   - 400 empty/whitespace providerId
//   - 400 oversized providerId (>128)
//   - 404 provider not found
//   - 403 self-conversation (provider.userId === caller user.id)
//   - existing ACTIVE conversation → { created: false }, no new row written
//   - ARCHIVED conversation does not count as reuse → creates new
//   - BLOCKED conversation or Block row (either direction) → generic 403, no row
//   - no active conversation → creates with requestId:null, status:ACTIVE
//   - findFirst receives exact ACTIVE lookup shape
//   - $transaction called with Serializable isolation level
//   - P2034 on first attempt → retried; second attempt succeeds
//   - P2034 on all attempts → 409 conflict (safe, no raw Prisma details)
//   - response is minimal: only { conversationId, created }
//   - audit row written on create and on reuse

import { describe, it, expect, vi, beforeEach } from "vitest";
import { Prisma } from "@prisma/client";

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

// ─── DB state ───────────────────────────────────────────────────────────────

type TxState = {
  existingActiveConversation: { id: string } | null;
  createdConversations: Array<{
    customerId: string;
    providerId: string;
    requestId: null;
    status: string;
  }>;
  findFirstArgs: Array<Record<string, unknown>>;
  p2034FailsRemaining: number;
};

const dbState = {
  provider: null as null | { id: string; userId: string },
  // Block guard state (checked INSIDE the find-or-create transaction).
  block: null as null | { id: string },
  blockWhereArgs: [] as Array<Record<string, unknown>>,
  blockedConversation: null as null | { id: string },
  blockedConvWhereArgs: [] as Array<Record<string, unknown>>,
  tx: {
    existingActiveConversation: null,
    createdConversations: [],
    findFirstArgs: [],
    p2034FailsRemaining: 0,
  } as TxState,
  lastTxOptions: undefined as unknown,
  txCallCount: 0,
  audits: [] as Array<{ action: string; userId?: string | null; metadata?: Record<string, unknown> }>,
};

// The block / BLOCKED-conversation guard now runs INSIDE the transaction, so
// the tx client must expose block.findFirst and route the BLOCKED-conversation
// lookup here (not to a top-level prisma method).
function makeTxMock(txState: TxState) {
  return {
    block: {
      findFirst: async (args: { where: Record<string, unknown> }) => {
        dbState.blockWhereArgs.push(args.where);
        return dbState.block;
      },
    },
    conversation: {
      findFirst: async (args: {
        where: Record<string, unknown>;
        select?: unknown;
        orderBy?: unknown;
      }) => {
        // BLOCKED-conversation guard lookup.
        if (args.where["status"] === "BLOCKED") {
          dbState.blockedConvWhereArgs.push(args.where);
          return dbState.blockedConversation;
        }
        // ACTIVE find-or-create lookup.
        txState.findFirstArgs.push({ ...args.where });
        if (args.where["status"] === "ACTIVE" && txState.existingActiveConversation) {
          return txState.existingActiveConversation;
        }
        return null;
      },
      create: async ({ data }: { data: Record<string, unknown> }) => {
        txState.createdConversations.push({
          customerId: data["customerId"] as string,
          providerId: data["providerId"] as string,
          requestId: null,
          status: data["status"] as string,
        });
        return { id: "conv-new" };
      },
    },
  };
}

vi.mock("../src/lib/db", () => ({
  prisma: {
    provider: {
      // Route uses findFirst so the public-eligibility predicate can be ANDed
      // into the where; the mock matches on the id facet only.
      findFirst: async ({ where }: { where: { id: string } }) => {
        if (dbState.provider && dbState.provider.id === where.id) {
          return dbState.provider;
        }
        return null;
      },
    },
    // Block + BLOCKED-conversation + ACTIVE lookups all run inside the
    // transaction now — see makeTxMock. No top-level block/conversation methods.
    $transaction: async (
      callback: (tx: ReturnType<typeof makeTxMock>) => Promise<unknown>,
      options?: unknown,
    ) => {
      dbState.lastTxOptions = options;
      dbState.txCallCount++;
      if (dbState.tx.p2034FailsRemaining > 0) {
        dbState.tx.p2034FailsRemaining--;
        throw new Prisma.PrismaClientKnownRequestError(
          "Transaction failed due to a write conflict or a deadlock",
          { code: "P2034", clientVersion: "6.0.0" },
        );
      }
      return callback(makeTxMock(dbState.tx));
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

// ─── Import after mocks ──────────────────────────────────────────────────────

import { POST } from "../src/app/api/conversations/route";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function makeReq(body: unknown): Request {
  return new Request("http://localhost/api/conversations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function makeBadJsonReq(): Request {
  return new Request("http://localhost/api/conversations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "not-json{{{",
  });
}

// ─── Reset ────────────────────────────────────────────────────────────────────

beforeEach(() => {
  session.user = { id: "user-customer", email: "customer@test.com" };
  dbState.provider = { id: "prov-1", userId: "user-provider" };
  dbState.block = null;
  dbState.blockWhereArgs = [];
  dbState.blockedConversation = null;
  dbState.blockedConvWhereArgs = [];
  dbState.tx.existingActiveConversation = null;
  dbState.tx.createdConversations = [];
  dbState.tx.findFirstArgs = [];
  dbState.tx.p2034FailsRemaining = 0;
  dbState.lastTxOptions = undefined;
  dbState.txCallCount = 0;
  dbState.audits = [];
});

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("POST /api/conversations", () => {
  // ── Auth ──────────────────────────────────────────────────────────────────

  it("401 when unauthenticated", async () => {
    session.user = null;
    const res = await POST(makeReq({ providerId: "prov-1" }));
    expect(res.status).toBe(401);
    const json = (await res.json()) as { error: string };
    expect(json.error).toBe("unauthorized");
  });

  // ── Input validation ──────────────────────────────────────────────────────

  it("400 on invalid JSON body", async () => {
    const res = await POST(makeBadJsonReq());
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: string }).error).toBe("bad_request");
  });

  it("400 when providerId is missing", async () => {
    const res = await POST(makeReq({}));
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: string }).error).toBe("bad_request");
  });

  it("400 when providerId is a number (non-string)", async () => {
    const res = await POST(makeReq({ providerId: 42 }));
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: string }).error).toBe("bad_request");
  });

  it("400 when providerId is empty string after trim", async () => {
    const res = await POST(makeReq({ providerId: "   " }));
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: string }).error).toBe("bad_request");
  });

  it("400 when providerId exceeds 128 characters", async () => {
    const res = await POST(makeReq({ providerId: "x".repeat(129) }));
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: string }).error).toBe("bad_request");
  });

  // ── Provider existence ────────────────────────────────────────────────────

  it("404 when provider does not exist", async () => {
    dbState.provider = null;
    const res = await POST(makeReq({ providerId: "prov-1" }));
    expect(res.status).toBe(404);
    expect(((await res.json()) as { error: string }).error).toBe("not_found");
    expect(dbState.tx.createdConversations.length).toBe(0);
  });

  // ── Self-conversation guard ───────────────────────────────────────────────

  it("403 when authenticated user is the provider (self-conversation blocked)", async () => {
    dbState.provider = { id: "prov-1", userId: "user-customer" };
    const res = await POST(makeReq({ providerId: "prov-1" }));
    expect(res.status).toBe(403);
    expect(((await res.json()) as { error: string }).error).toBe("forbidden");
    expect(dbState.tx.createdConversations.length).toBe(0);
  });

  // ── Transaction isolation ─────────────────────────────────────────────────

  it("$transaction is called with Serializable isolation level", async () => {
    await POST(makeReq({ providerId: "prov-1" }));
    expect(dbState.lastTxOptions).toMatchObject({
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  });

  // ── findFirst query shape ─────────────────────────────────────────────────

  it("findFirst receives exact ACTIVE lookup shape (customerId, providerId, status)", async () => {
    await POST(makeReq({ providerId: "prov-1" }));
    expect(dbState.tx.findFirstArgs.length).toBe(1);
    expect(dbState.tx.findFirstArgs[0]).toMatchObject({
      customerId: "user-customer",
      providerId: "prov-1",
      status: "ACTIVE",
    });
  });

  // ── Find-or-create: reuse ─────────────────────────────────────────────────

  it("returns existing ACTIVE conversation without creating a new one", async () => {
    dbState.tx.existingActiveConversation = { id: "conv-existing" };
    const res = await POST(makeReq({ providerId: "prov-1" }));
    expect(res.status).toBe(200);
    const json = (await res.json()) as { conversationId: string; created: boolean };
    expect(json.conversationId).toBe("conv-existing");
    expect(json.created).toBe(false);
    expect(dbState.tx.createdConversations.length).toBe(0);
  });

  // ── Find-or-create: ARCHIVED invisible (no block) ─────────────────────────

  it("creates a new conversation when only an ARCHIVED conversation exists (no block present)", async () => {
    // existingActiveConversation null simulates the ACTIVE status filter
    // returning nothing — an ARCHIVED row would be filtered out in SQL. With no
    // block and no BLOCKED conversation, a fresh ACTIVE conversation is created.
    dbState.tx.existingActiveConversation = null;
    const res = await POST(makeReq({ providerId: "prov-1" }));
    expect(res.status).toBe(200);
    const json = (await res.json()) as { conversationId: string; created: boolean };
    expect(json.created).toBe(true);
    expect(dbState.tx.createdConversations.length).toBe(1);
  });

  // ── Block enforcement ─────────────────────────────────────────────────────

  it("a BLOCKED conversation prevents creating a replacement ACTIVE conversation (403, no row)", async () => {
    dbState.blockedConversation = { id: "conv-blocked" };
    const res = await POST(makeReq({ providerId: "prov-1" }));
    expect(res.status).toBe(403);
    expect(((await res.json()) as { error: string }).error).toBe("forbidden");
    expect(dbState.tx.createdConversations.length).toBe(0);
    // The guard runs inside the serializable transaction: the tx IS entered,
    // detects the block, and returns without creating anything.
    expect(dbState.txCallCount).toBe(1);
  });

  it("a Block row (customer→provider) returns 403 and creates no conversation", async () => {
    dbState.block = { id: "blk-1" };
    const res = await POST(makeReq({ providerId: "prov-1" }));
    expect(res.status).toBe(403);
    expect(((await res.json()) as { error: string }).error).toBe("forbidden");
    expect(dbState.tx.createdConversations.length).toBe(0);
    expect(dbState.txCallCount).toBe(1);
  });

  it("evaluates the block guard INSIDE the serializable transaction (not before it)", async () => {
    // Regression pin for the check-then-create race: the availability read must
    // share the transaction's snapshot with the find-or-create, so it is never
    // performed as a separate pre-transaction read.
    dbState.block = { id: "blk-1" };
    await POST(makeReq({ providerId: "prov-1" }));
    // Block lookup happened, and it happened within the (single) tx invocation.
    expect(dbState.blockWhereArgs.length).toBeGreaterThan(0);
    expect(dbState.txCallCount).toBe(1);
    expect(dbState.tx.createdConversations.length).toBe(0);
  });

  it("checks blocks in BOTH directions (customer↔provider users)", async () => {
    dbState.block = { id: "blk-1" };
    await POST(makeReq({ providerId: "prov-1" }));
    // The block lookup must OR both directions over the two user ids.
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

  it("the BLOCKED-conversation lookup is scoped to this customer+provider", async () => {
    dbState.blockedConversation = { id: "conv-blocked" };
    await POST(makeReq({ providerId: "prov-1" }));
    expect(dbState.blockedConvWhereArgs[0]).toMatchObject({
      customerId: "user-customer",
      providerId: "prov-1",
      status: "BLOCKED",
    });
  });

  it("the 403 response is generic and does not reveal who blocked whom", async () => {
    dbState.block = { id: "blk-1" };
    const res = await POST(makeReq({ providerId: "prov-1" }));
    const json = (await res.json()) as Record<string, unknown>;
    expect(JSON.stringify(json)).not.toContain("user-provider");
    expect(JSON.stringify(json)).not.toContain("user-customer");
    expect(JSON.stringify(json)).not.toMatch(/block/i);
    // No leak of which direction or mechanism caused the refusal.
    expect(json.message).toBe("Contact is unavailable.");
  });

  // ── New conversation shape ────────────────────────────────────────────────

  it("new conversation has requestId:null, status:ACTIVE, correct customer and provider", async () => {
    await POST(makeReq({ providerId: "prov-1" }));
    const row = dbState.tx.createdConversations[0];
    expect(row.requestId).toBeNull();
    expect(row.status).toBe("ACTIVE");
    expect(row.customerId).toBe("user-customer");
    expect(row.providerId).toBe("prov-1");
  });

  // ── Retry: P2034 on first attempt, success on second ─────────────────────

  it("retries once after P2034 and succeeds on the second attempt", async () => {
    dbState.tx.p2034FailsRemaining = 1; // fail attempt 1, succeed attempt 2
    const res = await POST(makeReq({ providerId: "prov-1" }));
    expect(res.status).toBe(200);
    const json = (await res.json()) as { conversationId: string; created: boolean };
    expect(json.created).toBe(true);
    expect(dbState.txCallCount).toBe(2); // one conflict + one success
  });

  // ── Retry: P2034 exhausted → 409 ─────────────────────────────────────────

  it("returns 409 with safe message when all retry attempts fail with P2034", async () => {
    // The route logs conflict_exhausted via console.error on the expected path
    // — silence it for clean test output. We still assert the structured response.
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      dbState.tx.p2034FailsRemaining = 3; // fail all 3 attempts
      const res = await POST(makeReq({ providerId: "prov-1" }));
      expect(res.status).toBe(409);
      const json = (await res.json()) as { error: string; message: string };
      expect(json.error).toBe("conflict");
      // Must not expose raw Prisma error internals
      expect(json.message).not.toContain("P2034");
      expect(json.message).not.toContain("PrismaClientKnownRequestError");
      expect(json.message.length).toBeGreaterThan(0);
      expect(dbState.txCallCount).toBe(3); // all MAX_TX_ATTEMPTS exhausted
      expect(dbState.tx.createdConversations.length).toBe(0);
      // Verify the route did log the exhaustion (operator-visible diagnostic).
      expect(errSpy).toHaveBeenCalledWith(
        "conversations.create.conflict_exhausted",
        expect.objectContaining({ attempts: 3 }),
      );
    } finally {
      errSpy.mockRestore();
    }
  });

  // ── Response shape ────────────────────────────────────────────────────────

  it("response contains only conversationId and created — no raw model fields", async () => {
    const res = await POST(makeReq({ providerId: "prov-1" }));
    expect(res.status).toBe(200);
    const json = (await res.json()) as Record<string, unknown>;
    expect(Object.keys(json).sort()).toEqual(["conversationId", "created"].sort());
    expect(json).not.toHaveProperty("provider");
    expect(json).not.toHaveProperty("customer");
    expect(json).not.toHaveProperty("request");
    expect(json).not.toHaveProperty("messages");
    expect(json).not.toHaveProperty("customerId");
    expect(json).not.toHaveProperty("providerId");
    expect(json).not.toHaveProperty("status");
    expect(json).not.toHaveProperty("requestId");
  });

  // ── Audit ─────────────────────────────────────────────────────────────────

  it("writes conversation.created audit row on new conversation", async () => {
    await POST(makeReq({ providerId: "prov-1" }));
    const row = dbState.audits.find((a) => a.action === "conversation.created");
    expect(row).toBeTruthy();
    expect(row?.userId).toBe("user-customer");
  });

  it("writes conversation.reused audit row on existing active conversation", async () => {
    dbState.tx.existingActiveConversation = { id: "conv-existing" };
    await POST(makeReq({ providerId: "prov-1" }));
    const row = dbState.audits.find((a) => a.action === "conversation.reused");
    expect(row).toBeTruthy();
    expect(row?.userId).toBe("user-customer");
  });
});
