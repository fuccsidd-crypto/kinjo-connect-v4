# KINJO CONNECT V4 — PROJECT CONSTITUTION

> This document defines the enduring product identity, design philosophy, trust philosophy, safety principles, architectural priorities, development logic, and strategic narrative of Kinjo Connect.
>
> It exists so that future humans and AI agents do not reconstruct the project's purpose from memory, recent implementation details, isolated tickets, or whatever happens to be most visible in the current source tree.
>
> Repository state changes.
> Frameworks change.
> Individual features change.
> This document describes what those things are supposed to serve.

---

# 0. Constitutional Status

Kinjo Connect is being developed through multiple agents and over a long time horizon.

Because of this, project intent must not live primarily inside conversation memory.

The hierarchy of project truth is:

1. **PROJECT CONSTITUTION.md**
   - enduring product purpose
   - principles
   - epistemic boundaries
   - what Kinjo is and is not

2. **ARCHITECTURAL_INVARIANTS.md**
   - non-negotiable technical/safety rules

3. **DECISIONS.md**
   - explicitly accepted architectural and product decisions

4. **PROJECT_STATE.md**
   - current factual implementation state

5. **CURRENT_TASK.md**
   - exactly one currently authorized unit of work

6. **REVIEW_CONTRACT.md**
   - how review, finding resolution, deferral, and task completion are conducted
   - procedure only

7. **ROADMAP.md**
   - planned future work, not automatically authorized

8. **KNOWN_DEBT.md**
   - inventory of known limitations
   - record only

9. **CLAUDE.md / AGENTS.md**
   - agent-specific execution and review instructions

10. Source code, tests, migrations, and Git history
    - evidence of what actually exists

Two entries have deliberately narrow power:

- **REVIEW_CONTRACT.md defines procedure, not permission.** It governs how a
  review is conducted, how findings are resolved, and when a task may close. It
  cannot override this Constitution, ARCHITECTURAL_INVARIANTS.md, DECISIONS.md,
  or CURRENT_TASK.md. Satisfying the review contract never authorizes work that
  CURRENT_TASK.md does not authorize, and never permits an outcome that an
  invariant or accepted decision forbids.

- **KNOWN_DEBT.md is an inventory and never authorizes implementation.** Listing
  an item there records that it is known. It does not schedule it, approve it,
  or make it a task. Only CURRENT_TASK.md authorizes work.

When documents conflict:

- repository evidence determines what currently exists;
- the Constitution determines what the project is trying to become;
- explicit later Decisions may refine implementation strategy;
- procedure documents yield to the documents above them;
- no agent may silently rewrite a constitutional principle simply because a different implementation would be easier.

---

# 1. The Fundamental Thesis

Kinjo Connect / 近所コネクト is a multilingual neighborhood trust and services layer for people living in Japan.

It is not fundamentally:

- a chat application,
- a generic gig marketplace,
- a translation demo,
- a provider directory,
- an AI product,
- an Uber clone for miscellaneous labor,
- or a Western marketplace with Japanese labels pasted onto it.

Its central premise is that people can live physically close to one another while remaining socially and practically distant.

Two people may be five minutes apart and still be separated by:

- language,
- nationality,
- age,
- cultural expectations,
- confidence in Japanese,
- uncertainty about etiquette,
- lack of local connections,
- unfamiliarity with Japanese services,
- fear of scams,
- uncertainty about whom to trust,
- or simple discomfort initiating contact.

Kinjo exists to reduce that distance.

The fundamental loop is:

**discover → understand → evaluate → communicate → cooperate → accumulate real evidence → become easier to trust next time**

Everything in the product should ultimately improve some part of that loop.

---

# 2. The Real Product Is Not the Marketplace

The marketplace is the visible mechanism.

The deeper product is:

> **confidence between nearby strangers.**

A person does not merely need to know:

> "There is somebody nearby who repairs sinks."

They need to know:

> "Who is this person?"

> "Can we communicate?"

> "Why is Kinjo showing them to me?"

> "What evidence exists?"

> "Where did that evidence come from?"

> "What does Kinjo actually know?"

> "What does Kinjo not know?"

> "What happens if something goes wrong?"

> "Will my address or private messages be exposed?"

> "Can I stop contact?"

> "Is this review real?"

That means Kinjo has four inseparable systems:

1. **Discovery**
2. **Communication**
3. **Evidence**
4. **Safety**

A marketplace without those systems becomes another listing site.

---

# 3. The Core Human Problem

Kinjo should assume that its users are heterogeneous.

They may include:

