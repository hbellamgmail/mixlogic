# Ticket Status Model

> Design reference for the three-layer ticket status system in dcop.
> This document captures the canonical definitions — code and schema must match.

## Overview

A ticket has three independent status layers:

| Layer | Column | Purpose | Who sets it |
|-------|--------|---------|-------------|
| **Operational status** | `status` | Physical truck lifecycle (11 values) | System (auto on transition) |
| **Outcome** | `outcome` | What went wrong, if anything (4 values + null) | Dispatcher (cancel/reject) |
| **Billing status** | `billingStatus` | Financial state (8 values, auto-derived) | System (auto) → Billing clerk (corrections) |

Plus independent flags: `heldAt` (pause), `voidedAt` (billing clerk retroactive action).

### Key principle

Operational status tracks **where the truck physically is**. "Cancelled" is not a location — it's an outcome. A ticket at `loaded` status that gets cancelled stays at `loaded` with `outcome = "cancelled"`.

---

## 1. Operational Status (`status`)

Pure truck lifecycle progression. Each status answers: "Where is this truck right now?"

| Status | Meaning | Auto-timestamp set |
|--------|---------|--------------------|
| `scheduled` | Ticket created, awaiting truck/driver assignment | `scheduledTime` |
| `assigned` | Truck + driver assigned, waiting for plant call | `assignedTime` |
| `batching` | Concrete being mixed at plant | `batchStartTime` |
| `loaded` | Truck loaded, ready to depart plant | `batchEndTime` |
| `in_transit` | Truck en route to job site | `departPlantTime` |
| `at_site` | Truck arrived at job site | `arriveAtSiteTime` |
| `pouring` | Concrete being discharged | `startPourTime` |
| `washing` | Driver washing chute/drum at job site (~15 min) | `endPourTime` |
| `returning` | Truck heading back to plant | `departSiteTime` (+ `endPourTime` if washing skipped) |
| `at_plant` | Truck returned to plant geofence | `returnPlantTime` |
| `completed` | Cycle finished — truck available | (+ `returnPlantTime` if at_plant skipped) |

**Note:** There is no `cancelled` status. Cancellation is an outcome (see below).

### Allowed transitions

```
scheduled → assigned → batching → loaded → in_transit → at_site → pouring → washing → returning → at_plant → completed
                ↓                              ↓           ↓          ↑          ↑          ↑
             scheduled                      returning   returning  returning  completed  completed
```

`assigned` can go back to `scheduled` (unassign).
`in_transit`, `at_site` can skip to `returning` (load refused en route or at site).
`washing` and `at_plant` are **skippable** — adapters that can't detect them transition past.
`pouring` can go directly to `returning` or `completed` (skipping `washing`).
`returning` can go directly to `completed` (skipping `at_plant`).

---

## 2. Outcome (`outcome`)

Single column capturing what went wrong. Null means normal / in progress.

| Value | Meaning | Auto-derived billing |
|-------|---------|---------------------|
| `null` | Normal / in progress | On completion → `ready_to_bill` |
| `cancelled` | Ticket cancelled, no charge | → `not_billable` |
| `rejected_not_billable` | Load refused, producer's fault | → `not_billable` |
| `rejected_billable` | Load refused, customer's fault | → `ready_to_bill` |
| `rejected_disputed` | Load refused, fault undetermined | → `review_required` |

### Outcome columns

| Column | Type | Purpose |
|--------|------|---------|
| `outcome` | enum | The outcome value |
| `outcomeAt` | timestamp | When the outcome was set |
| `outcomeBy` | string | User ID who set it |
| `outcomeReason` | string | Reason code (cancel reason or reject reason) |
| `outcomeNotes` | text | Free-form notes |

### Terminal logic

```typescript
isTerminal = status === "completed" || outcome === "cancelled"
```

A ticket is terminal (done) if it either completed normally or was cancelled. Rejected tickets are NOT terminal — the truck continues its `returning → completed` cycle.

### Mutual exclusivity

A ticket can only have one outcome. The single `outcome` column prevents impossible states like "cancelled AND rejected".

---

## 3. Billing Status (`billingStatus`)

Auto-derived from outcome and void state. Billing clerk can make corrections.

| Status | Meaning |
|--------|---------|
| `unbilled` | Default — not yet processed |
| `ready_to_bill` | Approved for invoicing |
| `billed` | Invoice sent |
| `partially_billed` | Partial invoice |
| `credit_issued` | Credit memo issued |
| `not_billable` | Will not be billed |
| `write_off` | Bad debt / written off |
| `review_required` | Disputed — billing clerk must decide |

### Auto-derivation rules

```typescript
function deriveBillingStatus(outcome, voidedAt) {
  if (voidedAt) return "not_billable";
  if (outcome === "cancelled") return "not_billable";
  if (outcome === "rejected_not_billable") return "not_billable";
  if (outcome === "rejected_billable") return "ready_to_bill";
  if (outcome === "rejected_disputed") return "review_required";
  return "ready_to_bill"; // normal completion
}
```

