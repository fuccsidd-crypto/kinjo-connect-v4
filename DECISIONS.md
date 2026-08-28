# Architecture and Product Decisions

This file records decisions that future agents must not rediscover from scratch.

Presence here does not authorize new work. Only CURRENT_TASK.md authorizes work.

---

## D-001 — Translation is server-side

Status: ACCEPTED

Reason:
Secrets, authorization, privacy redaction, caching, cost control, and auditing must remain server-controlled.

---

## D-002 — Mock translation remains available

Status: ACCEPTED

Reason:
Kinjo development must not depend on Anthropic API credits.

---

## D-003 — Trust signals require provenance

Status: ACCEPTED

Reason:
Kinjo must not claim stronger evidence than it actually possesses.

---

## D-004 — completedJobsCount removed from active trust score

Status: ACCEPTED

Reason:
The existing value did not have proven completed-Booking provenance.

It may return only when backed by reliable platform activity.

---

## D-005 — Public provider moderation state is narrow

Status: ACCEPTED

Reason:
Internal states such as rejected/suspended should not be inferable through public provider output.

---

## D-006 — Public marketplace, authenticated messaging

Status: ACCEPTED

Reason:
Users should be able to discover the service before account creation while account-specific interaction remains protected.

---

# Pre-3B Carried Items

The Codex pre-3B stabilization review returned the verdict
CLEAN WITH EXPLICIT DEFERRALS.

The four decisions below record what that review carried forward:

- two accepted MEDIUM deferrals — D-007 / PRE3B-F4 and D-008 / PRE3B-F5;
- two recorded non-blocking OBSERVATION debts — D-009 / PRE3B-N1 and
  D-010 / PRE3B-N2.

These are not four formal deferrals. Only the two MEDIUM items are accepted
deferrals. The two OBSERVATION items are recorded, non-blocking debts carried
under the same owner approval and the same ending-condition discipline.

Review artifact: `reviews/2026-08-28-pre-3b-stabilization.md`
Review ID: PRE3B
Checkpoint: 447bbd3
Approved by: GitHub repository owner `fuccsidd-crypto`
Approval date: 2026-08-28
Approval scope: defer only under the recorded ending conditions

They are carried items, not defects. Each is a deliberate decision to leave a
known limitation in place because its trigger condition does not yet exist. Each
names the condition that ends it.

Operational tracking for all four also appears in KNOWN_DEBT.md.

A carried item is valid only while its ending condition remains unmet. When the
condition occurs, it lapses automatically — it does not require a new review to
become invalid.

---

## D-007 — Canonical user-pair locking deferred until a runtime Block writer exists

Status: DEFERRED WITH OWNER APPROVAL
Finding: PRE3B-F4
Severity: MEDIUM
Review artifact: `reviews/2026-08-28-pre-3b-stabilization.md`
Approved by: GitHub repository owner `fuccsidd-crypto`
Approval date: 2026-08-28
Checkpoint: 447bbd3

Decision:
Conversation creation continues to rely on transaction behavior rather than
canonical ordered user-pair locking.

Accepted risk:
No runtime writer currently creates `Block` rows during normal operation, so the
concurrent-write window is not reachable in practice. The accepted risk is that
the window becomes reachable the moment such a writer is introduced.

Ending condition:
Any runtime code path can write a `Block`. Canonical user-pair locking must land
before, or together with, that writer — not after it.

---

## D-008 — Public Vouch.id remains a non-opaque CUID

Status: DEFERRED WITH OWNER APPROVAL
Finding: PRE3B-F5
Severity: MEDIUM
Review artifact: `reviews/2026-08-28-pre-3b-stabilization.md`
Approved by: GitHub repository owner `fuccsidd-crypto`
Approval date: 2026-08-28
Checkpoint: 447bbd3

Decision:
Public vouch output continues to carry the internal `Vouch.id` rather than an
opaque public identifier.

Correction of record:
An earlier version of this decision stated that no public surface enumerates
vouches. That was incorrect. `serializePublicProviderProfile`
(`src/lib/providers/serializers.ts:116-119`) maps every public vouch to
`{ id, voucherDisplayName }`, so the identifier is **already publicly
serialized** on the unauthenticated provider profile. The deferral is retained
on corrected terms rather than on the original false premise.

Accepted risk:
- the exposed value is an opaque CUID (`prisma/schema.prisma`, `model Vouch`);
- no route currently accepts a `Vouch.id` as input;
- current impact is a correlation and future-IDOR surface, not an active IDOR.

Ending condition — whichever occurs first:
- before any route accepts `Vouch.id` as input;
- before public vouch APIs or serializers expand;
- when Phase 3B next modifies the public vouch representation.

Because Phase 3B is Review Provenance and touches vouch presentation, this
deferral is expected to lapse at the start of Phase 3B.

---

## D-009 — Blocked-conversation send-box UX recorded as an OBSERVATION

Status: OBSERVATION RECORDED WITH OWNER APPROVAL
Finding: PRE3B-N1
Severity: OBSERVATION
Review artifact: `reviews/2026-08-28-pre-3b-stabilization.md`
Approved by: GitHub repository owner `fuccsidd-crypto`
Approval date: 2026-08-28
Checkpoint: 447bbd3

Decision:
The message send box in a blocked conversation is not given dedicated UI
treatment. The server-side block guard remains authoritative.

Accepted risk:
Presentational only. Sends are refused server-side with a generic 403. Any UI
treatment risks revealing that a block — rather than some other condition — is
the cause, which D-005 and the block-guard invariant forbid.

Ending condition:
UI work is authorized for this surface. Any treatment must not disclose block
existence, direction, or actor.

---

## D-010 — Recency-based 500-provider trust-sort admission approximation recorded as an OBSERVATION

Status: OBSERVATION RECORDED WITH OWNER APPROVAL
Finding: PRE3B-N2
Severity: OBSERVATION
Review artifact: `reviews/2026-08-28-pre-3b-stabilization.md`
Approved by: GitHub repository owner `fuccsidd-crypto`
Approval date: 2026-08-28
Checkpoint: 447bbd3

Decision:
Trust-sort admits a recency-bounded window of 500 providers and ranks within
that window, rather than ranking the full provider set.

Accepted risk:
The approximation is not observable at current provider volume. Exact global
trust ranking would require either a materialized score column or a full-table
scan per request; neither is justified by present scale.

Ending condition:
Ends when the public provider count reaches 400, or before TRUST_SORT_SCAN_LIMIT
changes from 500.

At that point the window size, the ordering basis, or a persisted score must be
revisited.

---

## Open Decisions

Use this section for unresolved decisions.

Do not convert an open question into an architectural decision without explicit approval.

- Consolidation of CLAUDE.md and AGENTS.md. These two agent instruction files
  are near-duplicates and have already drifted. Consolidation is deferred to
  later automation-pack integration and is not authorized under the current
  task. Tracked in KNOWN_DEBT.md.
