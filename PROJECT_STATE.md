# Kinjo Connect V4 — Project State

Last updated: 2026-08-28

This file records current factual implementation state.

It does not authorize work. Only CURRENT_TASK.md authorizes work.

## Current Milestone

Phase: Post-3A / Pre-3B

Status:
- Phase 3A complete
- Pre-3B trust/safety stabilization complete and accepted
- Phase 3B not started

## Repository State

### Live state — read from Git, never from this file

Current branch, current HEAD, and working-tree status are **live values**. They
change whenever a commit is made, including the commit that records this file.
This document does not assert them, because any assertion here would be false
immediately after the next commit.

Every task preflight must read them from Git directly:

```bash
git rev-parse --abbrev-ref HEAD    # current branch
git rev-parse --short HEAD         # current HEAD
git status --short                 # working tree
```

If a document ever appears to state a live HEAD or worktree status, Git wins.
This follows the Constitution's conflict rule: repository evidence determines
what currently exists.

### Durable checkpoints

These are fixed historical commits. They do not change as work proceeds.

| Checkpoint | Commit | Meaning |
|---|---|---|
| Accepted implementation | `447bbd3` | pre-3B trust/safety stabilization, accepted CLEAN WITH EXPLICIT DEFERRALS |
| main integration | `8bf4dc1` | point at which the accepted work was present on `main`, plus the project constitution |
| LF policy | `68777a6` | `.gitattributes` pinning repository text files to LF |

`447bbd3` is an ancestor of `8bf4dc1`. The accepted pre-3B implementation is on
`main`.

The `chore/cowork-orchestration-foundation` branch carries the `.gitattributes`
LF policy commit (`68777a6`) plus governance/orchestration documents. It
contains no application, test, schema, or dependency changes.

### Verified state at the pre-3B checkpoint

- tests: 217 passing / 18 files
- typecheck: clean (`tsc --noEmit`)

These were verified at the accepted checkpoint and are re-verified per task, not
assumed from this file.

## Current Health

Tests:
- 217 passing / 18 files (verified 2026-08-28)

Typecheck:
- clean (`tsc --noEmit`, verified 2026-08-28)

Lint:
- no dedicated linter exists; `pnpm lint` is an alias for `tsc --noEmit`
- see KNOWN_DEBT.md

Localhost:
- manually verified by project owner

## Completed Architecture

### Translation
- server-side translation
- PII redaction before provider call
- translation cache
- rate limiting (in-process memory)
- cost guardrail (in-process memory)
- audit logging
- mock provider as development default
- Anthropic optional

### Marketplace
- DB-backed provider marketplace
- provider profiles
- search/filter/sort
- public provider serialization
- public/private boundaries

### Messaging
- authenticated conversations
- provider conversation start
- message persistence
- translation UI

### Trust
- Trust Passport v0
- trust score v2
- completedJobsCount removed as active trust evidence
- public provider eligibility centralized on PUBLIC_PROVIDER_WHERE
- moderation state hidden from public payloads
- conversation block guard

## Current Implementation Facts

These are the current state of the implementation, not eternal invariants.
They may change by explicit decision. See DECISIONS.md.

- `TRUST_SCORE_VERSION = 2`
- v2 score inputs: verification (0 or 30) + vouches (0..30) + average rating
  (0..15), clamped to [0, 100]
- maximum attainable v2 score is 75
- trust-sort ranking hint uses vouch count
- public listing state is exposed only as `profileListing.status`
  (`approved` / `pending` / `not_approved`)
- `PUBLIC_PROVIDER_WHERE` = VERIFIED provider + ACTIVE backing user

## Current Review

Latest adversarial review:
- Codex pre-3B stabilization review

Verdict:
- CLEAN WITH EXPLICIT DEFERRALS

Repair cycles consumed:
- 2 of 3 (cycle 1 = 59df0d7, cycle 2 = 447bbd3), following the initial
  implementation 0bc53d2, which is not a repair cycle
- see REVIEW_CONTRACT.md

Review artifact:
- `reviews/2026-08-28-pre-3b-stabilization.md`

Approved by:
- GitHub repository owner `fuccsidd-crypto` on 2026-08-28
- scope: defer only under the recorded ending conditions

Carried items (not four formal deferrals):
- two accepted MEDIUM deferrals — PRE3B-F4 / D-007 and PRE3B-F5 / D-008;
- two recorded non-blocking OBSERVATION debts — PRE3B-N1 / D-009 and
  PRE3B-N2 / D-010.

All four are recorded in the review artifact, as D-007..D-010 in DECISIONS.md,
and in KNOWN_DEBT.md.

Note on D-008 / PRE3B-F5: the original rationale wrongly stated that no public
surface enumerates vouches. `Vouch.id` is in fact already publicly serialized
(`src/lib/providers/serializers.ts:116-119`). The deferral was corrected and
retained on accurate terms; it is expected to lapse at the start of Phase 3B.

## Known Documentation Debt

CLAUDE.md and AGENTS.md are near-duplicate agent instruction files that have
already drifted from each other. They are intentionally not edited under the
current task. See KNOWN_DEBT.md.

## Next Planned Milestone

Phase 3B — Review Provenance

Not started.

Do not begin until:
- governance/orchestration foundation validation completes
- the working tree is clean at that time, verified via `git status --short`
- owner approves an explicit Phase 3B task definition in CURRENT_TASK.md

Phase 3B is expected to lapse deferral D-008 / PRE3B-F5, because it modifies the
public vouch representation. That must be handled as part of the Phase 3B task
definition, not discovered during implementation.

## Human Verification Required

The project owner manually checks:
- localhost
- marketplace
- provider profile
- auth
- messaging
- translation
- visible trust behavior

Automated agents must not mark a milestone fully complete before this
verification. The human project owner remains final milestone authority.