- native Japanese speakers,
- long-term foreign residents,
- newly arrived immigrants,
- international families,
- elderly residents,
- teenagers and younger adults,
- people without extensive local networks,
- people comfortable speaking Japanese but uncomfortable writing formal Japanese,
- people who can read Japanese but struggle with bureaucratic language,
- people who speak little Japanese,
- people who provide useful practical skills but have difficulty finding customers,
- people who need help but dislike conventional service companies,
- people whose first instinct is to ask a neighbor rather than a corporation.

The product must therefore avoid assuming:

- perfect literacy,
- perfect Japanese,
- familiarity with marketplace jargon,
- high technical confidence,
- existing local reputation,
- Western UX expectations,
- willingness to tolerate ambiguous risk.

---

# 4. Translation Is Infrastructure

Translation is not an AI decoration.

It is one of the mechanisms that makes the marketplace possible.

Without it, two otherwise compatible neighbors may never interact.

Human-message translation must therefore be:

- server-controlled,
- privacy-aware,
- cacheable,
- auditable without logging raw private content,
- resilient to provider failure,
- explicit about transformation mode,
- usable without requiring permanent access to one paid model provider.

The translation system should support more than literal language conversion.

Communication may require transformations such as:

- natural translation,
- polite translation,
- simplified / やさしい日本語,
- potentially future domain-specific clarification.

This matters because communication difficulty is not always a language boundary.

A Japanese sentence can remain inaccessible even after being translated into Japanese.

---

# 5. Interface Localization and Message Translation Are Different Systems

These concepts must never be conflated.

## Interface localization

Answers:

> "What language does Kinjo itself use?"

Examples:

- navigation labels
- buttons
- errors
- dates
- forms
- onboarding
- accessibility labels

This belongs in ordinary localization infrastructure.

## Message translation

Answers:

> "How do two human beings understand each other?"

This involves:

- private user content,
- authorization,
- redaction,
- cache semantics,
- translation modes,
- external model providers,
- cost controls,
- provenance.

The two systems may share language identifiers but should remain conceptually and architecturally separate.

---

# 6. Privacy Is Load-Bearing

Kinjo's privacy requirements are unusually important because local services can cross the digital/physical boundary.

Users may eventually discuss:

- home addresses,
- apartment numbers,
- schedules,
- family circumstances,
- broken appliances,
- entry into private homes,
- prices,
- phone numbers,
- photos of personal spaces,
- travel availability,
- booking details.

Therefore:

> Privacy is not a compliance layer added later.

It is part of the product's trust model.

Core principles include:

- private credentials never reach client code;
- authentication is not treated as authorization;
- conversation membership is enforced server-side;
- external translation calls receive redacted content where required;
- exact address disclosure is staged according to legitimate workflow state;
- public profile data is explicitly selected;
- internal moderation states remain internal;
- audit logs record events rather than unnecessarily duplicating private content;
- exact coordinates are not exposed merely because the database can store them.

---

# 7. Authentication Is Not Authorization

Kinjo must never rely on:

> "The user is logged in."

as sufficient permission.

Server code must establish:

> "This particular user has authority over this particular resource."

Examples:

A message may only be read or translated if the current user belongs to the relevant conversation.

A conversation may only be initiated when:

- participants are valid,
- provider is publicly/contactably eligible,
- neither party is blocked by relevant safety state.

A review should eventually require legitimate provenance rather than mere authentication.

UI-hidden controls are convenience.

Server authorization is security.

---

# 8. Trust Is an Epistemology

Kinjo's trust system should not answer:

> "Is this person trustworthy?"

That is beyond what a platform can honestly know.

It should answer:

> "What evidence does Kinjo possess?"

> "Where did it come from?"

> "How strong is it?"

> "What does it justify us claiming?"

This is the central epistemic rule of the project.

Every trust signal should eventually be classifiable by provenance.

Possible evidence classes include:

- self-declared,
- account-observed,
- phone-verified,
- platform-booking-derived,
- customer-reviewed,
- neighbor-vouched,
- administratively imported,
- legacy data,
- manually reviewed,
- identity-verified,
- unavailable,
- seeded/demo.

These are not interchangeable.

---

# 9. Provenance Before Prestige

Kinjo should prefer weaker truthful claims over stronger unsupported claims.

If the system knows:

> "This profile is eligible for public listing"

then it may say that.

It must not transform this into:

> "Identity verified."

If the system knows:

> "This user completed a Kinjo booking"

then it may use that fact.

If `completedJobsCount` merely contains seeded numbers without booking provenance, it must not be presented as real completed Kinjo work.

If a review came from imported legacy data, the system should not render it identically to a review earned through a completed Kinjo booking.

The principle is:

> **provenance precedes prestige.**

---

# 10. Trust Passport

The Trust Passport exists to make evidence legible.

A single trust number can be convenient for ranking, but it hides structure.

The Passport should show:

- what exists,
- where it came from,
- what is missing,
- and potentially what could increase evidence quality later.

