# Kinjo Connect — V4 (post-3A / pre-3B stabilization complete)

近所コネクト — a Japanese neighborhood-services marketplace built around a multilingual trust layer. V4 replaces the V3 prototype's frontend-only AI calls with a real auth shell, a typed Prisma schema, and a hardened server-side translation route.

**Phase 0** built the boring spine: auth, seeded providers, seeded conversation, hardened `/api/translate` with cache/ratelimit/cost-cap/redaction, and a pluggable translation provider (`mock` default, `anthropic` when credits are loaded).

**Phase 1A** restores the V3 marketplace identity on top of the Phase 0 spine: DB-backed provider browsing, filtering, search, sort, profile pages, and a versioned trust score. The conversations list moved from `/` to `/messages`; the homepage is now the public marketplace. Translation, auth, and chat behavior from Phase 0 are unchanged.

**Phase 1B** polished the marketplace layout (responsive 1-column → 2-column grid), loading skeletons, empty/error states, and provider profile CTA behavior.

**Phase 2A** added durable conversation creation from the provider profile. Signed-in users can now start a conversation directly from a provider profile page; the app finds or creates an ACTIVE conversation via `POST /api/conversations`. Archived/blocked conversations do not count as reuse. Self-conversations are blocked. The translation/auth/redaction/ratelimit/cost-cap spine from Phase 0 is untouched.

**Phase 2B** turns translated messages into auditable, register-aware artifacts. `MessageTranslation` now carries a `mode` (`NATURAL` / `POLITE` / `EASY_JA`) and the cache key is `(messageId, target, mode)` so a polite translation and a casual one for the same source can both exist as distinct receipts. `/api/translate` accepts an optional `mode` (default `NATURAL`); `EASY_JA` is restricted to Japanese targets. The redaction / rate-limit / cost-cap spine is preserved exactly. The translate dropdown in the chat UI now exposes a three-mode pill row.

**Phase 3A** added the Trust Passport v0 — a layered, provenance-declaring trust surface on provider profiles — plus translation-popover polish.

**Pre-3B stabilization (current, complete).** A trust/safety hardening pass that landed before Phase 3B begins. It tightens what trust means publicly and who is publicly visible:

- **Trust score v1 → v2.** `completedJobsCount` is removed as a scoring input — it is unproven demo data with no completed-`Booking` provenance. The v2 formula uses only verification + vouches + average rating; the ceiling is now 75. `TRUST_SCORE_VERSION = 2`.
- **`completedJobsCount` is no longer a trust or public ranking signal.** It is excluded from the public API output, the trust-sort ranking hint (now vouch-count desc), and the Trust Passport. The schema column still exists but is not surfaced publicly as earned evidence.
- **Raw `Provider.verificationStatus` is not exposed publicly.** It is read internally only; public output carries the narrow `profileListing.status` — `approved` (VERIFIED) / `pending` (PENDING) / `not_approved` (UNVERIFIED, REJECTED, SUSPENDED collapsed so moderation state cannot be inferred). It means "approved for public display", not identity/background/trust review.
- **`PUBLIC_PROVIDER_WHERE` = VERIFIED provider + ACTIVE backing user.** This single predicate now gates every public read/contact path — list, profile, homepage hero count, and the conversation-start provider lookup (`findFirst`, so non-public providers resolve to a safe 404).
- **Block guard on conversation creation.** If either party has blocked the other, or a prior conversation is `BLOCKED`, `POST /api/conversations` returns a generic 403 and writes a `conversation.blocked` audit row. The response never reveals who blocked whom.

No schema or migration changes. Tests updated accordingly — the suite is green at **200 tests / 15 files** (`pnpm test`), `pnpm typecheck` clean. Rate limiting and the cost guardrail remain **in-memory** (`src/lib/ratelimit.ts`); Upstash Redis stays future work.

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

