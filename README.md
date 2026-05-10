# Kinjo Connect — V4 (Phase 0)

近所コネクト — a Japanese neighborhood-services marketplace built around a multilingual trust layer. V4 replaces the V3 prototype's frontend-only AI calls with a real auth shell, a typed Prisma schema, and a hardened server-side translation route.

This is **Phase 0**. The goal is the boring spine: an authenticated user can load seeded providers, open a seeded conversation, send a message, request translation through `/api/translate`, get a cached translation on repeat requests, and have every step audited. Everything else is on the deferred list below.

## Stack

- **Next.js 16** (App Router, TypeScript)
- **PostgreSQL** + **Prisma**
- **Better Auth** with magic-link plugin
- **Pluggable translation provider** (mock / anthropic), server-side only
- **Vitest** for tests

## Translation provider

`/api/translate` dispatches to a provider adapter based on `TRANSLATION_PROVIDER`:

| Provider | Cost | API key | Use case |
|---|---|---|---|
| `mock` (default) | Zero | None | Local dev, demos, CI. Returns hand-written realistic translations for the seeded demo messages and a clearly-labelled `[MOCK <target>] <body>` placeholder for everything else. |
| `anthropic` | Per-token | `ANTHROPIC_API_KEY` | Production. Requires Anthropic **Console API credits** — note that a Claude.ai chat subscription is *separate* and does not cover API calls. |
| `libretranslate` | — | — | Not yet implemented. |

**Switching providers is one env var, no code change.** Set `TRANSLATION_PROVIDER=anthropic` (after credits are loaded) and restart. The route, auth, conversation membership check, redaction, cache, rate limit, audit log, and structured response shape are identical across providers — only the underlying call differs.

The mock provider is exempt from the org-wide cost guardrail (since no real cost is incurred), but per-user rate limits still apply for parity with production.

## What's real vs. mocked vs. deferred

**Real (Phase 0):**
- Postgres schema and migrations (all V4 tables present)
- Better Auth session + magic-link sign-in
- `/api/translate` with full security pipeline
- `/api/messages` POST + `/api/conversations/[id]/messages` GET
- Translation cache as a first-class feature (`message_translations` unique on `(message_id, target)`)
- Per-user daily rate limit + org-wide cost guardrail
- PII redaction (regex-based, staged disclosure)
- Audit logs (`audit_logs` table)

**Seeded (clearly marked `source: SEED`):**
- 7 V3 providers (Arun, Maria, Kenji, Thanh, Yuki, Raj, Sakura)
- Categories, skills, languages, service areas, vouches (`source: LEGACY_SEED`)
- One demo customer + one demo conversation with V3's water-leak messages

**Deferred (schema-ready, not yet implemented):**
- Stripe Connect logic (fields kept; no payment flows)
- Phone OTP (schema kept; magic-link only for now)
- Provider profile page, request creation flow, video uploads
- Admin dashboard UI (data accessible; no admin pages yet)
- Realtime chat (polling later; persistence first)
- Multi-provider translation fallback (Anthropic only)
- Geospatial ranking (lat/lng nullable)
- Search relevance / Meilisearch / Algolia
- File/photo attachments on messages
- DB-backed quick replies (still hardcoded, marked TODO)
- Production email provider for magic links (dev `console.log` only)

## Local setup

Requires Node 20+ and Docker (for Postgres).

```bash
# from the project root
cp .env.example .env
# edit .env: set AUTH_SECRET (openssl rand -base64 32). ANTHROPIC_API_KEY is
# optional unless you switch TRANSLATION_PROVIDER=anthropic.

docker compose up -d            # boots Postgres on :5432
pnpm install                    # or npm install / yarn install

pnpm prisma migrate dev         # creates tables
pnpm prisma db seed             # inserts demo data + prints the demo conversation id

pnpm dev                        # http://localhost:3000
```

To sign in:

