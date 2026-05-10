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
- Upstash Redis for rate limiting and translation-cost guardrails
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
