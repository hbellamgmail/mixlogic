# Ticket Lifecycle V1 Contract

> Canonical target-state contract for the next ticket lifecycle refactor.
> Use this document for new design and implementation work.
> The current codebase still reflects an older model in some places; this file defines the V1 direction.
> Implementation companion: [docs/plans/ticket-lifecycle-v1-implementation.md](/Users/davidwen/Documents/git/dcop/docs/plans/ticket-lifecycle-v1-implementation.md).

## Goal

Create a ticket lifecycle model that:
- covers the vast majority of ready-mix dispatch and plant workflows
- is simple enough for dispatchers and plant users to understand quickly
- keeps physical truth, exception truth, and financial truth separate
- leaves room for future extension without exploding the state machine

## Design Principles

1. Keep the operator-facing action set small.
2. Keep physical lifecycle separate from exception classification.
3. Keep billing logic separate from dispatch logic.
4. Use reason codes and quantities for detail instead of adding many top-level states.
5. Make order hold the primary business hold.
6. Defer ticket-level hold until there is proven workflow demand.

## Core Model

### 1. Operational Status (`status`)

Physical lifecycle only. This answers: "Where is the load physically right now?"

Allowed values:
- `scheduled`
- `assigned`
- `batching`
- `loaded`
- `in_transit`
- `at_site`
- `pouring`
- `washing`
- `returning`
- `at_plant`
- `completed`

`status` must never be used to represent cancellation, return classification, rejection, billing state, or hold.

### 2. Outcome Type (`outcomeType`)

Small exception bucket. This answers: "What kind of exception happened, if any?"

Allowed values:
- `null`: normal / no exception
- `cancelled`: dead load before material commitment
- `returned`: material existed, but the load did not complete as planned
- `rejected`: the load was refused on acceptance / QC / customer / site grounds

### 3. Responsibility (`responsibility`)

Commercial responsibility bucket. This answers: "Who should absorb the impact of the exception?"

Allowed values:
- `none`
- `producer`
- `customer`
- `disputed`

Rules:
- `responsibility = none` for normal flow and pre-dispatch cancellation
- `responsibility` is required for `returned` and `rejected`
- `responsibility` should not change physical `status`

### 4. Billing Status (`billingStatus`)

Financial workflow state. This answers: "What should billing do with this ticket?"

Allowed values:
- `unbilled`
- `ready_to_bill`
- `billed`
- `partially_billed`
- `credit_issued`
- `not_billable`
- `write_off`
- `review_required`

### 5. Hold Model

V1 recommendation:
- **Order hold** is first-class
- **Ticket hold** is deferred

Use order hold for:
- site not ready for the whole order
- customer-wide stop
- credit stop
- weather stop
- any business reason that should pause remaining loads on the order

Do not invest in a first-class ticket hold workflow in V1.

## Operator-Facing Actions

The operator-facing action set should stay small:

| Action | When to use it | Primary fields affected |
|--------|----------------|-------------------------|
| `Hold Order` | Pause the whole order | order `heldAt`, `holdReason` |
| `Resume Order` | Resume the whole order | clears order hold |
| `Cancel Ticket` | Dead load before material commitment | `outcomeType = cancelled`, `responsibility = none` |
| `Mark Returned` | Material existed but delivery did not complete as planned | `outcomeType = returned`, `responsibility = producer/customer/disputed` |
| `Mark Rejected` | Load was refused on acceptance / QC / customer / site grounds | `outcomeType = rejected`, `responsibility = producer/customer/disputed` |
| `Complete Ticket` | Physical cycle completed normally | `status = completed` |
| `Void Ticket` | Retroactive billing correction on a terminal ticket | `voidedAt`, `billingStatus = not_billable` |

## Action Selection Guide

Use this guide to keep operator decisions consistent:

| Situation | Use |
|----------|-----|
| Whole job should stop | `Hold Order` |
| Single load is dead before concrete is committed | `Cancel Ticket` |
| Concrete exists, but the load did not complete as planned | `Mark Returned` |
| Customer / site / QC refused the load | `Mark Rejected` |
| The load delivered normally | normal lifecycle transition to `completed` |
| Finance needs to erase a terminal ticket from billing | `Void Ticket` |

## Boundary Rules

### Cancel

V1 rule:
- allowed only while ticket is `scheduled` or `assigned`
- means the load is dead before material commitment
- releases the truck assignment if one exists

This is a product policy for V1, not a claim that every operator in the industry uses the exact same language.

### Returned

Use `returned` when:
- concrete was batched or otherwise materially committed
- the ticket did not complete as intended
- the concrete or undelivered remainder is coming back, being reclaimed, or otherwise treated as returned material

Typical examples:
- load batched, then customer cancels
- truck turned around en route
- site not ready, no discharge
- access blocked, no discharge
- duplicate load sent and brought back
- plant issue after batching

### Rejected

Use `rejected` when:
- the load was refused on acceptance
- the issue is about QC / mix / customer acceptance / condition of delivered concrete

Typical examples:
- wrong mix at site
- slump out of spec
- temperature out of spec
- partial pour, then remainder refused

