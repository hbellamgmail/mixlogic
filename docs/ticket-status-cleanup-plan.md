# Ticket Status Cleanup Plan

> Staged cleanup plan for the ticket lifecycle model.
> This plan intentionally starts with documentation normalization before changing code behavior.

## Goal

Remove ambiguity around ticket `status`, `outcome`, `billingStatus`, and hold semantics so future development does not inherit mixed concepts from stale docs and examples.

## Phase 1: Documentation Normalization

This phase is the current starting point.

### Objectives
- Make one document the canonical lifecycle definition
- Remove contradictions between the canonical ticket model and older architecture examples
- Clarify the difference between:
  - physical lifecycle
  - exception outcome
  - billing disposition
  - order-level hold
  - ticket-level hold

### Deliverables
- [ticket-status-model.md](/Users/davidwen/Documents/git/dcop/docs/ticket-status-model.md)
  - current-state / pre-refactor reference
  - no longer silently competes with target-state design docs
- [adapter-design.ts](/Users/davidwen/Documents/git/dcop/docs/adapter-design.ts)
  - ticket shape updated so example types do not silently reintroduce stale lifecycle concepts
- [ticket-status-flow.drawio](/Users/davidwen/Documents/git/dcop/docs/ticket-status-flow.drawio)
  - visual reference for the pre-V1 layered model
  - should be refreshed after V1 contract approval
- [ticket-lifecycle-v1.md](/Users/davidwen/Documents/git/dcop/docs/ticket-lifecycle-v1.md)
  - target-state contract and scenario matrix for the next refactor

### Exit Criteria
- A future developer can read the docs and answer:
  - What does the current code mostly do today?
  - What is the approved V1 target model?
  - When should they use cancel vs returned vs rejected?
  - When should they use order hold?
  - How should billing be derived at the target state?

## Phase 2: Boundary Decisions

After docs are stable, make the remaining business boundary decisions explicit.

### Decisions to confirm
- Is `cancel` always limited to `scheduled` / `assigned`, or are there edge cases after loading that should still be modeled as cancellation?
- Is ticket-level hold required long term, or should order-level hold be the only first-class hold?
- What exact role boundary should exist between dispatch and billing for outcome changes, voids, and billing corrections?
- Which billing states count as “locked” for outcome editing?

### Expected output
- An approved V1 target contract in [ticket-lifecycle-v1.md](/Users/davidwen/Documents/git/dcop/docs/ticket-lifecycle-v1.md)
- No remaining unresolved language in the lifecycle rules

## Phase 3: Code Convergence

Once the lifecycle boundaries are approved, make code paths obey the documented model.

### Primary work items
- Restrict generic ticket updates from changing lifecycle fields directly
- Route all lifecycle changes through dedicated mutations
- Centralize transition, terminal, and billing derivation logic
- Align order sync, driver-hours logic, and batch-create behavior with the same rules
- Enforce role boundaries in API procedures

## Phase 4: Validation

### Required follow-up
- Add lifecycle tests around the invariants
- Audit existing data for rows that reflect old assumptions
- Review UI permissions and labels for consistency with the final model

## Immediate Next Step

Review and approve the V1 contract in [ticket-lifecycle-v1.md](/Users/davidwen/Documents/git/dcop/docs/ticket-lifecycle-v1.md), especially:
- cancel vs returned vs rejected
- order hold first-class / ticket hold deferred
- responsibility and billing derivation
- dispatcher vs billing ownership

Once approved, execute against:
- [ticket-lifecycle-v1-implementation.md](/Users/davidwen/Documents/git/dcop/docs/plans/ticket-lifecycle-v1-implementation.md)
