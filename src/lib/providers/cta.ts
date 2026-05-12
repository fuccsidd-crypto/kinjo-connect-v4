// Provider profile CTA state resolver.
//
// Pure function — no side effects, no DB, no auth. Input: session + DB lookup
// results. Output: one of three discriminated states the profile page renders.
//
// Three states:
//   open_conversation  — signed-in user already has an ACTIVE conversation
//     with this provider; CTA deep-links directly into it.
//   start_conversation — signed-in user, no existing ACTIVE conversation;
//     CTA calls POST /api/conversations (find-or-create), then redirects.
//   sign_in            — anonymous visitor; CTA prompts sign-in.

export type CtaState =
  | { kind: "open_conversation"; conversationId: string }
  | { kind: "start_conversation"; providerId: string }
  | { kind: "sign_in" };

export function resolveProviderCtaState(
  userId: string | null,
  existingConversationId: string | null,
  providerId: string,
): CtaState {
  if (!userId) {
    return { kind: "sign_in" };
  }
  if (existingConversationId) {
    return { kind: "open_conversation", conversationId: existingConversationId };
  }
  return { kind: "start_conversation", providerId };
}