Examples may eventually include:

- public listing eligibility,
- email verification,
- phone verification,
- identity verification if genuinely implemented,
- booking-derived reviews,
- neighbor vouches,
- verified booking history,
- certificates if validated,
- portfolio evidence,
- response behavior.

Unavailable evidence should remain visibly unavailable.

Absence is information.

The interface should never invent evidence simply to make the Passport look full.

---

# 11. Trust Score Philosophy

A trust score is:

> a navigation heuristic over evidence.

It is not:

- character measurement,
- moral judgment,
- certification,
- safety guarantee,
- background check.

Requirements:

- deterministic,
- versioned,
- documented,
- provenance-aware,
- reproducible,
- bounded,
- explainable.

Changes in the evidence model should permit changes in score version.

Historical scores must remain interpretable.

The removal of `completedJobsCount` from trust scoring is an example of the preferred behavior:

When evidence cannot justify a claim, reduce the apparent confidence rather than preserving an impressive number.

---

# 12. Ranking Must Eventually Be Explainable

Marketplace ranking should not become:

> "the algorithm thinks this person is best."

A future user should be able to understand why somebody appears highly.

Potential factors may eventually include:

- relevant category,
- skill fit,
- language compatibility,
- service-area fit,
- earned review evidence,
- booking-derived reputation,
- neighbor vouches,
- responsiveness,
- price,
- availability,
- distance,
- safety eligibility.

Not every factor belongs in the earliest algorithm.

The important principle is:

> **ranking should evolve from evidence, not opaque engagement optimization.**

This is why Review Provenance must precede more sophisticated trust sorting.

---

# 13. Reviews Must Become Earned Evidence

Reviews must not decay into free-floating opinion counters.

The strongest review should eventually derive from a real completed Kinjo transaction.

A production review model should therefore distinguish:

- completed-booking review,
- imported review,
- legacy review,
- other provenance classes where justified.

One completed booking should not permit unlimited reviews.

The visual treatment may eventually differ according to provenance.

A review is not merely content.

It is an evidence artifact.

---

# 14. Vouches Are Social Evidence, Not Transactions

A neighbor vouch and a completed-booking review express different things.

A vouch may mean:

> "I know this person."

A review may mean:

> "I hired this person through Kinjo for this work."

These signals should not collapse into a single undifferentiated reputation number.

Vouch provenance should remain distinguishable.

Possible origins include:

- neighborhood relationship,
- completed booking,
- legacy seed,
- administrative import.

Weighting may evolve later.

The schema should preserve enough provenance to allow that evolution.

---

# 15. Booking Is the Future Evidence Generator

Bookings are not merely scheduling records.

They eventually become a major source of trustworthy platform evidence.

A booking lifecycle may support:

- address disclosure,
- completion confirmation,
- review eligibility,
- booking-derived vouches,
- dispute handling,
- payments,
- cancellation,
- future reliability signals.

Therefore booking lifecycle semantics must remain explicit.

Vague state strings are unacceptable.

---

# 16. Requests Are Expressions of Need

A request should not be structurally equivalent to:

> "Choose this one provider."

A customer may create one need and:

- contact several providers,
- receive recommendations,
- compare language compatibility,
- compare price,
- compare trust evidence,
- wait for responses.

The request model must therefore remain capable of representing a need independently of one provider.

---

# 17. Users Are Not Permanently Customers or Providers

One human may:

- hire someone this week,
- tutor someone next month,
- ask for gardening help later.

Kinjo should therefore model roles flexibly.

Provider status is a capability/profile state attached to a user, not necessarily a permanent identity category.

Likewise:

login status,
provider listing eligibility,
phone verification,
identity verification,
moderation state,
and marketplace role

must not become one overloaded flag.

---

# 18. Safety Must Exist Before Scale

Reports and blocks are not late-stage enterprise features.

They are foundational because Kinjo facilitates local physical interactions.

The project should support:

- blocking,
- reporting,
- user status,
- provider status,
- audit trails,
- eventual moderation tooling.

Blocked users must not continue initiating forbidden contact.

The system must avoid revealing sensitive moderation relationships unnecessarily.

Safety systems should produce understandable outcomes without turning private moderation state into public spectacle.

---

# 19. The Product Must Clearly Distinguish Reality From Demonstration

During development, Kinjo contains seeded/demo information.

That is acceptable.

What is unacceptable is ambiguity.

Every significant system should distinguish:

## Real infrastructure

Examples:

- database,
- authorization,
- translation route,
- cache,
- audit,
- public serialization,
- trust computation.

## Seeded evidence

Examples may include:

- provider profiles,
- vouches,
- historic-looking counters.

## Mocked capabilities

Examples:

- mock translation output.

## Deferred capabilities

