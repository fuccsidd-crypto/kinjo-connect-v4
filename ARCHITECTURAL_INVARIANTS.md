# Architectural Invariants

These rules may not be silently reinterpreted by any development agent.

Any proposed change to an invariant requires explicit owner approval.

## Scope of This File

This file states enduring rules, not current implementation values.

Implementation facts — the trust score version, its weights, its current
maximum attainable value, window sizes, thresholds — are recorded in
PROJECT_STATE.md and, where they were decided deliberately, in DECISIONS.md.
Those values may change by explicit decision without amending this file.

Named code identifiers appear here only where the invariant is that a single
canonical mechanism must be used rather than duplicated. The identifier is
part of the rule; its internal definition is not.

## Translation

1. API/provider credentials never reach browser code.

2. User-generated message translation occurs server-side.

3. PII redaction occurs before external translation-provider calls.

4. Translation failures must not make the rest of Kinjo unusable.

5. Development must remain possible without paid translation credits.

6. Mock translation must remain clearly identifiable as mock output.

## Privacy

7. Public provider APIs must not expose private account information.

8. Public provider APIs must not expose internal moderation state. Raw
   `Provider.verificationStatus` is read internally only and is never part of a
   public payload.

9. Private addresses and exact coordinates must not become public marketplace data.

10. Audit logs must not store raw private message bodies.

11. Public listing state must be presented through a single narrow public field
    that collapses non-approved internal states, so that moderation outcomes
    cannot be inferred by comparing public responses.

## Trust

12. Every important trust claim must have identifiable provenance.

13. Seeded/demo values must not masquerade as proven platform activity.

14. Self-declared information must not receive the same visual meaning as
    platform-verified evidence.

15. Trust scores are heuristic guidance, not certification.

16. Trust scores may only consume provenance-backed signals. A signal without
    verifiable platform provenance must not enter the score, the public payload,
    or any ranking hint.

17. Internal verification/moderation status must not be presented publicly as
    identity verification, background checking, or Kinjo review unless such
    processes actually exist.

18. Any change to the trust score's inputs or meaning requires a recorded
    decision and a version bump, so that a score's meaning is always
    reconstructable.

## Marketplace

19. Provider browsing remains public unless a later product decision explicitly
    changes this.

20. Messaging remains authenticated.

21. Users may function as customers and providers.

22. **`PUBLIC_PROVIDER_WHERE` is the canonical public-provider gate.** It is the
    single source of truth for whether a provider may be shown or contacted, and
    it must be composed into every public read and contact path — listing,
    profile, aggregate counts, and conversation-start lookup included.
    Route-specific eligibility checks must not be inlined anywhere else.

23. Conversation creation must refuse to connect parties where a block exists in
    either direction, or where a prior conversation is blocked. The refusal must
    be generic: it must not reveal who blocked whom, or that a block rather than
    some other condition is the cause. The refusal must be audited.

## Development

24. Existing behavior must not be intentionally broken merely to simplify a new
    feature.

25. Tests must be updated when behavior changes.

26. Paid external services must not be introduced into required local
    development without explicit approval.

27. New infrastructure must solve an existing need rather than hypothetical scale.

28. No agent may silently broaden the current task scope.

29. Database schema changes require an explicit reason and migration review.
