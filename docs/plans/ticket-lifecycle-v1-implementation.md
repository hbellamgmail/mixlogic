# Ticket Lifecycle V1 Implementation Plan

## Goal

Move the ticket lifecycle from the current outcome model to the approved V1 contract so dispatchers see a simpler, more industry-practical workflow: physical `status`, `outcomeType`, `responsibility`, order hold as the primary hold, and billing derived from business responsibility instead of being encoded inside outcome values.

## Scope

- `packages/types`
  - [entities.ts](/Users/davidwen/Documents/git/dcop/packages/types/src/entities.ts)
  - [ticket-schemas.ts](/Users/davidwen/Documents/git/dcop/packages/types/src/ticket-schemas.ts)
  - [view-models.ts](/Users/davidwen/Documents/git/dcop/packages/types/src/view-models.ts)
  - [load-plan.ts](/Users/davidwen/Documents/git/dcop/packages/types/src/load-plan.ts)
- `packages/db`
  - [schema/core.ts](/Users/davidwen/Documents/git/dcop/packages/db/src/schema/core.ts)
  - [repositories/ticket-config.ts](/Users/davidwen/Documents/git/dcop/packages/db/src/repositories/ticket-config.ts)
  - new migration file for V1 lifecycle columns and backfill
- `apps/api`
  - [lib/ticket-state-machine.ts](/Users/davidwen/Documents/git/dcop/apps/api/src/lib/ticket-state-machine.ts)
  - [lib/sync-order-status.ts](/Users/davidwen/Documents/git/dcop/apps/api/src/lib/sync-order-status.ts)
  - [routers/ticket.ts](/Users/davidwen/Documents/git/dcop/apps/api/src/routers/ticket.ts)
- `apps/web`
  - [hooks/use-ticket-detail.ts](/Users/davidwen/Documents/git/dcop/apps/web/src/hooks/use-ticket-detail.ts)
  - [hooks/use-tickets.ts](/Users/davidwen/Documents/git/dcop/apps/web/src/hooks/use-tickets.ts)
  - [lib/ticket-utils.ts](/Users/davidwen/Documents/git/dcop/apps/web/src/lib/ticket-utils.ts)
  - [lib/status-maps.ts](/Users/davidwen/Documents/git/dcop/apps/web/src/lib/status-maps.ts)
  - [pages/dispatch/components/ticket-outcome-actions.tsx](/Users/davidwen/Documents/git/dcop/apps/web/src/pages/dispatch/components/ticket-outcome-actions.tsx)
  - [pages/tickets/ticket-detail-page.tsx](/Users/davidwen/Documents/git/dcop/apps/web/src/pages/tickets/ticket-detail-page.tsx)
  - [pages/tickets/components/active-tickets-table.tsx](/Users/davidwen/Documents/git/dcop/apps/web/src/pages/tickets/components/active-tickets-table.tsx)
  - [pages/tickets/components/ticket-returns-tab.tsx](/Users/davidwen/Documents/git/dcop/apps/web/src/pages/tickets/components/ticket-returns-tab.tsx)
- contracts that change
  - legacy ticket outcome enum -> `outcomeType` + `responsibility`
  - reject/cancel mutations -> `cancelTicket`, `markReturned`, `markRejected`
  - ticket hold -> not actively surfaced in V1 UI
- harness / eval impact
  - no direct copilot rule change in phase 1
  - if copilot or mock scenarios consume ticket exception fields, align them to the V1 contract

## Target Model

Approved target is [ticket-lifecycle-v1.md](/Users/davidwen/Documents/git/dcop/docs/ticket-lifecycle-v1.md).

Implementation should converge on:
- `status`: physical lifecycle only
- `outcomeType`: `null | cancelled | returned | rejected`
- `responsibility`: `none | producer | customer | disputed`
- `billingStatus`: derived financial workflow state
- `order hold`: first-class
- `ticket hold`: deferred from operator-facing workflow

