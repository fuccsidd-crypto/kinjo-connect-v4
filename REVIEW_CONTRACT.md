# Adversarial Review Contract

## Purpose

Claude Code constructs.

Codex attempts to falsify the implementation.

The reviewer is not asked whether the implementation "looks good."

The reviewer asks whether it is wrong, unsafe, inconsistent, incomplete, misleading, or unnecessarily complex.

## Authority of This Document

This document defines **procedure, not permission**.

It governs how a review is conducted, how findings are resolved, and when a task
may close. It cannot override PROJECT CONSTITUTION.md, ARCHITECTURAL_INVARIANTS.md,
DECISIONS.md, or CURRENT_TASK.md.

Satisfying this contract never authorizes work that CURRENT_TASK.md does not
authorize.

## Codex Default Mode

READ ONLY.

Codex must not edit implementation code during adversarial review unless explicitly authorized.

## Review Inputs

Codex should receive:

- PROJECT CONSTITUTION.md
- ARCHITECTURAL_INVARIANTS.md
- DECISIONS.md
- CURRENT_TASK.md
- AGENTS.md
- relevant Git diff
- relevant source
- relevant tests

The constitution and DECISIONS.md are included because they outrank the
task-level documents. A reviewer without them cannot tell an accepted decision
apart from an undiscovered defect.

Claude Code's self-evaluation should NOT be treated as evidence that implementation is correct.

## Severity

CRITICAL
- security/privacy corruption
- destructive data behavior
- severe authorization bypass
- major architectural invariant violation

HIGH
- important correctness defect
- meaningful trust/privacy problem
- major regression
- implementation should not be built upon

MEDIUM
- real defect or architectural debt worth correcting before nearby dependent work

LOW
- minor correctness/maintainability concern

OBSERVATION
- improvement idea, praise, or non-blocking concern

## Resolution

Claude Code must respond to CRITICAL/HIGH/MEDIUM findings with one of:

FIXED
or
REBUTTED WITH EVIDENCE
or
DEFERRED WITH OWNER APPROVAL

### The Deferral Gate

DEFERRED WITH OWNER APPROVAL is the narrowest of the three responses, not the
easiest. A deferral is valid only when **every** field below is recorded:

1. **Finding ID and severity** — the originating finding, identified so the
   deferral can be traced back to the review that raised it.
2. **Accepted risk** — what specifically is being accepted, stated concretely
   enough to be falsified. Not "low impact"; what the impact is and why it is
   currently bounded.
3. **Named human owner** — the human who accepted the risk, identified.
4. **Approval date.**
5. **Repository review-artifact reference** — a committed file under `reviews/`
   recording the review, the verdict, and the approval. A deferral with no
   review artifact in the repository is not approved.
6. **Explicit ending condition** — the observable condition that ends the
   deferral, written so that its occurrence is checkable rather than a matter of
   judgment.

Plus a matching DECISIONS.md decision record and KNOWN_DEBT.md inventory entry.

A response missing any field is not a deferral. It is an unresolved finding.

### Agents May Not Approve Their Own Deferrals

The human owner is the only party who can accept a risk.

An agent may **propose** a deferral, and must present the accepted risk and
ending condition when it does. An agent may **record** an approval the owner has
given. An agent may not grant one.

Specifically, an agent must not:

- write an approval field naming itself, "the agent", or no one;
- treat the absence of owner objection as approval;
- treat its own creation of a DECISIONS.md and KNOWN_DEBT.md pair as sufficient —
  authoring both records is not approval, it is paperwork;
- re-approve a lapsed deferral;
- widen an existing deferral's scope or soften its ending condition.

A deferral is not permanent. It lapses automatically when its ending condition
occurs, without requiring a new review to invalidate it. Once lapsed, the
finding is unresolved again at its original severity, and the loop limit and
completion rules apply to it as they did originally.

A reviewer finding is not automatically correct.

Claude must not blindly implement reviewer suggestions.

## Loop Limit

A repair/re-review cycle is one round of: findings issued, repairs made,
re-review performed.

The initial implementation is not a repair cycle. Counting starts at the first
review.

Maximum repair/re-review cycles per task: **3**

After 3 cycles with unresolved HIGH or CRITICAL findings:

STOP.

Escalate to:
- project owner
- ChatGPT Work / GPT-5.6 Sol

Do not begin a fourth cycle. The counter belongs to the task and does not reset
because a document was updated or a session ended.

## Cycle Ledger

### Pre-3B trust/safety stabilization

Initial implementation: 0bc53d2 (not a repair cycle)

Repair cycles consumed: **2 of 3**
- cycle 1 — 59df0d7 (pre-3b: repair trust/safety gaps from adversarial review)
- cycle 2 — 447bbd3 (pre-3b: close residual F3 vouch-provenance gaps)

Final verdict: CLEAN WITH EXPLICIT DEFERRALS

Two accepted MEDIUM deferrals (PRE3B-F4/F5) and two recorded non-blocking
OBSERVATION debts (PRE3B-N1/N2); recorded as D-007..D-010 in DECISIONS.md.

Review artifact: `reviews/2026-08-28-pre-3b-stabilization.md`
Approved by: GitHub repository owner `fuccsidd-crypto` on 2026-08-28

Task closed. One cycle remained unused.

## Completion

A task cannot be considered complete until:

- zero unresolved CRITICAL findings
- zero unresolved HIGH findings
- every MEDIUM finding is FIXED, REBUTTED, or DEFERRED with owner approval
- tests pass
- typecheck passes
- Git checkpoint exists
- human localhost verification passes