**Real (Phase 0 + 1A + 2A):**
- Postgres schema and migrations (all V4 tables present)
- Better Auth session + magic-link sign-in
- `/api/translate` with full security pipeline
- `/api/messages` POST + `/api/conversations/[id]/messages` GET
- Translation cache as a first-class feature — `message_translations` unique on `(message_id, target, mode)` (Phase 2B)
- Per-user daily rate limit + org-wide cost guardrail
- PII redaction (regex-based, staged disclosure)
- Audit logs (`audit_logs` table)
- **Marketplace (Phase 1A):** DB-backed provider list/profile, category/language/area filters, text search, sortable (trust/rate/response-time/newest), versioned trust score, public `/api/providers` + `/api/providers/[id]`. Public read; messaging stays auth-gated.
- **Conversation creation (Phase 2A):** `POST /api/conversations` — authenticated find-or-create. Only ACTIVE conversations are reused; ARCHIVED/BLOCKED do not count. Self-conversations (provider trying to contact their own profile) are blocked (403). `requestId` is null for profile-initiated conversations; the Request creation flow is deferred to Phase 2B.

**Seeded (clearly marked `source: SEED`):**
- 7 V3 providers (Arun, Maria, Kenji, Thanh, Yuki, Raj, Sakura)
- Categories, skills, languages, service areas, vouches (`source: LEGACY_SEED`)
- One demo customer + one demo conversation with V3's water-leak messages

**Deferred (schema-ready, not yet implemented):**
- Stripe Connect logic (fields kept; no payment flows)
- Phone OTP (schema kept; magic-link only for now)
- Formal request creation flow (Request model exists; UI deferred to Phase 2B)
- Video uploads
- Admin dashboard UI (data accessible; no admin pages yet)
- Realtime chat (polling later; persistence first)
- Multi-provider translation fallback (Anthropic only)
- Geospatial ranking (lat/lng nullable)
- Search relevance / Meilisearch / Algolia
- File/photo attachments on messages
- DB-backed quick replies (still hardcoded, marked TODO)
- Production email provider for magic links (dev `console.log` only)
- DB unique constraint for (customerId, providerId, ACTIVE) — Phase 2A uses Serializable transaction as best-effort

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

To browse and sign in:

1. Open `http://localhost:3000` — the homepage is the public marketplace. Anonymous visitors see the provider list, can filter by category/language/area, search, sort, and open any provider profile.
2. To message a provider you need to sign in. Click サインイン (or use any auth-gated link).
3. Use `demo@kinjo.demo` (the seeded customer) or any other email.
4. The magic link is **printed to the dev server's console** (no real email provider in dev). Click it.
5. After sign-in you land on the marketplace with a メッセージ button in the header. Open it to see the seeded conversation, then press 🌐 翻訳 on any message to exercise the mock translation pipeline.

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
pnpm test           # vitest, mocked Prisma + Anthropic — no DB / API key required
pnpm typecheck      # tsc --noEmit
pnpm lint           # alias for tsc --noEmit (see note below)
```

The test suite mocks Prisma + the Anthropic provider, so it runs without a database or API key. Phase 1 adds an integration suite that does require Postgres.

> **Note on `pnpm lint`.** Next 16 removed the built-in `next lint` command. Phase 1A does not introduce a separate ESLint setup, so `pnpm lint` is aliased to `tsc --noEmit` — same check as `pnpm typecheck`. A real ESLint configuration is deferred to a later phase.

## How `/api/translate` is protected

Plain English, in order:

1. **Authentication.** The route reads the Better Auth session cookie. No session → 401.
2. **Authorization.** It loads the requested message and its conversation, then verifies the signed-in user is either the conversation's customer or the provider's user. UI hiding is decoration; this server-side check is the real gate. A non-member → 403, audit row written.
3. **Same-language short-circuit.** If the requested target equals the message's source language, the original body is returned immediately with confidence 1 and no provider call.
4. **Cache lookup.** `message_translations` has a unique constraint on `(message_id, target, mode)` (Phase 2B). A row hit returns the stored translation with `fromCache: true` — no AI call, no rate-limit consumed, no cost. `NATURAL`, `POLITE`, and `EASY_JA` are cached as separate artifacts because they are not interchangeable.
5. **Rate limit.** Per-user, per-day, sliding window. Free tier 50/day, providers 200/day, admin unlimited. Limits derived from `user_roles`. Limit hit → 429 with `resetAt`. Phase 0 stores the counter in process memory; one swap-point file (`lib/ratelimit.ts`) makes the Redis migration a drop-in.
6. **Cost guardrail.** Org-wide daily USD cap. Once exhausted, the route stops calling the provider entirely and returns 503 `cost_capped` on cache misses. Cache hits still served. This is what stops a malicious or buggy client from burning money.
7. **PII redaction.** Emails, JP postal codes, credit-card-shaped digit runs, phone numbers, and obvious chōme-banchi address forms (numeric `3-2-1` and kanji `三丁目2番1号`) are replaced with `[REDACTED:*]` tokens before the body is sent to Claude. Address tokens are kept in place when the conversation has at least one booking in `ACCEPTED+` status — staged disclosure, not a fake privacy layer. The system prompt instructs the model to preserve `[REDACTED:*]` tokens verbatim.
8. **Provider call.** Dispatched to the adapter named by `TRANSLATION_PROVIDER`:
   - **`mock`** — zero-cost, deterministic, no SDK call. Realistic translations for seeded bodies, labelled placeholder `[MOCK <target>] <body>` otherwise. Always preserves `[REDACTED:*]` tokens.
   - **`anthropic`** — Anthropic SDK, server-side. The model is instructed to return strict JSON `{translation, sourceLanguage, confidence}` and to preserve tone, honorifics, and personal/place names. Errors are categorized into `provider_auth_failed`, `provider_billing_failed`, `provider_model_unavailable`, `provider_request_invalid`, `translation_parse_failed`, or `provider_failed` and logged with safe diagnostics (key length never the key, no raw body in production).
   - **`libretranslate`** — placeholder. Returns a clear "not yet implemented" error.

   Prompt caching is currently **off** for Phase 0 — re-enabled after pinning a known-good Anthropic SDK version that supports `cache_control` on system content blocks.
9. **Persistence.** The translation is upserted into `message_translations` (race-safe). Subsequent requests for the same `(message_id, target, mode)` hit step 4.
10. **Audit.** A row is written to `audit_logs` with action `translate.success` (or one of the failure actions). Metadata stores the message id, target, model, token counts, estimated cost cents, redaction counts, and tier — never the raw body.
11. **Response.** Structured `TranslateResponse` JSON. The frontend depends on the type (`src/types/translate.ts`), not on string shapes or status codes alone.

The client bundle (`TranslateButton.tsx`) does not import the Anthropic SDK and never sees the API key. The only client-side work is: `POST /api/translate` with `{ messageId, target }`, then render the structured response.

## File layout

```
prisma/
  schema.prisma            ← all V4 tables (unchanged in Phase 1A)
  seed.ts                  ← inserts seed-data
  seed-data.ts             ← V3 providers/categories/vouches as data

