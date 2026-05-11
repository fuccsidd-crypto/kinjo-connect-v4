// Provider profile CTA state — unit tests for resolveProviderCtaState.
//
// The three states this function encodes map to the three CTA variants the
// profile page renders:
//   open_conversation  → deep-link button into existing chat
//   disabled_next_phase → disabled "coming next phase" button (honest UX)
//   sign_in            → prompt anonymous visitors to sign in
//
// These tests don't need a DB, auth, or Prisma — the resolver is pure.

import { describe, it, expect } from "vitest";
import { resolveProviderCtaState } from "../src/lib/providers/cta";

describe("resolveProviderCtaState", () => {
  describe("anonymous visitor (userId = null)", () => {
    it("returns sign_in when userId and conversationId are both null", () => {
      const state = resolveProviderCtaState(null, null);
      expect(state.kind).toBe("sign_in");
    });

    it("returns sign_in even when a conversationId is somehow present without a userId", () => {
      // Anonymous always gets sign_in — userId is checked before conversationId.
      const state = resolveProviderCtaState(null, "conv-1");
      expect(state.kind).toBe("sign_in");
    });
  });

  describe("authenticated user with existing conversation", () => {
    it("returns open_conversation with the correct conversationId", () => {
      const state = resolveProviderCtaState("user-1", "conv-abc");
      expect(state.kind).toBe("open_conversation");
      if (state.kind === "open_conversation") {
        expect(state.conversationId).toBe("conv-abc");
      }
    });

    it("conversationId takes precedence when both userId and conversationId are present", () => {
      const state = resolveProviderCtaState("user-1", "conv-1");
      expect(state.kind).toBe("open_conversation");
    });
  });

  describe("authenticated user with no existing conversation", () => {
    it("returns disabled_next_phase when userId is set but no conversation exists yet", () => {
      const state = resolveProviderCtaState("user-1", null);
      expect(state.kind).toBe("disabled_next_phase");
    });

    it("disabled_next_phase has no conversationId property", () => {
      const state = resolveProviderCtaState("user-1", null);
      expect("conversationId" in state).toBe(false);
    });
  });
});
