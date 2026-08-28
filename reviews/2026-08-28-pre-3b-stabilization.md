# Adversarial Review Record — Pre-3B Trust/Safety Stabilization

Review ID: PRE3B
Reviewer: Codex (adversarial, read-only)
Review date: 2026-08-28

## Checkpoint

Accepted implementation checkpoint: `447bbd3`
(pre-3b: close residual F3 vouch-provenance gaps — homepage count + trust admission)

## Cycle History

Initial implementation: `0bc53d2` (not a repair cycle)

Repair cycles consumed: 2 of 3
- cycle 1 — `59df0d7` (pre-3b: repair trust/safety gaps from adversarial review)
- cycle 2 — `447bbd3` (pre-3b: close residual F3 vouch-provenance gaps)

One cycle remained unused. See REVIEW_CONTRACT.md.

## Final Verdict

**CLEAN WITH EXPLICIT DEFERRALS**

Zero unresolved CRITICAL findings.
Zero unresolved HIGH findings.

Four findings are carried forward under the owner approval recorded below:

- two accepted MEDIUM deferrals — PRE3B-F4 and PRE3B-F5;
- two recorded non-blocking OBSERVATION debts — PRE3B-N1 and PRE3B-N2.

They are not four formal deferrals.

## Owner Approval

Approved by: GitHub repository owner `fuccsidd-crypto`
Approval date: 2026-08-28
Approval scope: **Defer only under the recorded ending conditions below.**

The approval covers carrying these four findings — two as accepted MEDIUM
deferrals, two as recorded non-blocking OBSERVATION debts — and nothing else. It
does not approve any implementation work, does not extend to findings discovered
later, and lapses for any individual finding the moment that finding's ending
condition occurs.

## Carried Findings

---

### PRE3B-F4 — MEDIUM — Canonical user-pair locking before any runtime Block writer

Decision record: D-007

Finding:
Conversation creation relies on transaction behavior rather than canonical
ordered user-pair locking, leaving a theoretical concurrent-write window.

Accepted risk:
No runtime code path currently writes `Block` rows during normal operation, so
the window is not reachable in practice. The risk accepted is that the window
would become reachable the moment such a writer is introduced.

Ending condition:
Any runtime code path can write a `Block`. Canonical user-pair locking must land
before, or together with, that writer — never after it.

Status: DEFERRED WITH OWNER APPROVAL

---

### PRE3B-F5 — MEDIUM — Public opaque Vouch.id

Decision record: D-008

Finding:
Public vouch output carries the internal `Vouch.id` rather than an opaque
public identifier.

Correction to the original characterization:
An earlier record stated that no public surface enumerates vouches. That was
wrong. `serializePublicProviderProfile` (`src/lib/providers/serializers.ts:116-119`)
maps every public vouch to `{ id, voucherDisplayName }`, so the identifier is
already publicly serialized on the unauthenticated provider profile.

Accepted risk:
- the exposed value is an opaque CUID (`prisma/schema.prisma`, `model Vouch`);
- no route currently accepts a `Vouch.id` as input;
- current impact is a correlation and future-IDOR surface, not an active IDOR.

Ending condition — whichever occurs first:
- before any route accepts `Vouch.id` as input;
- before public vouch APIs or serializers expand;
- when Phase 3B next modifies the public vouch representation.

Status: DEFERRED WITH OWNER APPROVAL

---

### PRE3B-N1 — OBSERVATION — Blocked-conversation send-box UX

Decision record: D-009

Finding:
The message send box in a blocked conversation has no dedicated UI treatment.

Accepted risk:
Presentational only. The server-side block guard is authoritative: sends are
refused and a generic 403 is returned. Any UI treatment risks disclosing that a
block — rather than some other condition — is the cause, which the block-guard
invariant forbids.

Ending condition:
UI work is authorized for this surface. Any treatment must not disclose block
existence, direction, or actor.

Status: OBSERVATION RECORDED WITH OWNER APPROVAL

---

### PRE3B-N2 — OBSERVATION — Recency-based 500-provider trust-sort scan approximation

Decision record: D-010

Finding:
Trust-sort admits a recency-bounded window of 500 providers and ranks within
that window rather than ranking the full provider set.

Accepted risk:
Not observable at current provider volume. Exact global ranking would require a
materialized score column or a full-table scan per request; neither is justified
by present scale (ARCHITECTURAL_INVARIANTS.md invariant 27).

Ending condition:
Ends when the public provider count reaches 400, or before TRUST_SORT_SCAN_LIMIT
changes from 500.

At that point the window size, the ordering basis, or a persisted score must be
revisited.

Status: OBSERVATION RECORDED WITH OWNER APPROVAL

---

## Verified State at Approval

- tests: 217 passing / 18 files
- typecheck: clean (`tsc --noEmit`)
- `447bbd3` is an ancestor of `main`

## Amendments

2026-08-28 — PRE3B-F5 rationale corrected. The original wording claimed no
public surface enumerates vouches; source inspection showed the identifier is
already publicly serialized. The accepted risk and ending condition were
rewritten to describe the actual exposure. The deferral remains approved under
the corrected terms.