src/
  app/
    layout.tsx
    loading.tsx                  ← marketplace skeleton
    page.tsx                     ← marketplace homepage (public)
    sign-in/page.tsx             ← magic-link form
    messages/page.tsx            ← conversations list (auth-gated)
    conversations/[id]/page.tsx  ← chat (server) + ChatView (client)
    providers/[id]/page.tsx      ← provider profile (public)
    providers/[id]/not-found.tsx ← warm 404
    api/
      auth/[...all]/route.ts     ← Better Auth catch-all
      translate/route.ts         ← the hardened endpoint
      messages/route.ts          ← POST send
      conversations/route.ts     ← POST find-or-create (Phase 2A)
      conversations/[id]/messages/route.ts  ← GET load
      providers/route.ts         ← GET marketplace list (public)
      providers/[id]/route.ts    ← GET provider profile (public)
  components/
    ChatView.tsx                 ← message list + send box (client)
    TranslateButton.tsx          ← per-message translate dropdown (client)
    marketplace/                 ← Phase 1A/2A UI
      ProviderCard.tsx
      TrustMeter.tsx
      VouchList.tsx
      CategoryPills.tsx
      LanguageBadges.tsx
      SearchBar.tsx              ← server-rendered form (no JS)
      SortSelector.tsx           ← client select
      EmptyState.tsx
      ErrorState.tsx
      StartConversationButton.tsx ← Phase 2A: initiates conversation from profile
  lib/
    env.ts                       ← validated env vars
    db.ts                        ← Prisma singleton
    auth.ts                      ← Better Auth config
    auth-helpers.ts              ← requireUser, requireConversationMember, requireMessageAccess
    audit.ts                     ← typed audit-log writer
    ratelimit.ts                 ← in-memory rate limit + cost guardrail
    data.ts                      ← LANG_OPTIONS, quick replies (TODO: DB-backed)
    ai/
      redact.ts                  ← PII redaction with staged disclosure
      prompts.ts                 ← translation system prompt + ja-simple guidance
      translate.ts               ← provider dispatcher (reads TRANSLATION_PROVIDER)
      providers/
        types.ts                 ← shared TranslationProviderResult / failure shape
        mock.ts                  ← zero-cost dev provider
        anthropic.ts             ← Anthropic SDK adapter with error categorization
    providers/                   ← Phase 1A/2A canonical pipeline
      types.ts                   ← ProviderListItem, ProviderProfile, ProviderFilters, ProviderSort
      filters.ts                 ← parseProviderFilters: bounded, whitelisted, clamped
      trust.ts                   ← computeTrustScore + TRUST_SCORE_VERSION
      query.ts                   ← buildProviderListWhere / buildProviderListOrderBy
      serializers.ts             ← serializePublicProvider / serializePublicProviderProfile
      service.ts                 ← listPublicProviders / getPublicProviderProfile
      cta.ts                     ← resolveProviderCtaState (pure): sign_in / open_conversation / start_conversation
  types/
    translate.ts                 ← TranslateResponse, TranslateErrorResponse