## Field Migration Map

Current -> V1:

| Current field(s) | V1 field(s) | Migration rule |
|------------------|-------------|----------------|
| `outcome = null` | `outcomeType = null`, `responsibility = none` | default for normal flow |
| `outcome = cancelled` | `outcomeType = cancelled`, `responsibility = none` | direct map |
| `outcome = rejected_not_billable` | `outcomeType = rejected`, `responsibility = producer` | direct map |
| `outcome = rejected_billable` | `outcomeType = rejected`, `responsibility = customer` | direct map |
| `outcome = rejected_disputed` | `outcomeType = rejected`, `responsibility = disputed` | direct map |
| `heldAt` on ticket | remove from the ticket model | order hold remains the supported hold concept |

Important limitation:
- historical data does **not** reliably distinguish `returned` from `rejected`
- therefore old rows should backfill safely to `cancelled` / `rejected`, but `returned` should mostly be a forward-looking concept unless reliable signals exist

## Rollout Strategy

Use an additive migration first, then move behavior, then remove obsolete paths. The final pre-launch cleanup removes the obsolete ticket fields entirely.

### Phase 0: Contract Freeze

Precondition:
- [ticket-lifecycle-v1.md](/Users/davidwen/Documents/git/dcop/docs/ticket-lifecycle-v1.md) is the approved product contract

No code changes beyond documentation references.

### Phase 1: Additive Type and Schema Changes

Safe first change:
- add `outcomeType` column
- add `responsibility` column
- keep existing `outcome` column temporarily
- add new TS types and Zod schemas while preserving compatibility exports

Files:
- [packages/db/src/schema/core.ts](/Users/davidwen/Documents/git/dcop/packages/db/src/schema/core.ts)
- new DB migration
- [packages/types/src/entities.ts](/Users/davidwen/Documents/git/dcop/packages/types/src/entities.ts)
- [packages/types/src/ticket-schemas.ts](/Users/davidwen/Documents/git/dcop/packages/types/src/ticket-schemas.ts)
- [packages/types/src/view-models.ts](/Users/davidwen/Documents/git/dcop/packages/types/src/view-models.ts)

Verification:
- migration applies cleanly
- typecheck passes
- old code still compiles using compatibility fields

### Phase 2: Backfill and Compatibility Mapping

Add a migration/backfill that maps old `outcome` values into new V1 fields.

Backfill rules:
- `cancelled` -> `outcomeType = cancelled`, `responsibility = none`
- `rejected_not_billable` -> `rejected`, `producer`
- `rejected_billable` -> `rejected`, `customer`
- `rejected_disputed` -> `rejected`, `disputed`
- `null` -> `outcomeType = null`, `responsibility = none`

Do **not** try to bulk infer `returned` from historical rows unless there is trustworthy signal.

Files:
- DB migration
- possibly repository mapper updates in [packages/db/src/repositories/ticket-config.ts](/Users/davidwen/Documents/git/dcop/packages/db/src/repositories/ticket-config.ts)

Verification:
- sample rows map as expected
- list/detail queries return both old and new fields correctly during the transition period

### Phase 3: Lifecycle Engine Refactor

Refactor backend logic to derive behavior from `outcomeType + responsibility`, not from the old outcome enum.

Core work:
- replace current billing derivation with V1 derivation
- replace `isTicketTerminal` checks to use `outcomeType === cancelled`
- centralize action permission checks
- keep old outcome field updated temporarily for compatibility if needed

Files:
- [apps/api/src/lib/ticket-state-machine.ts](/Users/davidwen/Documents/git/dcop/apps/api/src/lib/ticket-state-machine.ts)
- [apps/api/src/lib/sync-order-status.ts](/Users/davidwen/Documents/git/dcop/apps/api/src/lib/sync-order-status.ts)
- [packages/types/src/load-plan.ts](/Users/davidwen/Documents/git/dcop/packages/types/src/load-plan.ts)

