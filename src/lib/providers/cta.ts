// Provider profile CTA state resolver.
//
// Pure function — no side effects, no DB, no auth. Input: session + DB lookup
// results. Output: one of three discriminated states the profile page renders.
//
// Three honest states:
//   open_conversation — signed-in user already has a conversation with this
//     provider; CTA deep-links directly into it.
//   disabled_next_phase — signed-in user, no existing conversation; request
//     creation is deferred to a later phase, so the CTA is disabled with an
//     honest label. We do not silently create fake conversations.
//   sign_in — anonymous visitor; CTA prompts sign-in.

export type CtaState =
  | { kind: "open_conversation"; conversationId: string }
  | { kind: "disabled_next_phase" }
  | { kind: "sign_in" };

export function resolveProviderCtaState(
  userId: string | null,
  existingConversationId: string | null,
): CtaState {
  if (!userId) {
    return { kind: "sign_in" };
  }
  if (existingConversationId) {
    return { kind: "open_conversation", conversationId: existingConversationId };
  }
  return { kind: "disabled_next_phase" };
}
