// Provider profile CTA state — unit tests for resolveProviderCtaState.
//
// The three states this function encodes map to the three CTA variants the
// profile page renders:
//   open_conversation  → deep-link button into existing chat
//   start_conversation → active button that calls POST /api/conversations
//   sign_in            → prompt anonymous visitors to sign in
//
// These tests don't need a DB, auth, or Prisma — the resolver is pure.

import { describe, it, expect } from "vitest";
import { resolveProviderCtaState } from "../src/lib/providers/cta";

const PROVIDER_ID = "prov-test";

describe("resolveProviderCtaState", () => {
  describe("anonymous visitor (userId = null)", () => {
    it("returns sign_in when userId and conversationId are both null", () => {
      const state = resolveProviderCtaState(null, null, PROVIDER_ID);
      expect(state.kind).toBe("sign_in");
    });

    it("returns sign_in even when a conversationId is somehow present without a userId", () => {
      // Anonymous always gets sign_in — userId is checked before conversationId.
      const state = resolveProviderCtaState(null, "conv-1", PROVIDER_ID);
      expect(state.kind).toBe("sign_in");
    });
  });

  describe("authenticated user with existing active conversation", () => {
    it("returns open_conversation with the correct conversationId", () => {
      const state = resolveProviderCtaState("user-1", "conv-abc", PROVIDER_ID);
      expect(state.kind).toBe("open_conversation");
      if (state.kind === "open_conversation") {
        expect(state.conversationId).toBe("conv-abc");
      }
    });

    it("conversationId takes precedence when both userId and conversationId are present", () => {
      const state = resolveProviderCtaState("user-1", "conv-1", PROVIDER_ID);
      expect(state.kind).toBe("open_conversation");
    });
  });

  describe("authenticated user with no existing active conversation", () => {
    it("returns start_conversation when userId is set but no active conversation exists", () => {
      const state = resolveProviderCtaState("user-1", null, PROVIDER_ID);
      expect(state.kind).toBe("start_conversation");
    });

    it("start_conversation carries the correct providerId", () => {
      const state = resolveProviderCtaState("user-1", null, PROVIDER_ID);
      if (state.kind === "start_conversation") {
        expect(state.providerId).toBe(PROVIDER_ID);
      }
    });

    it("start_conversation has no conversationId property", () => {
      const state = resolveProviderCtaState("user-1", null, PROVIDER_ID);
      expect("conversationId" in state).toBe(false);
    });
  });
});
