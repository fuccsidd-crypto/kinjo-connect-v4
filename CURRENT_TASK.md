# Current Task

## Title

Governance / orchestration foundation validation

## Status

IN_PROGRESS

## Objective

Establish and validate the governance and orchestration document set so that
project truth lives in the repository rather than in conversation memory.

This task covers documents only. It does not advance product implementation.

## Scope

The pre-3B trust/safety stabilization checkpoint (447bbd3) is already accepted
with verdict CLEAN WITH EXPLICIT DEFERRALS. It carried forward two accepted
MEDIUM deferrals (PRE3B-F4/F5) and two recorded non-blocking OBSERVATION debts
(PRE3B-N1/N2), recorded in DECISIONS.md and KNOWN_DEBT.md. Re-litigating that
review is out of scope.

## Authorized Files

Only these files may be modified under this task:

- ARCHITECTURAL_INVARIANTS.md
- CURRENT_TASK.md
- DECISIONS.md
- KNOWN_DEBT.md
- PROJECT_STATE.md
- REVIEW_CONTRACT.md
- ROADMAP.md
- PROJECT CONSTITUTION.md (filename self-reference correction and the
  authority-hierarchy entries for REVIEW_CONTRACT.md and KNOWN_DEBT.md only —
  no other constitutional principle may be rewritten)
- reviews/2026-08-28-pre-3b-stabilization.md

CLAUDE.md and AGENTS.md are explicitly NOT authorized under this task. Their
duplication and drift are recorded in KNOWN_DEBT.md for later automation-pack
integration.

## Authorized Work

- repository inspection
- validation of governance documents against Git evidence, tests, and source
- editing the authorized files above
- bounded commits on the current non-main branch after validation

## Forbidden Work

Do not:

- modify application or library source
- modify or add tests
- modify the Prisma schema or migrations
- add, remove, or upgrade dependencies
- modify translation behavior or providers
- modify trust architecture
- redesign or modify UI
- start Phase 3B or any roadmap item
- deploy

## Git Permissions

Claude Code may:
- stage the authorized files
- create bounded commits on the current non-main branch
  (`chore/cowork-orchestration-foundation`)

Claude Code must NOT:
- push
- merge
- rebase
- force-push
- rewrite history in any form
- commit directly to main

The human project owner owns push and merge.

## Exit Criteria

This task is complete when:

1. All governance documents match verified repository evidence.
2. The four carried pre-3B items — two accepted MEDIUM deferrals (PRE3B-F4/F5)
   and two recorded non-blocking OBSERVATION debts (PRE3B-N1/N2) — are recorded
   with finding ID, severity, accepted risk, named human owner, approval date,
   review-artifact reference, and ending condition.
3. No document authorizes Phase 3B, UI work, or any roadmap item.
4. Tests pass (217 / 18 files).
5. Typecheck passes.
6. Only the authorized files above appear in the commit.

### Post-commit verification

No governance document may assert its own resulting commit hash — a document
cannot contain the hash of the commit that creates it.

Verification is therefore performed **against Git after the commit**, not by
embedding the result in the commit:

```bash
git rev-parse --abbrev-ref HEAD    # expect chore/cowork-orchestration-foundation
git status --short                 # expect empty
git show --stat --name-only HEAD   # expect only the authorized files above
```

The task is verified when the branch is correct, the working tree is clean, and
the commit contains only authorized files. PROJECT_STATE.md records durable
checkpoints only and is not updated with the resulting HEAD.

After completion, CURRENT_TASK.md may be replaced with the next authorized task
definition, subject to owner approval.