tests/
  setup.ts
  redact.test.ts                 ← PII redaction patterns
  ratelimit.test.ts              ← rate-limit + cost-cap behavior
  translate.route.test.ts        ← auth, cache, rate-limit, cost-cap (anthropic-pinned)
  translate.providers.test.ts    ← mock provider unit + route+mock e2e + Anthropic error categorization
  providers.filters.test.ts      ← parser bounds/whitelist/clamp behavior
  providers.trust.test.ts        ← deterministic + monotonic + versioned score
  providers.query.test.ts        ← Prisma where/orderBy shape
  providers.serializers.test.ts  ← public-field projection (forbidden-field assertions)
  providers.api.list.test.ts     ← /api/providers e2e
  providers.api.profile.test.ts  ← /api/providers/[id] e2e
  providers.profile.cta.test.ts  ← resolveProviderCtaState pure-function coverage
  conversations.create.test.ts   ← POST /api/conversations auth, validation, find-or-create, audit
```

## Honest scope notes

- **Japanese addresses are messy.** The redaction regexes catch postal codes, numeric chōme-banchi, kanji chōme-banchi, and obvious phone shapes. They will miss historical address forms and building names. Treat the redaction layer as defense-in-depth, not a guarantee. The booking-state gate is the load-bearing privacy primitive.
- **Confidence scores come from the model self-rating.** They are guidance, not truth. The UI surfaces a warning under 0.7 — that's the floor, not a promise.
- **The in-memory rate limiter does not survive multi-process deploys.** It is fine for Phase 0 single-process dev. Replace `lib/ratelimit.ts` with a Redis-backed version before going to production.
- **Magic-link emails are printed to the console.** Wire Resend/Postmark/SES before anyone outside dev signs in.
- **Quick replies are hardcoded.** Phase 1 moves them to a DB table keyed by category.

## Phase 2A — conversation creation (current)

The homepage is the public marketplace. Same pipeline (`lib/providers/service.ts`) feeds both the homepage and `/api/providers`, so the two surfaces cannot drift on filter, sort, trust math, or field projection.

**Endpoints:**

| Route | Auth | Purpose |
|---|---|---|
| `GET /` (page) | public | Marketplace list with q / category / language / prefecture / city / sort / limit. |
| `GET /providers/[id]` (page) | public | Provider profile: skills, languages, areas, trust meter, vouches. CTA: sign-in / open existing / start new. |
| `GET /api/providers` | public | Same data as the homepage in JSON. Echoes parsed filters. |
| `GET /api/providers/[id]` | public | Provider profile JSON. 404 for unknown or oversized ids. |
| `POST /api/conversations` | **auth** | Find-or-create ACTIVE conversation between caller and a provider. Returns `{ conversationId, created }`. |
| `GET /messages` (page) | **auth** | Conversation list (was `/` in Phase 0). |
| `GET /conversations/[id]` (page) | **auth** | Chat (unchanged from Phase 0). |

**Trust score (v2).** Bounded `[0, 100]`, integer, deterministic. Heuristic blend of verified status (0 or 30), vouches (0..30), and average rating (0..15) — the v2 ceiling is 75. Versioned (`trust.scoreVersion: 2`) so formula changes are unambiguous. `completedJobsCount` was **removed** as a scoring input in the pre-3B stabilization pass (no completed-`Booking` provenance) and no longer influences the score or ranking. **Heuristic guidance, not identity verification or legal certification** — the UI says so too. In Phase 1A, trust sorting scans up to `TRUST_SORT_SCAN_LIMIT` (500) candidates DB-side and scores them in memory; providers outside that window may be ranked lower than they deserve. When provider volume grows this should move to a denormalized `trustScore` column sorted in SQL.

**Public-field projection.** All marketplace responses flow through `serializePublicProvider` / `serializePublicProviderProfile`. Raw Prisma rows never escape. `email`, `phone`, `userId`, `stripe*Id`, `createdAt`, internal `source`, and audit metadata are never returned. Tests assert this explicitly so future schema additions can't silently leak.

**Query-param hardening.** `parseProviderFilters` trims/collapses whitespace, caps `q` at 80 chars, caps facets at 64 chars, whitelists `sort` against a fixed set (default `trust`), and clamps `limit` to `[1, 50]` (default 24). Malformed inputs fall back safely, never throw.

**CTA behavior (Phase 2A).** The provider profile CTA has three states: anonymous visitors see "サインインして問い合わせる" → `/sign-in`; signed-in users with an existing ACTIVE conversation see "メッセージを開く" → `/conversations/[id]`; signed-in users without an active conversation see "問い合わせる" — clicking it calls `POST /api/conversations` to find-or-create a conversation and redirects. Archived/blocked conversations do not count as active reuse.

## Manual smoke-test checklist

Run these against `pnpm dev` after seeding the database (`pnpm prisma db seed`).

### Public marketplace

- [ ] `/` loads without signing in — provider cards visible, hero stats show real counts
- [ ] Category pills filter the list; "すべて" clears the filter
- [ ] Search box (`?q=`) filters by name/skill; results update on submit
- [ ] Sort selector changes order (trust / rate / response time / newest)
- [ ] Clicking a provider card navigates to `/providers/[id]`
- [ ] Empty state (`?category=nonexistent`) shows a calm "準備中" message, not a dev error
- [ ] Error state: if DB is down the page shows a warm error card, not a stack trace

### Provider profile page

- [ ] Profile page loads with trust meter, skills, languages, service areas, vouch list
- [ ] No `email`, `phone`, `userId`, or Stripe fields visible anywhere in page source
- [ ] Vouch list shows voucher display name only — no internal `source` or `note` fields
- [ ] **Anonymous CTA:** "サインインして問い合わせる" → navigates to `/sign-in`
- [ ] **Signed-in, existing ACTIVE conversation:** "メッセージを開く" → deep-links to `/conversations/[id]`
- [ ] **Signed-in, no active conversation:** "問い合わせる" button is shown (active, not disabled)
- [ ] Back link → returns to marketplace (`/`)

### Auth gates

- [ ] `/messages` redirects to `/sign-in` when not signed in
- [ ] After magic-link sign-in, `/messages` loads the conversation list
- [ ] `/conversations/[id]` with a conversation you're not a member of returns an access-denied message (no redirect loop)
- [ ] `/conversations/[id]` with a valid membership shows message history

### Conversation creation (Phase 2A)

- [ ] **Signed-in + no conversation:** provider profile shows "問い合わせる" button; clicking it creates a conversation and redirects to `/conversations/[id]`
- [ ] **Repeated click:** clicking "問い合わせる" again reuses the existing ACTIVE conversation — no duplicate created; same `/conversations/[id]` returned
- [ ] **Signed-in + existing ACTIVE conversation:** profile shows "メッセージを開く" linking directly to the existing conversation
- [ ] **Self-provider attempt:** sign in as a provider user, open your own profile — "問い合わせる" returns a 403 and no conversation is created
- [ ] **Signed-out:** "問い合わせる" is not visible; CTA is "サインインして問い合わせる" → `/sign-in`
- [ ] After conversation created, `/messages` shows the new conversation in the list
- [ ] `/conversations/[id]` is still membership-gated — a different signed-in user cannot open the conversation

### Translation (mock provider)

- [ ] In a conversation, pressing 🌐 翻訳 on a message calls `/api/translate`
- [ ] Response shows `[MOCK en]` prefix (or realistic mock translation for seeded messages)
- [ ] A yellow "Mock provider" warning banner appears in the UI
- [ ] Translating the same message a second time returns `fromCache: true` (no new AI call)
- [ ] The translate button is only visible to members of the conversation (signed-in customer or provider of that conversation)

### Translation modes (Phase 2B)

- [ ] Translating without picking a mode behaves as before; the receipt shows `ふつう` (NATURAL)
- [ ] Picking `ていねい` (POLITE) and translating produces a separate cache row from the NATURAL one — the second click on NATURAL is `fromCache: true`, POLITE is `fromCache: false`
- [ ] Picking `やさしい日本語` (EASY_JA) and translating into `ja-simple` succeeds; receipt shows `EASY_JA`
- [ ] Picking EASY_JA then translating to a non-Japanese language (e.g. English) falls back to NATURAL silently — no 400 reaches the user (the UI normalizes before sending)
- [ ] Direct `curl -X POST /api/translate -d '{"messageId":"…","target":"en","mode":"EASY_JA"}'` returns 400 with the EASY_JA-Japanese-only message
- [ ] Direct `curl … '{"messageId":"…","target":"en","mode":"EMERGENCY"}'` returns 400 with the allowed-modes list
- [ ] NATURAL and POLITE for the same `(messageId, target)` produce different `message_translations` rows; the unique constraint is `(messageId, target, mode)`
- [ ] Phase 2A: `POST /api/conversations` still finds-or-creates an ACTIVE conversation from a provider profile
- [ ] Sign-out still clears the session and bounces you to the marketplace

### Trust Passport v0 (Phase 3A)

- [ ] Provider profile page renders the **信頼パスポート** section below the trust meter and above 対応分野
- [ ] **Contact rows** — メール確認 / 電話番号確認 show 確認済み (verified, green dot) when the underlying user flags are true; 未登録 (muted) otherwise. The raw email/phone value is never visible.
- [ ] **対応エリア登録** — when at least one ServiceArea exists shows 本人記入 (self-declared, neutral tone), with detail listing count. With no areas, shows 未登録.
- [ ] **本人確認** — always shows 未対応 with a "現時点では未対応" detail line. Never shows 本人確認済み or ID checked anywhere.
- [ ] ~~**Kinjo完了案件** — uses the dedicated `earned` (amber) tone with `実績 N件`...~~ **REMOVED in pre-3B stabilization.** The completed-jobs passport row and its `earned` tone were deleted: the underlying `completedJobsCount` counter has no completed-`Booking` provenance, so it must not appear as earned/platform-recorded evidence. It returns only when backed by real completed bookings.
- [ ] **資格・ライセンス / ポートフォリオ** — always 未対応 (muted), with "登録のしくみは現時点では未対応" detail.
- [ ] **Kinjoによる信頼レビュー** — always 未対応. Never shows "Kinjo-reviewed" or "Kinjoスタッフ確認済み".
- [ ] **掲載ステータス** — uses its own `approved` (blue) tone with プロフィール承認済み when `Provider.verificationStatus === VERIFIED`. Distinct color/pill from the green `verified` tone used for contact rows, so listing approval cannot be visually misread as identity verification.
- [ ] Minimal-data provider (no bio, no areas, no skills, unverified user, no completed jobs) — every row renders as 未登録 or 未対応 with muted tone; the page does NOT look broken.
- [ ] TrustMeter no longer renders 本人確認済み. The aria-label / tooltip on its green check now reads プロフィール承認済み (or the badge is hidden when not approved).
- [ ] **Privacy inspection (API):** `curl http://localhost:3000/api/providers/<id> | jq` — response contains `provider.trustPassport.passportVersion === 1` and contains no `email`, `phone`, `userId`, `user`, `stripeCustomerId`, `stripeAccountId`, `paymentAccountId`, `lat`, `lng`, `legalName`, `address`, `dob`, `birthdate`, `documentNumber`, `verificationNotes`, `internalNotes`, `note`, `voucherUserId`, or `source` keys at any depth.
- [ ] **Anti-overclaim grep:** the page HTML and API JSON contain none of: 本人確認済み, Kinjoスタッフ確認済み, Kinjo-reviewed, trusted, fully verified, address verified, ID checked, certified.
- [ ] **Regression sweep:** homepage marketplace cards load unchanged; provider profile CTA still works for anonymous (→ /sign-in), signed-in with active conversation (→ open), signed-in without (→ POST /api/conversations); `POST /api/conversations` still finds-or-creates; existing conversation translation in NATURAL / POLITE / EASY_JA still works; sign-out still works.
- [ ] **Mobile (375px):** Trust Passport rows stack cleanly within the 760px content column; pills don't overflow; no horizontal scroll on the section.
- [ ] **Tablet/desktop (≥768):** profile column stays centered at ~760px; Trust Passport does not stretch wider than surrounding sections.
- [ ] **After `pnpm build`:** if `next-env.d.ts` is dirty (`./.next/dev/types` ↔ `./.next/types` churn), restore with `git restore next-env.d.ts` before committing.

