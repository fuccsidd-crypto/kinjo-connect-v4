# Known Technical and Product Debt

## This File Does Not Authorize Work

Debt is not a task.

Presence in this file does not authorize implementation, and does not imply the
item is scheduled. Only CURRENT_TASK.md authorizes work.

Do not fix items merely because they appear here.

## Status Vocabulary

Each entry carries exactly one status from this list:

- **ACCEPTED-DEFERRAL** — a limitation reviewed and knowingly accepted by the
  named human project owner, with a recorded decision and a named condition that
  ends the deferral. Requires all of: a DECISIONS.md entry, a review artifact
  under `reviews/`, the originating finding ID and severity, the accepted risk,
  the approving human owner, and the approval date. An entry missing any of
  these is not an ACCEPTED-DEFERRAL. The deferral lapses automatically when its
  ending condition occurs.
- **DEFERRED** — acknowledged, not accepted through formal review. Deliberately
  postponed; no committed trigger condition.
- **OBSERVATION** — a non-blocking limitation surfaced by a formal review,
  recorded and acknowledged by the named human project owner with an ending
  condition, but *not* an accepted deferral: it blocks nothing and gates
  nothing. Carries a DECISIONS.md entry, a review artifact, the finding ID, the
  accepted risk, the approving owner, and the approval date, and lapses
  automatically when its ending condition occurs.
- **KNOWN** — observed and recorded. No decision has been made about it yet.
- **INERT** — present in the codebase but intentionally unused. Must stay
  unused until a decision changes its status.
- **CANDIDATE/UNCOMMITTED** — an idea under consideration only. Not planned,
  not scheduled, not approved. Carries no commitment of any kind.

Note: "PLANNED" is deliberately not part of this vocabulary. Nothing in this
file is scheduled work.

---

# Pre-3B Carried Items

The four items below were carried forward at the pre-3B Codex review:

- two accepted MEDIUM deferrals — PRE3B-F4 / D-007 and PRE3B-F5 / D-008;
- two recorded non-blocking OBSERVATION debts — PRE3B-N1 / D-009 and
  PRE3B-N2 / D-010.

They are not four formal deferrals.

Review artifact: `reviews/2026-08-28-pre-3b-stabilization.md`
Review ID: PRE3B
Checkpoint: 447bbd3
Verdict: CLEAN WITH EXPLICIT DEFERRALS
Approved by: GitHub repository owner `fuccsidd-crypto`
Approval date: 2026-08-28
Approval scope: defer only under the recorded ending conditions

Each is backed by a decision record in DECISIONS.md. A carried item lapses
automatically when its ending condition occurs.

---

### Canonical user-pair locking before any runtime Block writer

Finding: PRE3B-F4 (MEDIUM)
Decision: D-007

Conversation creation relies on transaction behavior rather than canonical
ordered user-pair locking.

Accepted risk: no runtime code path currently writes `Block` rows, so the
concurrent-write window is not reachable in practice.

Ends when: any runtime `Block` writer is introduced. Locking must land before or
with that writer.

Approved by `fuccsidd-crypto` on 2026-08-28.

Status:
ACCEPTED-DEFERRAL

---

### Public Vouch.id is a non-opaque CUID

Finding: PRE3B-F5 (MEDIUM)
Decision: D-008

`Vouch.id` **is already publicly serialized** on the unauthenticated provider
profile (`src/lib/providers/serializers.ts:116-119`). An earlier version of this
entry wrongly stated that no public surface enumerates vouches.

Accepted risk: the value is an opaque CUID; no route currently accepts a
`Vouch.id` as input; current impact is a correlation and future-IDOR surface,
not an active IDOR.

Ends when, whichever comes first: any route accepts `Vouch.id` as input; public
vouch APIs or serializers expand; or Phase 3B modifies the public vouch
representation. Expected to lapse at the start of Phase 3B.

Approved by `fuccsidd-crypto` on 2026-08-28.

Status:
ACCEPTED-DEFERRAL

---

### Blocked-conversation send-box UX

Finding: PRE3B-N1 (OBSERVATION)
Decision: D-009

The send box in a blocked conversation has no dedicated UI treatment. The
server-side block guard is authoritative and returns a generic 403.

Accepted risk: presentational only; any treatment risks disclosing that a block
is the cause.

Ends when: UI work is authorized for this surface. Any treatment must not
disclose block existence, direction, or actor.

Approved by `fuccsidd-crypto` on 2026-08-28.

Status:
OBSERVATION

---

### Recency-based 500-provider trust-sort admission approximation

Finding: PRE3B-N2 (OBSERVATION)
Decision: D-010

Trust-sort admits a recency-bounded window of 500 providers and ranks within it
rather than ranking all providers.

Accepted risk: not observable at current provider volume; exact global ranking
would require a materialized score column or a per-request full-table scan.

Ends when the public provider count reaches 400, or before TRUST_SORT_SCAN_LIMIT
changes from 500.

At that point the window size, the ordering basis, or a persisted score must be
revisited.

Approved by `fuccsidd-crypto` on 2026-08-28.

Status:
OBSERVATION

---

# Other Known Debt

---

### Production email

Development magic links are console-based (`src/lib/auth.ts`).

Production email delivery is not implemented.

Status:
DEFERRED

---

### Distributed rate limiting

Current rate limiting and translation-cost tracking are in-process memory
(`src/lib/ratelimit.ts`). Single-process only.

Redis or equivalent remains future infrastructure.

Status:
DEFERRED

---

### completedJobsCount

Column remains in the Prisma schema but is not accepted as trustworthy public
evidence. It is excluded from the trust score, public output, the trust-sort
ranking hint, and the Trust Passport.

It must remain unused publicly until real completed-Booking provenance exists.

Decision: D-004

Status:
INERT

---

### Quick replies

Quick replies remain hardcoded (`src/lib/data.ts`).

Status:
DEFERRED

---

### No dedicated linter

No linter is configured. `pnpm lint` is an alias for `tsc --noEmit`, which is
identical to `pnpm typecheck`. The project therefore has type checking but no
lint coverage, and the two documented commands are not independent checks.

CLAUDE.md and AGENTS.md present `pnpm lint` and `pnpm typecheck` as distinct
checks. That wording is inaccurate and is covered by the agent-instruction
duplication item below.

Status:
KNOWN

---

### CLAUDE.md / AGENTS.md duplication and drift

CLAUDE.md and AGENTS.md are near-duplicate agent instruction files. They have
already drifted from each other:

- completion wording: CLAUDE.md says "Preserve these invariants" while AGENTS.md
  says "The pre-3B stabilization pass is complete";
- rate-limit wording differs between the two;
- both present `pnpm lint` and `pnpm typecheck` as distinct checks, which is
  inaccurate;
- both carry concrete trust invariants that the higher-ranked
  ARCHITECTURAL_INVARIANTS.md states only in general terms.

Maintaining one ruleset in two files is a standing divergence generator.

Consolidation is deferred to later automation-pack integration. Neither file is
authorized for modification under the current task.

Tracked as an open decision in DECISIONS.md.

Status:
KNOWN

---

# Candidate Tooling

The following are ideas only. They are not planned, not scheduled, and not
approved. See ROADMAP.md, which likewise authorizes nothing.

---

### Browser / end-to-end testing

No browser automation currently protects real user flows.

Possible tooling: Playwright, axe.

Status:
CANDIDATE/UNCOMMITTED

---

### UI component workbench

No component workbench currently protects visual component states.

Possible tooling: Storybook.

Status:
CANDIDATE/UNCOMMITTED