Verification:
- billing derivation tests for all `outcomeType + responsibility` combinations
- order sync still behaves correctly for cancelled vs active vs completed tickets

### Phase 4: API Mutation Refactor

Introduce the V1 operator action model.

Target mutations:
- `cancel`
  - limited to `scheduled` / `assigned`
  - writes `outcomeType = cancelled`, `responsibility = none`
- `markReturned`
  - allowed after material commitment / post-dispatch scenarios
  - writes `outcomeType = returned`, `responsibility = producer/customer/disputed`
- `markRejected`
  - allowed on acceptance / QC refusal scenarios
  - writes `outcomeType = rejected`, `responsibility = producer/customer/disputed`
- `void`
  - unchanged in concept, but billing derivation should use V1 fields

Compatibility strategy:
- remove direct lifecycle writes from generic `ticket.update`
- remove legacy `reject` and `updateOutcome` routes before launch so dispatcher-facing APIs use only V1 actions

Files:
- [apps/api/src/routers/ticket.ts](/Users/davidwen/Documents/git/dcop/apps/api/src/routers/ticket.ts)

Verification:
- API tests for action/status eligibility
- truck release behavior on cancel
- no unintended order sync regressions

### Phase 5: UI Action and Label Cleanup

Update UI to match operator-facing V1 language.

Changes:
- replace “Reject (Billable/Not Billable/Disputed)” UI with:
  - `Mark Returned`
  - `Mark Rejected`
  - responsibility selection
- keep `Cancel Ticket` only in pre-dispatch states
- remove or hide ticket-hold workflow from the main V1 UX
- display `outcomeType` and `responsibility` separately
- preserve billing badge as a separate display concept

Files:
- [apps/web/src/hooks/use-ticket-detail.ts](/Users/davidwen/Documents/git/dcop/apps/web/src/hooks/use-ticket-detail.ts)
- [apps/web/src/hooks/use-tickets.ts](/Users/davidwen/Documents/git/dcop/apps/web/src/hooks/use-tickets.ts)
- [apps/web/src/lib/ticket-utils.ts](/Users/davidwen/Documents/git/dcop/apps/web/src/lib/ticket-utils.ts)
- [apps/web/src/lib/status-maps.ts](/Users/davidwen/Documents/git/dcop/apps/web/src/lib/status-maps.ts)
- [apps/web/src/pages/dispatch/components/ticket-outcome-actions.tsx](/Users/davidwen/Documents/git/dcop/apps/web/src/pages/dispatch/components/ticket-outcome-actions.tsx)
- [apps/web/src/pages/tickets/ticket-detail-page.tsx](/Users/davidwen/Documents/git/dcop/apps/web/src/pages/tickets/ticket-detail-page.tsx)
- [apps/web/src/pages/tickets/components/active-tickets-table.tsx](/Users/davidwen/Documents/git/dcop/apps/web/src/pages/tickets/components/active-tickets-table.tsx)
- [apps/web/src/pages/tickets/components/ticket-returns-tab.tsx](/Users/davidwen/Documents/git/dcop/apps/web/src/pages/tickets/components/ticket-returns-tab.tsx)

Verification:
- dispatcher actions are understandable without internal billing vocabulary
- no ticket-hold primary CTA remains in V1 workflow
- design check passes if styling changes are made

### Phase 6: Compatibility Cleanup

Completed in the pre-launch cleanup pass:
- stop live mutations from backfilling legacy ticket exception columns
- remove old ticket `outcome` reads from app code
- remove ticket-level `heldAt` from the active ticket model
- add [0026_drop_ticket_legacy_exception_fields.sql](/Users/davidwen/Documents/git/dcop/packages/db/migrations/0026_drop_ticket_legacy_exception_fields.sql) to drop the old ticket columns
- refresh [ticket-status-flow.drawio](/Users/davidwen/Documents/git/dcop/docs/ticket-status-flow.drawio) to reflect V1