### Desktop / tablet / mobile viewports

- [ ] Mobile (375px): single-column card list, full-width search bar, pills scroll horizontally
- [ ] Tablet (768px): container widens to ~760px, layout still single-column cards
- [ ] Desktop (1024px+): container widens to ~1100px, cards appear in 2-column grid
- [ ] Provider profile page stays centered and readable at all viewport widths (max ~760px content)
- [ ] Loading skeleton mirrors the actual page structure at all viewports

## Phase 2B — translation receipts & modes (current)

Translation is no longer a black box. Every successful call writes a row to `message_translations` that captures *which* original message was translated, *what* target was requested, *what* register was asked for, *which* provider/model produced it, and *whether* redaction was applied. The cache is the audit log.

**Schema.** `MessageTranslation` gains a `mode TranslationMode` column with default `NATURAL`. The unique constraint moves from `(messageId, target)` → `(messageId, target, mode)`. Migration: `20260512095851_add_translation_mode`. Existing rows backfill to `NATURAL` via the column default and remain unique under the new key.

**Modes (exactly three, by design):**

| Mode | Meaning | Target rule |
|---|---|---|
| `NATURAL` | Default fluent translation. Preserves source tone and intent without over-formalizing. | Any |
| `POLITE` | Respectful, careful register for messages to people the speaker may not know well — a Japanese provider, landlord, city office, school. Social safety, not decoration. | Any |
| `EASY_JA` | やさしい日本語: short sentences, common kanji only, hiragana for difficult words, no idioms, no unnecessary formality. Not childish. | Japanese only (`ja` or `ja-simple`) |