Examples may include:

- real identity verification,
- production email,
- phone OTP,
- video moderation,
- payments,
- realtime chat,
- advanced geographic ranking.

The UI must not imply a deferred system exists merely because its future field exists in Prisma.

---

# 20. The UI Is Part of the Trust System

Users do not experience Prisma schemas.

They experience screens.

Therefore backend integrity alone is insufficient.

An empty, skeletal, confusing interface can make a sound system feel unsafe.

Kinjo's visual design should reduce uncertainty quickly through:

- visible structure,
- coherent hierarchy,
- clear states,
- understandable trust evidence,
- useful metadata,
- predictable navigation,
- stable layouts,
- friendly empty states,
- local cultural cues.

Visual design is not merely decoration.

It determines whether users can interpret the underlying system.

---

# 21. But the UI Must Never Manufacture Trust

This is the critical synthesis of Kinjo's UX and trust philosophies.

The interface may:

- highlight real evidence,
- explain protections,
- show genuine usage,
- display verified states that actually exist,
- explain what happens next,
- make complexity comprehensible.

It must not:

- fabricate activity counters,
- invent transactions,
- imply identity verification that does not exist,
- claim encryption/escrow guarantees that have not been implemented,
- display seed data as production social proof,
- use psychologically manipulative scarcity,
- convert internal moderation approval into a safety badge.

The correct goal is not:

> manufacture trust.

It is:

> **make earned trust visible and uncertainty understandable.**

---

# 22. First-Impression Principle

A user's initial experience matters disproportionately.

Kinjo should not expose first-time visitors to:

- barren database-like screens,
- unexplained terminology,
- empty whitespace with no context,
- dead-end login walls,
- mysterious trust numbers,
- loading states that look broken.

Instead, the first surface should rapidly answer:

1. What is Kinjo?
2. What can I do here?
3. Who is nearby?
4. What evidence can I inspect?
5. Can I search before signing in?
6. How does Kinjo protect me?
7. What happens if I contact someone?

The interface should allow System-1 comfort to invite System-2 inspection.

It must never replace inspection.

---

# 23. Japanese Information Density

Kinjo should not blindly import Western minimalist conventions.

Japanese commercial interfaces often communicate legitimacy through explicit visible information.

For Kinjo, useful density may include:

- provider language,
- area,
- availability state,
- response time,
- rates,
- trust provenance,
- listing state,
- category,
- skill,
- quick explanations.

Density should mean:

> more meaningful visible information.

It should not mean:

> visual chaos.

Kinjo should search for a hybrid:

**Japanese contextual richness + modern structural clarity.**

---

# 24. Ma Is Not Emptiness

Whitespace is useful when it organizes information.

Whitespace becomes harmful when it signals:

- unfinished product,
- absence of information,
- hidden rules,
- dead system.

Kinjo should use visual breathing room deliberately.

The goal is neither:

- Western ultra-minimalism,
- nor indiscriminate maximalism.

The goal is legible density.

---

# 25. Search Is the Primary Entry Mechanism

The marketplace should demonstrate value before forcing registration.

A strong default landing experience begins with:

> "What do you need?"

Search should eventually bridge:

- category,
- skill,
- Japanese terms,
- English terms,
- mixed-language queries,
- location,
- price,
- language compatibility,
- trust,
- response behavior.

Early search can remain simple.

The architecture should avoid making future relevance impossible.

---

# 26. Public Discovery, Private Interaction

The established direction is:

## Public

- marketplace
- categories
- search
- provider profiles
- safe public evidence

## Authenticated

- conversations
- messages
- private requests
- booking actions
- future account-specific interactions

This permits Kinjo to demonstrate usefulness before asking for commitment.

---

# 27. Loading Is Communication

Loading states are not cosmetic.

A blank screen says:

> "Something may be broken."

A structurally accurate skeleton says:

> "This specific content is on its way."

Kinjo should prefer:

- layout-stable skeletons,
- reserved dimensions,
- explicit state transitions,
- no unnecessary layout shift.

Perceived performance matters because instability reduces confidence.

---

# 28. Empty States Should Feel Inhabited

No-result pages,
empty conversations,
missing reviews,
and unavailable evidence

should not feel like abandoned database tables.

Empty states should explain:

- what happened,
- what the user can do,
- whether nothing exists or a filter removed everything.

Friendly illustration may be useful.

False social activity is not.

---

# 29. Motion Should Preserve Spatial Understanding

Animation should answer:

- what changed?
- where did this come from?
- where did this go?

Useful examples:

- expanding provider details,
- filter transitions,
- Trust Passport disclosure,
- translation popovers,
- drawers/sheets.

Motion must not exist merely because Motion for React is installed.

Accessibility and reduced-motion preferences outrank aesthetic flourish.