1. Open `http://localhost:3000` → you'll be redirected to `/sign-in`.
2. Use `demo@kinjo.demo` (the seeded customer) or any other email.
3. The magic link is **printed to the dev server's console** (Phase 0 doesn't ship a real email provider). Click it.
4. You'll land on the home page with the seeded conversation. Click in, then press the 🌐 翻訳 button on any message.

By default `TRANSLATION_PROVIDER=mock` so the translate button works immediately with zero API cost. The UI shows a "Mock provider — this is a development translation, not a real one" warning so demos don't pretend to be real translations.

### Switching to Anthropic

When you have Console API credits:

```bash
# in .env
TRANSLATION_PROVIDER=anthropic
ANTHROPIC_API_KEY=sk-ant-...
ANTHROPIC_MODEL=claude-haiku-4-5-20251001  # or whichever you prefer
```

Restart `pnpm dev`. Provider failures are categorized in the server console with safe diagnostics — see "How `/api/translate` is protected" below.

To run tests:

```bash
pnpm test
```

The test suite mocks Prisma + the Anthropic provider, so it runs without a database or API key. Phase 1 adds an integration suite that does require Postgres.

## How `/api/translate` is protected

Plain English, in order:

1. **Authentication.** The route reads the Better Auth session cookie. No session → 401.
2. **Authorization.** It loads the requested message and its conversation, then verifies the signed-in user is either the conversation's customer or the provider's user. UI hiding is decoration; this server-side check is the real gate. A non-member → 403, audit row written.
3. **Same-language short-circuit.** If the requested target equals the message's source language, the original body is returned immediately with confidence 1 and no provider call.
4. **Cache lookup.** `message_translations` has a unique constraint on `(message_id, target)`. A row hit returns the stored translation with `fromCache: true` — no AI call, no rate-limit consumed, no cost.
5. **Rate limit.** Per-user, per-day, sliding window. Free tier 50/day, providers 200/day, admin unlimited. Limits derived from `user_roles`. Limit hit → 429 with `resetAt`. Phase 0 stores the counter in process memory; one swap-point file (`lib/ratelimit.ts`) makes the Redis migration a drop-in.
6. **Cost guardrail.** Org-wide daily USD cap. Once exhausted, the route stops calling the provider entirely and returns 503 `cost_capped` on cache misses. Cache hits still served. This is what stops a malicious or buggy client from burning money.
7. **PII redaction.** Emails, JP postal codes, credit-card-shaped digit runs, phone numbers, and obvious chōme-banchi address forms (numeric `3-2-1` and kanji `三丁目2番1号`) are replaced with `[REDACTED:*]` tokens before the body is sent to Claude. Address tokens are kept in place when the conversation has at least one booking in `ACCEPTED+` status — staged disclosure, not a fake privacy layer. The system prompt instructs the model to preserve `[REDACTED:*]` tokens verbatim.
8. **Provider call.** Dispatched to the adapter named by `TRANSLATION_PROVIDER`:
   - **`mock`** — zero-cost, deterministic, no SDK call. Realistic translations for seeded bodies, labelled placeholder `[MOCK <target>] <body>` otherwise. Always preserves `[REDACTED:*]` tokens.
   - **`anthropic`** — Anthropic SDK, server-side. The model is instructed to return strict JSON `{translation, sourceLanguage, confidence}` and to preserve tone, honorifics, and personal/place names. Errors are categorized into `provider_auth_failed`, `provider_billing_failed`, `provider_model_unavailable`, `provider_request_invalid`, `translation_parse_failed`, or `provider_failed` and logged with safe diagnostics (key length never the key, no raw body in production).
   - **`libretranslate`** — placeholder. Returns a clear "not yet implemented" error.

   Prompt caching is currently **off** for Phase 0 — re-enabled after pinning a known-good Anthropic SDK version that supports `cache_control` on system content blocks.
