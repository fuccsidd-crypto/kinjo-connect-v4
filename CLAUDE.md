# Kinjo Connect v4 Agent Instructions

## Project Identity

Kinjo Connect v4 is a multilingual neighborhood trust layer.
It is not just a generic chat app.

The purpose is to help customers and local service providers communicate across languages with safety, trust, and clarity.

## Current Stack

- Next.js App Router
- PostgreSQL
- Prisma
- Better Auth
- Rate limiting and translation-cost guardrails are currently **in-memory**
  (`src/lib/ratelimit.ts`). Upstash Redis is the intended production backend
  but is **not yet wired** — the in-memory limiter is a single-process
  swap-point, not a multi-process solution.
- Anthropic SDK server-side only
- Stripe Connect planned later, not now

## Core Rules

- Never expose API keys to client code.
- Never call paid translation providers in tests unless explicitly requested.
- Redaction must happen before translation.
- Translation must fail gracefully.
- The app must remain usable when translation credits are unavailable.
- Do not remove existing safety/redaction logic.
- Do not rewrite large areas without explaining why.
- Prefer small, reviewable patches.
- Add or update tests when behavior changes.
- Update `.env.example` when adding env vars.
- Do not commit secrets.
- Do not modify database schema unless necessary.

## Trust & Safety Invariants (post-3A / pre-3B stabilization)

The pre-3B stabilization pass hardened trust scoring and the public provider
surfaces. Preserve these invariants:

- **Trust score is version 2.** The formula uses only provenance-backed
  signals: verification (0 or 30) + vouches (0..30) + average rating (0..15),
  clamped to `[0, 100]`; the v2 ceiling is 75. `TRUST_SCORE_VERSION = 2`.
- **`completedJobsCount` is no longer a trust or ranking signal.** It has no
  completed-`Booking` provenance, so it is excluded from the score, the public
  API output, the trust-sort ranking hint (which now uses vouch count), and the
  Trust Passport. The column still exists in the schema but must not be
  presented publicly as earned evidence until real booking provenance exists.
- **Raw `Provider.verificationStatus` is never exposed publicly.** It is read
  internally only (to compute the score and the listing status). Public output
  carries the narrow `profileListing.status` instead.
- **`profileListing.status` is the only public listing state**:
  `approved` (VERIFIED) / `pending` (PENDING) / `not_approved`
  (UNVERIFIED, REJECTED, SUSPENDED collapsed so moderation state cannot be
  inferred). It means "approved for public display" — NOT identity
  verification, background check, or manual trust review.
- **`PUBLIC_PROVIDER_WHERE` = VERIFIED provider + ACTIVE backing user.** It is
  the single source of truth for "may this provider be shown/contacted?" and
  must be composed into every public read/contact path (list, profile, hero
  count, conversation-start lookup). Do not inline `verificationStatus:
  "VERIFIED"` anywhere else.
- **Conversation creation has a block guard.** If either party has blocked the
  other, or a prior conversation is `BLOCKED`, creation returns a generic 403
  and writes a `conversation.blocked` audit row. The 403 must not reveal who
  blocked whom or that a block (vs. some other condition) is the cause.

## Translation Architecture

Translation must use a provider abstraction.

Expected providers:

- `anthropic`: real paid translation provider
- `mock`: local/dev fallback provider that never calls external APIs

Provider selection should come from:

`TRANSLATION_PROVIDER=anthropic|mock`

Mock mode should clearly mark output as mock/dev output.

## Review Priorities

When reviewing or modifying code, focus on:

- Secret leakage
- Paid API calls happening accidentally
- Redaction order
- Graceful degradation when translation fails
- Clear and safe error messages
- Test coverage for behavior changes
- Unnecessary dependencies
- Overengineering
- Server/client boundary mistakes
- Environment variable safety
- Production behavior differing from development behavior
- Accidental exposure of internal diagnostics

## Commands

Use these when relevant:

```bash
pnpm lint
pnpm test
pnpm typecheck
pnpm dev
npx prisma generate
npx prisma migrate dev