---

# 30. Omotenashi as Interaction Philosophy

Digital hospitality means anticipating legitimate needs without manipulating users.

For Kinjo this means:

- clear next steps,
- polite language,
- accessible defaults,
- sensible quick replies,
- graceful failure,
- visible explanations,
- predictable cancellation,
- no unnecessary friction,
- no humiliation for declining an action.

The system should feel considerate.

Not persuasive at all costs.

---

# 31. Dark Patterns Are Constitutionally Forbidden

Kinjo's core value proposition is trust.

Therefore manipulative UX would be self-defeating.

Forbidden patterns include:

- confirmshaming,
- hidden costs,
- fake scarcity,
- deceptive social proof,
- intentionally weak cancel buttons,
- difficult opt-out paths,
- misleading verification badges,
- ambiguous consent.

Critical decisions should present alternatives honestly.

---

# 32. Accessibility Is Core Product Quality

Kinjo may serve:

- older users,
- non-native speakers,
- users under stress,
- people unfamiliar with complex digital products.

Therefore accessibility is not a finishing pass.

Important expectations include:

- semantic controls,
- visible focus,
- keyboard operability,
- sufficiently large targets,
- understandable labels,
- readable contrast,
- screen-reader names,
- reduced-motion support,
- avoidance of icon-only ambiguity.

---

# 33. Quick Replies Are Communication Infrastructure

Quick replies are not decorative conveniences.

They reduce:

- linguistic anxiety,
- blank-page anxiety,
- politeness uncertainty,
- communication effort.

They should eventually become:

- localized,
- category-aware,
- context-aware,
- configurable.

Repair conversations should not offer identical suggestions to tutoring conversations.

---

# 34. Photos and Attachments Are Anticipated

Local-service conversations frequently depend on visual evidence.

Examples:

- leaking tap,
- broken screen,
- damaged furniture,
- garden state,
- dirty room,
- appliance model.

Text-only message architecture must not become a permanent structural assumption.

Attachments can remain deferred until safety, storage, access control, MIME validation, scanning, and signed delivery are properly designed.

---

# 35. Video Is Later Trust Infrastructure

Provider video introductions may eventually increase confidence.

But video introduces:

- storage,
- moderation,
- consent,
- transcoding,
- thumbnails,
- abuse reporting,
- privacy.

It should not outrank more fundamental trust systems.

---

# 36. Geographic Precision Should Be Earned

Early Kinjo can use understandable coarse geography:

- prefecture,
- city,
- service-area labels.

Later systems may use:

- stations,
- travel radius,
- distance,
- travel fees,
- geospatial indexes.

Exact coordinates and maps should not be introduced merely because they look sophisticated.

Privacy and actual discovery value must justify them.

---

# 37. Realtime Is Not More Important Than Persistence

Messaging first needs:

- authorization,
- persistence,
- correct ordering,
- loading,
- sending,
- translation.

Typing indicators and realtime sockets do not compensate for a broken message model.

Realtime should be introduced after the durable interaction model is proven.

---

# 38. Payments Are a Later Commitment

Marketplace payments eventually imply:

- KYC,
- payouts,
- fees,
- refunds,
- disputes,
- cancellation rules,
- failed payments,
- support obligations.

Payment fields may exist in the schema as preparation.

Runtime payment infrastructure should not be activated before booking and trust workflows justify it.

---

# 39. Search Infrastructure Should Follow Scale

Do not prematurely introduce:

- Algolia,
- Meilisearch,
- Elasticsearch,
- embeddings,
- vector search,
- recommendation ML.

Start with understandable database-backed discovery.

Upgrade search when real usage proves a limitation.

---

# 40. Infrastructure Must Earn Its Complexity

The same rule applies broadly.

Do not introduce:

- Redis,
- distributed queues,
- microservices,
- elaborate event buses,
- realtime infrastructure,
- ML ranking

because they look "production."

Introduce them when current architecture has a demonstrated constraint.

Kinjo should be sophisticated where risk requires sophistication and boring where boring is more reliable.

---

# 41. Error States Are Product States

Failures include:

- auth failure,
- translation unavailable,
- translation rate limit,
- provider unavailable,
- database failure,
- invalid request,
- blocked contact,
- empty result,
- booking conflict.

These should have intentional user-facing states.

A generic internal error must not become the standard user experience.

Developer diagnostics and user explanations should be separate.

---

# 42. Cost Is Part of Architecture

AI translation incurs variable external cost.

Therefore Kinjo must support:

- caching,
- provider abstraction,
- usage limits,
- cost caps,
- graceful fallback,
- development without paid calls.

A user repeatedly requesting the same translation should not repeatedly create external cost.

---

# 43. Audit Without Surveillance

Audit logs should answer:

