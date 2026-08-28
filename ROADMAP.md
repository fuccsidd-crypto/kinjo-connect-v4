# Kinjo Connect V4 Roadmap

This document contains planned and candidate work.

Presence in this document does NOT authorize implementation.

Only CURRENT_TASK.md authorizes implementation.

This applies to every section below without exception, including items with a
phase number. A phase number expresses ordering, not approval.

## Completed

### Pre-3B trust/safety stabilization

Status:
COMPLETE

Accepted 2026-08-28 at checkpoint 447bbd3.

Codex verdict: CLEAN WITH EXPLICIT DEFERRALS.

Two accepted MEDIUM deferrals (PRE3B-F4/F5) and two recorded non-blocking
OBSERVATION debts (PRE3B-N1/N2), recorded as D-007..D-010 in DECISIONS.md, with
operational tracking in KNOWN_DEBT.md.

---

## Current

### Governance / orchestration foundation validation

Status:
IN PROGRESS

See CURRENT_TASK.md. Documents only; no product implementation.

---

## Next

### Phase 3B — Review Provenance

Goal:
Make the origin and evidentiary strength of reviews explicit.

Exact scope:
TO BE DEFINED. Requires an owner-approved task definition in CURRENT_TASK.md
before any work begins.

Status:
NOT STARTED

---

### Phase 3C — To be determined

Scope not yet defined. Sequenced after 3B so that review provenance semantics
are settled before dependent work is specified.

Status:
NOT DEFINED

---

### Phase 3D — Major UI work

Sequenced after Phase 3B and Phase 3C.

Rationale for the ordering: UI is part of the trust system. Presenting trust
evidence before its provenance semantics are settled risks displaying claims
more strongly than the system can prove. UI work therefore follows, rather than
precedes, review provenance.

Status:
NOT DEFINED

---

## Candidate Backlog — UI Platform

The following is an **uncommitted candidate backlog**.

These are ideas under consideration. They are not planned, not scheduled, and
not approved. Nothing here is a commitment, and listing order is not a sequence
decision. Each would require its own owner-approved task definition, and would
fall under Phase 3D at the earliest.

- UI foundation: shadcn/ui, Kinjo design tokens, accessible interaction
  primitives
- Interface localization: next-intl
- Component workbench: Storybook, accessibility checks
- User-flow testing: Playwright, axe
- Motion: Motion for React
- Pilot observability: Sentry, PostHog
- CI quality: Lighthouse CI

Tooling candidates in this list are also tracked in KNOWN_DEBT.md with status
CANDIDATE/UNCOMMITTED. They introduce dependencies, and several introduce
external services or cost, so each is subject to invariants 26 and 27 in
ARCHITECTURAL_INVARIANTS.md.

---

## Later Product Systems

Long-horizon product ideas are not recorded in this file yet.

Any future intake of product ideas requires dependency analysis first, and must
be an owner-approved task rather than an incidental edit. This file does not
instruct any agent to perform that intake.

Per PROJECT CONSTITUTION.md §51, the original V4 directives are not a feature
backlog: they mix permanent invariants, verification items, deferred epics,
historical decisions, and superseded instructions. They must never be read as a
numbered implementation list.

When product ideas are eventually recorded here, each should carry:

Category:
Dependency:
Priority:
Risk:
Estimated phase:
Acceptance criteria:
Status:

Do not implement roadmap items directly from this file.