`EMERGENCY`, `COMPLAINT`, `APOLOGY`, `PROVIDER_SAFE`, `LEGAL`, `MEDICAL`, etc. are intentionally **not** added. Three is the trust-layer surface; more modes are a separate decision.

**API.**

```http
POST /api/translate
{ "messageId": "…", "target": "ja", "mode": "POLITE" }   ← mode optional
```

- Omitting `mode` defaults to `NATURAL` (existing clients keep working unchanged).
- Unknown `mode` → 400 with the allowed list.
- `mode: "EASY_JA"` with a non-Japanese `target` → 400.
- Same-language short-circuit, redaction order, rate limit, cost cap, audit logging — all unchanged.

Response gains `mode: TranslationMode`. Persisted `MessageTranslation` rows carry `mode`. Audit metadata (`translate.success`, cache hit, rate-limit, cost-cap, provider error) includes `mode` for the receipt trail.

**Why three rows for the same message?** Because a polite Japanese sentence and an Easy Japanese sentence are *different communicative acts*, not stylistic preferences. Returning a POLITE row to a request that asked for EASY_JA would be the wrong receipt.

**What's not in Phase 2B.** `ambiguityFlags`, `userConfirmed`, `sourceText`, `sourceLanguage` snapshots on the receipt row, and `backTranslation` are intentionally deferred. The current schema already preserves the original message (`messages.body`, `messages.sourceLanguage`), the translation output, the provider/model, the target, and the redaction flag — that is the receipt. Adding the rest is a separate audit-completeness decision.

## Phase 1B+ (next)

- Request creation flow (`RequestScreen` from V3) wired to the `requests` table.
- Production email provider for magic links.
- Phone OTP as an opt-in trust upgrade for verified providers.
- DB-backed quick replies, category-scoped.

The full V4 plan after that runs through bookings, reviews, vouches-from-bookings, admin tools, reports/blocks, and Stripe Connect — see `docs/v4-plan.md` (TBD).