### Returned vs Rejected

Practical dispatcher rule:
- if the story is "the load never really got accepted as delivery" -> `returned`
- if the story is "the load was refused on acceptance or QC grounds" -> `rejected`

This is intentionally simple. Reason codes and notes can carry the nuance.

## Billing Derivation

Recommended V1 derivation:

| `outcomeType` | `responsibility` | Billing result |
|---------------|------------------|----------------|
| `null` and normal completion | `none` | `ready_to_bill` |
| `cancelled` | `none` | `not_billable` |
| `returned` | `producer` | `not_billable` |
| `returned` | `customer` | `ready_to_bill` |
| `returned` | `disputed` | `review_required` |
| `rejected` | `producer` | `not_billable` |
| `rejected` | `customer` | `ready_to_bill` |
| `rejected` | `disputed` | `review_required` |
| any terminal ticket with void | any | `not_billable` |

## Billing Lock

Recommended V1 behavior:
- outcome edits allowed in:
  - `unbilled`
  - `ready_to_bill`
  - `review_required`
- outcome edits locked in:
  - `billed`
  - `partially_billed`
  - `credit_issued`
  - `write_off`

Longer-term, this should likely become a separate billing-finalization flag instead of relying only on `billingStatus`.

## Scenario Matrix

| Scenario | Dispatcher action | `status` at exception | `outcomeType` | `responsibility` | Billing result | Physical / quantity note |
|----------|-------------------|-----------------------|---------------|------------------|----------------|--------------------------|
| Normal delivery | No exception action | `completed` | `null` | `none` | `ready_to_bill` | normal delivered quantity |
| Short load accepted | No exception action | `completed` | `null` | `none` | `ready_to_bill` | use `quantityDischarged`, `isShortLoad` |
| Overtime / wait-time delivery | No exception action | `completed` | `null` | `none` | `ready_to_bill` | fees live outside exception type |
| Customer cancels before dispatch | `Cancel Ticket` | `scheduled` | `cancelled` | `none` | `not_billable` | truck never committed |
| Customer cancels after assignment, before batch | `Cancel Ticket` | `assigned` | `cancelled` | `none` | `not_billable` | release truck assignment |
| Batched load cancelled before departure | `Mark Returned` | `loaded` | `returned` | `customer` or `producer` | derived from responsibility | material already existed |
| Truck turned around en route | `Mark Returned` | `in_transit` | `returned` | `customer` / `producer` / `disputed` | derived from responsibility | no accepted delivery |
| Site not ready, no discharge | `Mark Returned` | `at_site` | `returned` | `customer` | `ready_to_bill` | quantity usually returns |
| Access blocked, no discharge | `Mark Returned` | `at_site` | `returned` | `customer` or `disputed` | derived from responsibility | quantity usually returns |
| Weather stop after dispatch, no discharge | `Mark Returned` | `in_transit` or `at_site` | `returned` | `customer` or `disputed` | derived from responsibility | no accepted delivery |
| Plant / mix issue after batching | `Mark Returned` | `loaded` or `in_transit` | `returned` | `producer` | `not_billable` | material committed, not accepted |
| Duplicate load sent and brought back | `Mark Returned` | `in_transit` or `at_site` | `returned` | `producer` | `not_billable` | operational error, not accepted delivery |
| Wrong mix discovered at site before pour | `Mark Rejected` | `at_site` | `rejected` | `producer` | `not_billable` | refused on acceptance grounds |
| Slump / QC failure at site | `Mark Rejected` | `at_site` or `pouring` | `rejected` | `producer` or `disputed` | derived from responsibility | quality-driven refusal |
| Partial pour, remainder refused | `Mark Rejected` | `pouring` or `returning` | `rejected` | `producer` / `customer` / `disputed` | derived from responsibility | delivered quantity and returned quantity both matter |
| Drum time exceeded and site refuses load | `Mark Rejected` | `at_site` | `rejected` | `producer` or `disputed` | derived from responsibility | acceptance failure |
| Delivered normally but later goodwill credit | No exception change | `completed` | `null` | `none` | `credit_issued` | financial correction only |
| Terminal billing error / duplicate billing row | `Void Ticket` | terminal | unchanged | unchanged | `not_billable` | finance-only correction |

## Reason Codes and Detail Fields

Keep reason detail below the top-level outcome model.

Recommended detail structure:
- `outcomeReasonCode`
- `outcomeNotes`
- `returnReason`
- `returnDisposition`
- `quantityDischarged`
- `quantityReturned`

This is where operator nuance should live. Do not solve nuance by adding many more top-level outcome states unless repeated production use proves it is necessary.

## V1 Non-Goals

V1 should not try to solve:
- every possible operator-specific label as a first-class state
- ticket-level hold workflow complexity
- a perfect universal accounting model for every operator

The point of V1 is a stable operator mental model that can be extended later.

## Extension Path

If V1 proves too coarse, the preferred order of extension is:
1. add richer reason codes
2. add better return / rejection detail fields
3. add more explicit financial-finalization fields
4. only then consider a new top-level outcome bucket such as `aborted`

Do not expand the top-level state machine first.
