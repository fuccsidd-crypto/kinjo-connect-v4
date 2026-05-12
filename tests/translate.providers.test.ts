// Provider adapter tests + provider-switching end-to-end.
//
// Coverage:
//   - mock provider returns a translation without an API key
//   - mock provider returns realistic translations for seeded demo bodies
//   - mock provider preserves [REDACTED:*] tokens in labeled-fallback path
//   - mock provider supports ja-simple
//   - /api/translate end-to-end with TRANSLATION_PROVIDER=mock:
//       returns 200, persists row with provider="mock", audits provider="mock",
//       does NOT consume the cost guardrail
//   - cache hit path still works when provider is mock
//   - Anthropic adapter categorizes 402/billing → provider_billing_failed
//   - Anthropic adapter categorizes 401/403 → provider_auth_failed
//   - Anthropic adapter categorizes 404/model-not-found → provider_model_unavailable

import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Module mocks (auth, prisma, headers) ───────────────────────────────────

const session: { user: { id: string; email: string } | null } = {
  user: { id: "user-customer", email: "demo@kinjo.demo" },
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

const dbState = {
  message: null as null | {
    id: string;
    body: string;
    sourceLanguage: string | null;
    conversationId: string;
    conversation: {
      id: string;
      customerId: string;
      providerId: string;
      requestId: string | null;
      provider: { userId: string };
    };
  },
  cache: null as null | {
    translatedBody: string;
    modelUsed: string;
    confidence: number;
    redactionApplied: boolean;
    provider: string;
    mode: "NATURAL" | "POLITE" | "EASY_JA";
  },
  upserts: [] as Array<Record<string, unknown>>,
  audits: [] as Array<{ action: string; metadata?: Record<string, unknown> }>,
  roles: [] as Array<{ role: string }>,
};

vi.mock("../src/lib/db", () => ({
  prisma: {
    message: {
      findUnique: async ({ where: { id } }: { where: { id: string } }) =>
        dbState.message && dbState.message.id === id ? dbState.message : null,
    },
    messageTranslation: {
      findUnique: async () => dbState.cache,
      upsert: async ({ create }: { create: Record<string, unknown> }) => {
        dbState.upserts.push(create);
        return create;
      },
    },
    auditLog: {
      create: async ({
        data,
      }: {
        data: { action: string; metadata?: Record<string, unknown> };
      }) => {
        dbState.audits.push(data);
        return data;
      },
    },
    userRoleAssignment: {
      findMany: async () => dbState.roles,
    },
    conversation: {
      findUnique: async () =>
        dbState.message
          ? { ...dbState.message.conversation, requestId: dbState.message.conversation.requestId }
          : null,
    },
    booking: {
      findFirst: async () => null,
    },
  },
}));

// ─── Imports (after mocks) ──────────────────────────────────────────────────

import { POST } from "../src/app/api/translate/route";
import { callMock, _lastMockInput, _resetMockProbe } from "../src/lib/ai/providers/mock";
import { callAnthropic, _setClientForTests } from "../src/lib/ai/providers/anthropic";
import {
  _resetForTests,
  _resetCostForTests,
  costGuardrailRemaining,
} from "../src/lib/ratelimit";
import { env } from "../src/lib/env";

function makeReq(body: unknown): Request {
  return new Request("http://localhost/api/translate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  session.user = { id: "user-customer", email: "demo@kinjo.demo" };
  dbState.message = {
    id: "msg-1",
    body: "台所の蛇口が水漏れしています。見てもらえますか？",
    sourceLanguage: "ja",
    conversationId: "conv-1",
    conversation: {
      id: "conv-1",
      customerId: "user-customer",
      providerId: "prov-1",
      requestId: null,
      provider: { userId: "user-provider" },
    },
  };
  dbState.cache = null;
  dbState.upserts = [];
  dbState.audits = [];
  dbState.roles = [];
  _resetForTests();
  _resetCostForTests();
  _resetMockProbe();
});

// ─── Mock provider unit ─────────────────────────────────────────────────────

describe("callMock (mock provider unit)", () => {
  it("returns a translation without any API key", async () => {
    // Setup intentionally clears ANTHROPIC_API_KEY for this assertion to be
    // meaningful — mock must not consult the env var at all.
    const r = await callMock({ body: "any body", target: "en", mode: "NATURAL" });
    expect(r.provider).toBe("mock");
    expect(typeof r.translation).toBe("string");
    expect(r.translation.length).toBeGreaterThan(0);
    expect(r.estimatedCostCents).toBe(0);
    expect(r.confidence).toBe(1.0);
  });

  it("returns the realistic translation for a seeded demo body", async () => {
    const r = await callMock({
      body: "台所の蛇口が水漏れしています。見てもらえますか？",
      target: "en",
      mode: "NATURAL",
    });
    expect(r.translation).toContain("kitchen");
    expect(r.translation).not.toContain("[MOCK");
  });

  it("falls back to a labeled translation for unknown bodies", async () => {
    const r = await callMock({ body: "completely unique body 12345", target: "en", mode: "NATURAL" });
    expect(r.translation).toBe("[MOCK en] completely unique body 12345");
  });

  it("supports ja-simple as a target", async () => {
    const r = await callMock({ body: "unknown body", target: "ja-simple", mode: "NATURAL" });
    expect(r.translation).toBe("[MOCK ja-simple] unknown body");
  });

  it("preserves [REDACTED:*] tokens in the labeled fallback path", async () => {
    const body = "Call me at [REDACTED:PHONE] or [REDACTED:EMAIL] please";
    const r = await callMock({ body, target: "en", mode: "NATURAL" });
    expect(r.translation).toContain("[REDACTED:PHONE]");
    expect(r.translation).toContain("[REDACTED:EMAIL]");
  });
});

// ─── End-to-end with TRANSLATION_PROVIDER=mock ──────────────────────────────

describe("/api/translate with TRANSLATION_PROVIDER=mock", () => {
  it("env is configured to mock for the test suite", () => {
    expect(env.TRANSLATION_PROVIDER).toBe("mock");
  });

  it("returns 200 with a mock translation and persists provider='mock'", async () => {
    const res = await POST(makeReq({ messageId: "msg-1", target: "en" }));
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      provider: string | null;
      translation: string;
      fromCache: boolean;
      warning: string | null;
    };
    expect(json.provider).toBe("mock");
    expect(json.fromCache).toBe(false);
    expect(json.translation.toLowerCase()).toContain("kitchen");
    // Mock-mode warning surfaces clearly to the user.
    expect(json.warning).toMatch(/mock/i);

    // DB row created with provider="mock"
    expect(dbState.upserts.length).toBe(1);
    expect(dbState.upserts[0].provider).toBe("mock");

    // Audit row tags the call as mock-provider
    const success = dbState.audits.find((a) => a.action === "translate.success");
    expect(success).toBeTruthy();
    expect(success?.metadata?.provider).toBe("mock");
  });

  it("does not consume the cost guardrail for mock calls", async () => {
    const before = costGuardrailRemaining();
    await POST(makeReq({ messageId: "msg-1", target: "en" }));
    expect(costGuardrailRemaining()).toBe(before);
  });

  it("serves cache hits regardless of provider", async () => {
    dbState.cache = {
      translatedBody: "preset cached translation",
      modelUsed: "anything",
      confidence: 0.9,
      redactionApplied: false,
      provider: "mock",
      mode: "NATURAL",
    };
    const res = await POST(makeReq({ messageId: "msg-1", target: "en" }));
    const json = (await res.json()) as { fromCache: boolean; translation: string };
    expect(json.fromCache).toBe(true);
    expect(json.translation).toBe("preset cached translation");
    // No fresh upsert when serving a cache hit.
    expect(dbState.upserts.length).toBe(0);
  });
});