> what happened?

without becoming:

> another copy of everything users said.

Useful audit facts include:

- actor,
- action,
- target ID,
- provider,
- mode,
- success/failure,
- cache state,
- approximate cost,
- timestamps.

Raw private message content should generally remain outside audit metadata.

---

# 44. The Emotional Identity

Kinjo should feel:

- warm,
- local,
- competent,
- calm,
- transparent,
- inhabited,
- culturally Japanese,
- multilingual,
- practical,
- protective without being paternalistic.

It should not feel:

- sterile,
- overly corporate,
- fintech-like,
- anonymous,
- globally generic,
- AI-obsessed,
- bureaucratically frightening,
- falsely cheerful.

---

# 45. Visual Identity Is Domain-Specific

Generic component libraries may provide:

- dialog mechanics,
- sheets,
- tabs,
- forms,
- accessibility,
- command menus,
- popovers.

They must not determine Kinjo's identity.

Core branded surfaces should remain Kinjo-specific:

- ProviderCard
- TrustMeter
- TrustPassport
- VouchList
- ReviewProvenance
- LanguageBadge
- ServiceArea
- Marketplace Search
- Translation UI
- Booking Evidence

shadcn/Base UI should provide bones.

Kinjo provides the face.

---

# 46. Social Proof Must Be Real

Social proof is powerful because visible activity tells users:

> "This system is inhabited."

But fabricated activity destroys Kinjo's philosophical foundation.

Allowed:

- real provider count,
- real completed booking count,
- real review count,
- real recently active areas where privacy-safe,
- clearly identified demo information during development.

Forbidden:

- fake "14 people booked this hour",
- inflated user counts,
- fake verification activity,
- seeded numbers presented as production truth.

---

# 47. Security Copy Must Also Be True

Do not display banners claiming:

- escrow protection,
- encryption guarantees,
- insurance,
- identity screening,
- dispute mediation

unless those mechanisms genuinely exist.

UX research may recommend reassurance.

Kinjo's version of reassurance is:

> truthful transparency.

---

# 48. Command Palette Is Optional, Not Foundational

Developer-product research may suggest Cmd+K style navigation.

That can be valuable for:

- administrators,
- heavy users,
- internal tools,
- desktop power users.

It is not a foundational Kinjo interaction requirement.

Neighborhood users, elderly users, and mobile-first users should not need power-user keyboard patterns to access essential functionality.

This principle generalizes:

> borrowed patterns must solve Kinjo problems rather than merely signal modernity.

---

# 49. Evidence Before Interface

When interface design depends on trust meaning, establish the evidence model first.

Current strategic consequence:

Review Provenance should precede Explainable Trust Sorting.

Explainable Trust Sorting should precede the major Marketplace Surface pass.

Why?

Because otherwise the interface will be designed around claims whose semantic meaning changes underneath it.

The surface should visualize stable truth.

It should not determine what truth ought to be.

---

# 50. Current Strategic Sequence

The present program sequence is:

## Phase 3B — Review Provenance

Determine where review evidence comes from and how that origin is represented.

## Phase 3C — Explainable Trust Sorting

Use the now-better evidence model to make provider ranking understandable and defensible.

## Phase 3D — Marketplace Surface v1

Perform the major trust-oriented UI/UX pass after trust provenance and ranking semantics are stable.

## Phase 4A — Booking Lifecycle

Build the platform activity that can generate stronger evidence.

## Phase 4B — Earned Reviews and Vouches

Turn completed Kinjo interactions into provenance-backed trust evidence.

## Phase 4C — Pilot Safety Console

Give the platform enough moderation/safety visibility for supervised real use.

## Supervised Pilot

Put Kinjo in front of real users under controlled conditions.

## Genuine Proof

Replace assumptions with observed behavior and actual marketplace evidence.

## Expansion

Only then increase scope aggressively.

---

# 51. The 46 Directives Are Not 46 Feature Tickets

The original V4 directives serve different logical roles.

They include:

- permanent architectural invariants,
- things to verify,
- scheduled concerns,
- deliberately deferred epics,
- historical decisions,
- superseded instructions.

Agents must never read the original list as:

> "Implement item 1 through item 46."

The current automation analysis reduces the real executable roadmap into bounded dependency-aware units.

Roadmap presence is not implementation authority.

Only the currently authorized task is implementation authority.

---

# 52. Build the Boring Spine First

One of the earliest V4 principles remains enduring:

> Do not overbuild for spectacle.
> Do not underbuild dangerous parts.
> Build the boring spine first.

"Boring" systems include:

- authorization,
- lifecycle enums,
- unique constraints,
- audit,
- cache,
- safety state,
- public serializers,
- deterministic trust calculation,
- tests.

These are less visually exciting than a new homepage.

