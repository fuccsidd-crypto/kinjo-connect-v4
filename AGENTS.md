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
  but is **not yet wired**; the in-memory limiter is single-process only.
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

The pre-3B stabilization pass is complete. When reviewing, enforce these:

- Trust score is **version 2**: verification + vouches + average rating only,
  clamped `[0, 100]` (v2 ceiling 75). `TRUST_SCORE_VERSION = 2`.
- **`completedJobsCount` is not a trust or public ranking signal.** It has no
  completed-`Booking` provenance and is excluded from the score, public output,
  the trust-sort ranking hint (now vouch count), and the Trust Passport. The
  schema column remains but must not surface publicly as earned evidence.
- **Raw `verificationStatus` is never exposed publicly.** Public output carries
  the narrow `profileListing.status` (`approved` / `pending` / `not_approved`,
  the latter collapsing UNVERIFIED/REJECTED/SUSPENDED so moderation state cannot
  be inferred). It denotes listing approval only — not identity/background/trust
  review.
- **`PUBLIC_PROVIDER_WHERE` = VERIFIED provider + ACTIVE backing user** is the
  single gate for public visibility/contact and must be applied to every public
  read/contact path (list, profile, hero count, conversation-start lookup).
- **Conversation creation has a block guard**: a block in either direction or a
  prior `BLOCKED` conversation yields a generic 403 (never revealing who blocked
  whom) plus a `conversation.blocked` audit row.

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