9. **Persistence.** The translation is upserted into `message_translations` (race-safe). Subsequent requests for the same `(message_id, target)` hit step 4.
10. **Audit.** A row is written to `audit_logs` with action `translate.success` (or one of the failure actions). Metadata stores the message id, target, model, token counts, estimated cost cents, redaction counts, and tier — never the raw body.
11. **Response.** Structured `TranslateResponse` JSON. The frontend depends on the type (`src/types/translate.ts`), not on string shapes or status codes alone.

The client bundle (`TranslateButton.tsx`) does not import the Anthropic SDK and never sees the API key. The only client-side work is: `POST /api/translate` with `{ messageId, target }`, then render the structured response.

## File layout

```
prisma/
  schema.prisma            ← all V4 tables
  seed.ts                  ← inserts seed-data
  seed-data.ts             ← V3 providers/categories/vouches as data

src/
  app/
    layout.tsx
    page.tsx               ← home (conversations list)
    sign-in/page.tsx       ← magic-link form
    conversations/[id]/page.tsx  ← chat (server) + ChatView (client)
    api/
      auth/[...all]/route.ts     ← Better Auth catch-all
      translate/route.ts         ← the hardened endpoint
      messages/route.ts          ← POST send
      conversations/[id]/messages/route.ts  ← GET load
  components/
    ChatView.tsx           ← message list + send box (client)
    TranslateButton.tsx    ← per-message translate dropdown (client)
  lib/
    env.ts                 ← validated env vars
    db.ts                  ← Prisma singleton
    auth.ts                ← Better Auth config
    auth-helpers.ts        ← requireUser, requireConversationMember, requireMessageAccess
    audit.ts               ← typed audit-log writer
    ratelimit.ts           ← in-memory rate limit + cost guardrail
    data.ts                ← LANG_OPTIONS, quick replies (TODO: DB-backed)
    ai/
      redact.ts            ← PII redaction with staged disclosure
      prompts.ts           ← translation system prompt + ja-simple guidance
      translate.ts         ← provider dispatcher (reads TRANSLATION_PROVIDER)
      providers/
        types.ts           ← shared TranslationProviderResult / failure shape
        mock.ts            ← zero-cost dev provider
        anthropic.ts       ← Anthropic SDK adapter with error categorization
  types/
    translate.ts           ← TranslateResponse, TranslateErrorResponse

tests/
  setup.ts
  redact.test.ts             ← PII redaction patterns
  ratelimit.test.ts          ← rate-limit + cost-cap behavior
  translate.route.test.ts    ← auth, cache, rate-limit, cost-cap (anthropic-pinned)
  translate.providers.test.ts ← mock provider unit + route+mock e2e
                                + Anthropic error categorization
```

## Honest scope notes

- **Japanese addresses are messy.** The redaction regexes catch postal codes, numeric chōme-banchi, kanji chōme-banchi, and obvious phone shapes. They will miss historical address forms and building names. Treat the redaction layer as defense-in-depth, not a guarantee. The booking-state gate is the load-bearing privacy primitive.
- **Confidence scores come from the model self-rating.** They are guidance, not truth. The UI surfaces a warning under 0.7 — that's the floor, not a promise.
- **The in-memory rate limiter does not survive multi-process deploys.** It is fine for Phase 0 single-process dev. Replace `lib/ratelimit.ts` with a Redis-backed version before going to production.
- **Magic-link emails are printed to the console.** Wire Resend/Postmark/SES before anyone outside dev signs in.
- **Quick replies are hardcoded.** Phase 1 moves them to a DB table keyed by category.

## Phase 1 (next)

- Replace V3 mock provider list/profile/search with real DB queries.
- Provider profile page with full V3 trust UI (TrustMeter, VouchList, video intro field, languages).
- Request creation flow (`RequestScreen` from V3) wired to the `requests` table.
- Production email provider for magic links.
- Phone OTP as an opt-in trust upgrade for verified providers.
- DB-backed quick replies, category-scoped.

The full V4 plan after that runs through bookings, reviews, vouches-from-bookings, admin tools, reports/blocks, and Stripe Connect — see `docs/v4-plan.md` (TBD).