They are what allow the homepage to make honest claims later.

---

# 53. UI Polish Follows Semantic Stability

The major interface foundation is important.

Potential tools include:

- shadcn/ui / Base UI
- next-intl
- Storybook
- Playwright + axe
- Motion
- Sentry
- PostHog
- Lighthouse CI

But these should be introduced in dependency-aware stages.

The guiding rule:

> Do not use a UI framework to prematurely freeze semantics that are still changing.

This is why the principal Marketplace Surface pass comes after provenance and explainable sorting.

---

# 54. Measurement Should Answer Product Questions

Analytics should not exist merely because analytics platforms are available.

Useful questions include:

- do users search before signing in?
- which trust evidence do they inspect?
- do language compatibility indicators affect contact?
- where do users abandon provider discovery?
- do users understand review provenance?
- do translated conversations continue successfully?
- which safety explanations are confusing?

Analytics must not record private:

- message bodies,
- translations,
- home addresses,
- sensitive request text.

---

# 55. Observability Is Not Surveillance

Runtime tooling should help developers know:

- where the app fails,
- which route is unhealthy,
- whether a translation provider fails,
- whether errors spike,
- whether performance regresses.

It should not unnecessarily collect the content users entrusted to Kinjo.

---

# 56. Testing Represents External Reality

AI agents can agree with each other and still be wrong.

Therefore:

- tests,
- typechecking,
- database constraints,
- Git diffs,
- runtime behavior,
- browser interaction

are external checks on model-generated reasoning.

Tests should protect behavior rather than merely increase a count.

Critical areas include:

- authorization,
- trust provenance,
- public/private serialization,
- review eligibility,
- translation redaction,
- cache behavior,
- rate limiting,
- conversation blocking,
- booking lifecycle.

---

# 57. Human Verification Remains Necessary

Automated systems cannot completely judge:

- whether the marketplace feels trustworthy,
- whether Japanese sounds natural,
- whether hierarchy is confusing,
- whether a badge feels misleading,
- whether a mobile flow is irritating,
- whether a trust claim feels stronger than the evidence.

The human project owner remains final milestone authority.

---

# 58. Multi-Agent Development Philosophy

Kinjo deliberately uses agents with conflicting roles.

## Cowork

Maintains:

- continuity,
- project state,
- roadmap,
- bounded task selection,
- decision history,
- review status.

Cowork is governance.

## Claude Code

Constructs.

Claude should attempt the strongest implementation consistent with:

- CURRENT_TASK,
- architectural invariants,
- product constitution,
- tests.

Claude is synthesis/build.

## Codex

Attempts falsification.

Codex searches for:

- incorrect assumptions,
- privacy failures,
- security holes,
- misleading semantics,
- hidden coupling,
- inadequate tests,
- architecture drift.

Codex is negation/review.

## ChatGPT Work / GPT-5.6 Sol

Operates at the strategic layer:

- product interpretation,
- architecture,
- research,
- technology evaluation,
- UX direction,
- roadmap ordering,
- disputes,
- conceptual criticism.

## Human owner

Defines purpose and decides what is acceptable.

---

# 59. Agent Disagreement Is Desirable

Agents should not be optimized for consensus.

Claude saying:

> "The implementation is correct."

does not prove correctness.

Codex saying:

> "This is a problem."

does not prove a problem exists.

Findings must be:

- reproduced,
- evidenced,
- fixed,
- or rebutted.

The goal is not agreement.

The goal is improved correspondence between:

- intended behavior,
- implemented behavior,
- observable reality.

---

# 60. Development Should Converge

The system should not endlessly rewrite itself in pursuit of unspecified "improvement."

Every task needs:

- objective,
- constraints,
- acceptance criteria,
- stop condition.

Automatic repair loops should be bounded.

Repeated unresolved disagreement is an escalation signal, not an invitation to consume more tokens forever.

---

# 61. One Task at a Time

The roadmap may contain dozens of ideas.

Claude Code should see:

> one bounded authorized task.

not:

> the entire future of Kinjo.

This prevents:

- scope contamination,
- premature infrastructure,
- architectural drift,
- giant unreviewable diffs.

---

# 62. The Automation System Serves the Product

The automation system is not itself the product.

A sophisticated Claude/Codex/Cowork pipeline is worthwhile only if it increases:

- correctness,
- speed,
- continuity,
- critical scrutiny,
- preservation of intent.

Automation should never become a second project that consumes more attention than Kinjo.

---

# 63. A Supervised Pilot Is More Valuable Than Infinite Speculation

Eventually the project's greatest source of information must become:

> real use.

A supervised pilot can reveal:

- whether users understand trust evidence,
- whether search categories match real needs,
- whether provider language indicators matter,
- whether people actually use translation,
- whether users hesitate before messaging,
- whether review provenance affects decisions,
- whether the interface feels safe,
- which assumptions were wrong.