These fire automatically when:
- A ticket is cancelled → `not_billable`
- A ticket is rejected (not billable) → `not_billable`
- A ticket is rejected (billable) → `ready_to_bill`
- A ticket is rejected (disputed) → `review_required`
- A ticket completes normally → `ready_to_bill`
- A ticket is voided → `not_billable`

---

## 4. Role Separation

### Dispatcher actions
| Action | What it sets |
|--------|-------------|
| **Cancel** | `outcome = "cancelled"`, releases truck, status unchanged |
| **Reject (not billable)** | `outcome = "rejected_not_billable"` |
| **Reject (billable)** | `outcome = "rejected_billable"` |
| **Reject (disputed)** | `outcome = "rejected_disputed"` |
| **Hold** | `heldAt` timestamp (blocks transitions) |
| **Resume** | Clears `heldAt` |

### Billing clerk actions (future role-gated)
| Action | What it sets |
|--------|-------------|
| **Void** | `voidedAt` timestamp, `billingStatus = "not_billable"` |
| **Update billing status** | Direct `billingStatus` correction |

---

## 5. Independent Flags

### Hold (`heldAt`)
- Pause flag, not a status
- Blocks ticket from advancing while retaining current operational status
- Clearing `heldAt` (null) resumes normal flow
- Only allowed on `scheduled` or `assigned` tickets

### Void (`voidedAt`)
- Retroactive billing action by billing clerk
- Only allowed on terminal tickets (completed or cancelled)
- Sets `billingStatus = "not_billable"`
- Excludes ticket from delivered quantity totals
- Does NOT change operational status

---

## 6. Scenario Matrix

| Scenario | `status` | `outcome` | `billingStatus` | Flags |
|----------|----------|-----------|-----------------|-------|
| Normal delivery | `completed` | `null` | `ready_to_bill` | — |
| Short load (7 of 10 yd) | `completed` | `null` | `ready_to_bill` | `isShortLoad = true` |
| Customer rejected at site (our fault) | `returning` | `rejected_not_billable` | `not_billable` | — |
| Customer rejected at site (their fault) | `returning` | `rejected_billable` | `ready_to_bill` | — |
| Rejected, fault unclear (borderline slump) | `returning` | `rejected_disputed` | `review_required` | — |
| Truck washing at site after pour | `washing` | `null` | `unbilled` | — |
| Truck returned to plant, not yet closed | `at_plant` | `null` | `unbilled` | — |
| Cancelled before dispatch | `scheduled` | `cancelled` | `not_billable` | — |
| Cancelled while loaded | `loaded` | `cancelled` | `not_billable` | — |
| Waiting for dispatch | `scheduled` | `null` | `unbilled` | — |
| Paused by dispatcher | `scheduled` | `null` | `unbilled` | `heldAt` set |
| Billing error — erase | `completed` | `null` | `not_billable` | `voidedAt` set |
| Duplicate — void cancelled | `scheduled` | `cancelled` | `not_billable` | `voidedAt` set |
| Delivered but goodwill credit | `completed` | `null` | `credit_issued` | — |

---

## 7. Order Status Sync

When any ticket changes, the parent order status is auto-derived:

```
hasActive (ticket in physical flow + not cancelled) → order "in_progress"
allTerminal + hasCompleted + qty met              → order "completed"
allTerminal + noneCompleted                        → order "cancelled"
hasScheduled + noneActive                          → order "scheduled" (if draft)
```

A ticket is terminal if `status === "completed"` or `outcome === "cancelled"`.
Voided tickets count as terminal but not as "completed" for order purposes.

---

## 8. Quantity Model

| Column | Meaning |
|--------|---------|
| `quantityYd` | Planned/ordered quantity for this load |
| `quantityBatched` | Actual quantity mixed at plant (from batch system) |
| `quantityDischarged` | Quantity poured at job site |
| `quantityReturned` | Quantity brought back to plant (wash water, excess) |
| `isShortLoad` | Boolean — true if `quantityDischarged < quantityYd` beyond threshold |

**Delivered quantity** = `quantityDischarged` (what the customer received).
Cancelled-outcome and voided tickets are excluded from delivered totals.

---

## 9. Migration History

### Migration 0021: Ticket Outcome Model
- Added `outcome`, `outcomeAt`, `outcomeReason`, `outcomeNotes`, `outcomeBy` columns
- Removed `cancelled` from operational status enum
- Backfilled existing cancelled tickets: restored operational status from timestamps, set `outcome = "cancelled"`
- Backfilled rejected tickets: set `outcome` from `rejectFault`
- Auto-derived billing status from new model
- Old cancel/reject columns kept as `@deprecated` for audit trail

### Migration 0022: Washing, At Plant, Disputed
- Added `washing` and `at_plant` operational statuses (skippable — no backfill needed)
- Added `rejected_disputed` outcome for undetermined fault
- Added `review_required` billing status (auto-derived from `rejected_disputed`)
- No DDL changes — all columns are TEXT, new values enforced by Zod schemas
- Reject API changed from `billable: boolean` to `billing: enum("billable", "not_billable", "disputed")`
- `getTransitionTimestamps` now takes `fromStatus` parameter for skippable-state awareness