// ─── Anthropic adapter error categorization ─────────────────────────────────
//
// We bypass the dispatcher and call callAnthropic directly with an injected
// stub client. Switching the dispatcher mid-suite would require re-importing
// modules, which Vitest module isolation makes painful.

describe("callAnthropic error categorization", () => {
  function makeStubClient(error: { status?: number; error?: unknown; message?: string }) {
    return {
      messages: {
        create: vi.fn().mockRejectedValue(error),
      },
    } as unknown as ConstructorParameters<typeof Object>[0];
  }

  beforeEach(() => {
    _setClientForTests(null);
  });

  it("402 → provider_billing_failed", async () => {
    _setClientForTests(
      makeStubClient({
        status: 402,
        error: {
          error: {
            type: "invalid_request_error",
            message: "Your credit balance is too low to access the Anthropic API.",
          },
        },
      }) as never,
    );
    let caught: unknown;
    try {
      await callAnthropic({ body: "x", target: "en", mode: "NATURAL" });
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeTruthy();
    expect((caught as { __translationFailure: { code: string } }).__translationFailure.code).toBe(
      "provider_billing_failed",
    );
  });

  it("400 with 'credit balance' message → provider_billing_failed", async () => {
    // Real-world Anthropic billing error returns 400 with a credit-balance message.
    _setClientForTests(
      makeStubClient({
        status: 400,
        error: {
          error: {
            type: "invalid_request_error",
            message: "Your credit balance is too low to access the Anthropic API.",
          },
        },
      }) as never,
    );
    let caught: unknown;
    try {
      await callAnthropic({ body: "x", target: "en", mode: "NATURAL" });
    } catch (e) {
      caught = e;
    }
    expect((caught as { __translationFailure: { code: string } }).__translationFailure.code).toBe(
      "provider_billing_failed",
    );
  });

  it("401 → provider_auth_failed", async () => {
    _setClientForTests(
      makeStubClient({
        status: 401,
        error: { error: { type: "authentication_error", message: "invalid x-api-key" } },
      }) as never,
    );
    let caught: unknown;
    try {
      await callAnthropic({ body: "x", target: "en", mode: "NATURAL" });
    } catch (e) {
      caught = e;
    }
    expect((caught as { __translationFailure: { code: string } }).__translationFailure.code).toBe(
      "provider_auth_failed",
    );
  });

  it("404 → provider_model_unavailable", async () => {
    _setClientForTests(
      makeStubClient({
        status: 404,
        error: { error: { type: "not_found_error", message: "model: claude-bogus-1" } },
      }) as never,
    );
    let caught: unknown;
    try {
      await callAnthropic({ body: "x", target: "en", mode: "NATURAL" });
    } catch (e) {
      caught = e;
    }
    expect((caught as { __translationFailure: { code: string } }).__translationFailure.code).toBe(
      "provider_model_unavailable",
    );
  });
});

// ─── Phase 2B: mode reaches the provider ────────────────────────────────────

describe("translation mode threading", () => {
  it("dispatcher forwards POLITE mode through /api/translate to the mock provider", async () => {
    const res = await POST(makeReq({ messageId: "msg-1", target: "en", mode: "POLITE" }));
    expect(res.status).toBe(200);
    expect(_lastMockInput()?.mode).toBe("POLITE");
    // The mock labels non-NATURAL fallback output with the mode tag; the
    // seeded body has an English translation so we use a non-seeded message
    // for this assertion via the labeled fallback path.
  });

  it("non-NATURAL mock output for an unseeded body carries a mode tag", async () => {
    const r = await callMock({ body: "non-seeded body", target: "en", mode: "POLITE" });
    expect(r.translation).toBe("[MOCK en:POLITE] non-seeded body");
  });

  it("NATURAL mock output keeps the original label shape (backward compat)", async () => {
    const r = await callMock({ body: "non-seeded body", target: "en", mode: "NATURAL" });
    expect(r.translation).toBe("[MOCK en] non-seeded body");
  });
});