At that point roadmap priorities should increasingly reflect evidence from people rather than theoretical completeness.

---

# 64. Success Is Not Feature Count

Kinjo should not measure progress by:

- number of dependencies,
- number of dashboards,
- number of AI features,
- number of roadmap items completed.

A better success criterion is:

> Can two nearby people who previously would have struggled to find, understand, evaluate, and trust one another now successfully interact with lower uncertainty and lower risk?

That is the project.

---

# 65. Anti-Goals

Kinjo must resist becoming:

### Generic marketplace sludge

A collection of cards, stars, filters, and checkout.

### AI theatre

Translation/model branding without actual user value.

### Trust theatre

Badges whose meaning is stronger than the evidence.

### Surveillance infrastructure

Collecting excessive behavioral/private data in the name of safety or analytics.

### Premature platform engineering

Building scale machinery before scale exists.

### Japanese localization theatre

Translating English SaaS concepts instead of designing for Japanese context.

### Engagement optimization

Prioritizing clicks, urgency, or retention over user autonomy and confidence.

### Feature landfill

Accumulating disconnected ideas without a coherent dependency order.

---

# 66. Conflict-Resolution Rules

When two desirable goals conflict, use these priorities.

## Truth over persuasion

Never make an unsupported claim for conversion.

## Safety over convenience

Do not remove meaningful authorization/privacy barriers because they add friction.

## Provenance over score

Prefer showing evidence structure over preserving a prettier number.

## Product need over architectural fashion

Do not introduce technology merely because it is popular.

## Legibility over minimalism

Show enough context for users to understand risk.

## Clarity over information density

Density only has value when it remains comprehensible.

## Accessibility over decorative motion

Interaction must remain usable.

## Human autonomy over engagement

No dark patterns.

## Evidence over agent confidence

Tests/Git/runtime trump eloquent model narratives.

## Bounded progress over endless improvement

Every development loop stops.

---

# 67. Decision Test for Every New Feature

Before implementing a proposed feature, ask:

1. Which part of the Kinjo loop does this improve?
   - discovery?
   - understanding?
   - evaluation?
   - communication?
   - cooperation?
   - evidence?
   - safety?

2. What user problem does it solve?

3. What evidence says the problem exists?

4. Does another unfinished prerequisite determine its semantics?

5. Does it create a new privacy boundary?

6. Does it create a new trust claim?

7. Can that claim be proven?

8. Does it introduce a new external service/cost?

9. Can local development continue without it?

10. How will failure appear to the user?

11. How will it be tested?

12. What is explicitly deferred?

If these cannot be answered, the feature is not ready for autonomous implementation.

---

# 68. Grand Narrative

Kinjo begins from a mundane reality:

People need help.

Somebody nearby often knows how to provide it.

Yet proximity does not automatically create connection.

Language, unfamiliarity, culture, risk, and uncertainty stand between them.

Software can reduce that distance, but only if it does not merely create another marketplace of anonymous cards and meaningless stars.

Kinjo therefore attempts something narrower and more demanding:

to make local strangers legible to one another.

Translation makes communication possible.

Marketplace discovery makes proximity useful.

Trust provenance makes evidence understandable.

Safety controls create boundaries.

Bookings turn interaction into platform knowledge.

Reviews and vouches convert experience into future evidence.

The interface translates all of this machinery into something a person can understand in seconds.

Its warmth is not meant to hide complexity.

Its purpose is to make genuine complexity feel comprehensible.

Kinjo should never make a stranger appear safer than the evidence justifies.

It should make the evidence itself easier to see.

It should never use AI to impersonate certainty.

It should use technology to reduce barriers.

It should never manufacture community activity.

It should make real community activity easier to begin.

It should never treat Japan as a language setting.

It should treat Japanese neighborhoods, communication norms, risk sensitivity, linguistic diversity, and everyday practical life as the environment the product belongs to.

Eventually, if the system succeeds, its greatest accomplishment will not be that it built translation, trust scores, booking workflows, reviews, maps, payments, or beautiful cards.

It will be that two people who once lived near each other as strangers can now say:

"I need help."

"I can help."

"I understand you."

"I can see why I might trust you."

"Let's do this."

That is Kinjo Connect.

---

# 69. One-Sentence Constitutional Test

Any future agent uncertain about a feature should ask:

> **Does this make it easier for nearby people across linguistic and social barriers to discover, understand, evaluate, and safely cooperate with one another while making only the trust claims that Kinjo can actually prove?**

If the answer is no, the feature is probably peripheral.

If the answer is unknown, investigate before building.

If the feature contradicts the sentence, do not build it without an explicit constitutional decision.