## Specific Design Decisions to Implement

### Temporary Billing Boundary

Until a dedicated billing role exists in tenant membership:
- gate `void` behind `admin`
- gate `updateBillingStatus` behind `admin`
- treat this as a temporary finance boundary for pre-launch use

### Cancel Boundary

Implement as:
- allowed only in `scheduled` and `assigned`
- disallowed once batching/loading or later execution begins

### Returned Boundary

Implement as:
- used when material existed but delivery did not complete as planned
- typically allowed in `loaded`, `in_transit`, `at_site`, `pouring`, `washing`, `returning`, and possibly `completed` for retrospective correction if still billing-editable

### Rejected Boundary

Implement as:
- used when the load was refused on acceptance / QC / customer acceptance grounds
- typically allowed in `at_site`, `pouring`, `washing`, `returning`, and possibly `completed` for retrospective correction if still billing-editable

### Ticket Hold

V1 implementation recommendation:
- do not remove the DB column immediately
- remove it from primary UI flows
- stop expanding business logic around it and remove active ticket hold/resume routes before launch
- keep order hold as the real first-class hold

### Billing Lock

Implement lock on:
- `billed`
- `partially_billed`
- `credit_issued`
- `write_off`

Allow edits in:
- `unbilled`
- `ready_to_bill`
- `review_required`

## Downstream Touchpoints That Must Be Reviewed

- order status rollup in [apps/api/src/lib/sync-order-status.ts](/Users/davidwen/Documents/git/dcop/apps/api/src/lib/sync-order-status.ts)
- load-plan treatment of cancelled / redispatchable loads in [packages/types/src/load-plan.ts](/Users/davidwen/Documents/git/dcop/packages/types/src/load-plan.ts)
- driver-hours filtering in [packages/db/src/repositories/ticket-config.ts](/Users/davidwen/Documents/git/dcop/packages/db/src/repositories/ticket-config.ts)
- ticket detail and list mappers in:
  - [apps/web/src/hooks/use-ticket-detail.ts](/Users/davidwen/Documents/git/dcop/apps/web/src/hooks/use-ticket-detail.ts)
  - [apps/web/src/hooks/use-tickets.ts](/Users/davidwen/Documents/git/dcop/apps/web/src/hooks/use-tickets.ts)
- ticket permissions and CTA logic in [apps/web/src/lib/ticket-utils.ts](/Users/davidwen/Documents/git/dcop/apps/web/src/lib/ticket-utils.ts)

## Testing Plan

Add or update tests for:
- cancel before dispatch
- cancel blocked after material commitment
- returned with producer responsibility -> `not_billable`
- returned with customer responsibility -> `ready_to_bill`
- rejected with disputed responsibility -> `review_required`
- cancelled ticket releases truck
- order hold blocks remaining-load dispatch
- void forces `not_billable`
- billing lock prevents post-finalization edits
- load-plan redispatch treatment for cancelled loads

If compatibility period keeps old and new fields together, add tests that confirm both representations stay in sync until legacy removal.

## Risks

- historical rows cannot reliably infer `returned` vs `rejected`
- UI churn may confuse operators if old terms and new terms coexist too long
- generic `ticket.update` currently bypasses lifecycle rules and must be constrained carefully
- ticket-hold behavior exists in multiple UI surfaces and can be easy to miss during cleanup

## Recommended PR Sequence

1. Additive types/schema + backfill columns
2. Lifecycle engine and billing derivation
3. API mutation refactor
4. Web UI action refactor
5. Compatibility cleanup + diagram refresh

## Exit Criteria

- `pnpm typecheck`
- `pnpm build`
- targeted API and UI lifecycle tests pass
- migration/backfill verified on representative ticket rows
- operator-facing UI uses `Cancel Ticket`, `Mark Returned`, `Mark Rejected`, `Void Ticket`, and order hold consistently
