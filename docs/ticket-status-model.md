# Ticket Status Model

> Design reference for the three-layer ticket status system in dcop.
> This document captures the canonical definitions — code and schema must match.

## Overview

A ticket has three independent status dimensions:

| Dimension | Column | Purpose |
|-----------|--------|---------|
| **Operational status** | `status` | Where is this truck in its delivery cycle? |
| **Billing status** | `billingStatus` | Should we invoice this and what's the billing state? |
| **Exception flags** | `rejectedAt`, `voidedAt`, `cancelledAt`, `heldAt` | Timestamp-based flags for exception outcomes |

These dimensions are **orthogonal** — a ticket can be `completed` (operational) + `not_billable` (billing) + `rejectedAt` set (exception). The operational status never "jumps" to an exception status; it finishes its natural progression and the flags record what happened.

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
| `returning` | Truck heading back to plant | `endPourTime`, `departSiteTime` |
| `completed` | Cycle finished — truck returned to plant | `returnPlantTime` |
| `cancelled` | Stopped before completion | `cancelledAt` |

### Removed statuses (previously existed, now flags)
- ~~`on_hold`~~ → replaced by `heldAt` timestamp on ticket
- ~~`rejected`~~ → replaced by `rejectedAt` timestamp (truck still completes its `returning → completed` cycle)
- ~~`void`~~ → replaced by `voidedAt` timestamp (retroactive flag, doesn't change operational status)

### Allowed transitions

```
scheduled → assigned → batching → loaded → in_transit → at_site → pouring → returning → completed
    ↓          ↓          ↓          ↓          ↓           ↓                    ↑
cancelled  cancelled  cancelled  cancelled  returning   returning          (natural end)
```

Any non-terminal status can transition to `cancelled`.
`in_transit`, `at_site` can skip to `returning` (load refused, site issue).

---

## 2. Billing Status (`billingStatus`)

Independent from operational status. Managed by dispatcher or accounting after delivery.

| Status | Meaning |
|--------|---------|
| `unbilled` | Default — not yet processed for billing |
| `ready_to_bill` | Approved for invoicing |
| `billed` | Invoice sent |
| `partially_billed` | Partial invoice (short load, disputed amount) |
| `credit_issued` | Credit memo issued against this ticket |
| `not_billable` | Will not be billed (rejection, goodwill, void) |
| `write_off` | Bad debt / written off |

### Billing transitions

```
unbilled → ready_to_bill → billed
                ↓              ↓
          not_billable    partially_billed → credit_issued
                              ↓
                          write_off
```

---

## 3. Exception Flags (timestamp columns)

Nullable timestamps — `null` means not applicable. These are **orthogonal to operational status**.

| Flag | Column | Related columns | Meaning |
|------|--------|-----------------|---------|
| **Held** | `heldAt` | `holdReason` | Ticket is paused — blocks dispatch progression while retaining position |
| **Rejected** | `rejectedAt` | `rejectReason`, `rejectNotes`, `rejectFault` | Customer refused this load. Truck still completes returning → completed cycle |
| **Voided** | `voidedAt` | `voidedBy`, `voidReason` | Retroactively erased from delivered totals. Can be applied to completed or cancelled tickets |
| **Cancelled** | `cancelledAt` | `cancelledBy`, `cancelReason`, `cancelChargeType` | When cancellation happened (operational status also set to `cancelled`) |

---

## 4. Scenario Matrix

| Scenario | `status` | `billingStatus` | Flags |
|----------|----------|-----------------|-------|
| Normal delivery | `completed` | `ready_to_bill` | — |
| Short load (7 of 10 yd) | `completed` | `ready_to_bill` | `isShortLoad = true` |
| Customer rejected at site | `completed` | `not_billable` | `rejectedAt` set |
| Rejected, customer at fault | `completed` | `ready_to_bill` | `rejectedAt` set, `rejectFault = "customer"` |
| Truck broke down en route | `cancelled` | `not_billable` | `cancelledAt` set |
| Waiting for dispatch | `scheduled` | `unbilled` | — |
| Paused by dispatcher | `scheduled` | `unbilled` | `heldAt` set |
| Billing error — erase from record | `completed` | `not_billable` | `voidedAt` set |
| Duplicate ticket — erase | `cancelled` | `not_billable` | `voidedAt` set |
| Delivered but goodwill credit | `completed` | `not_billable` | — (dispatcher just marks not billable) |

---

## 5. Hold Behavior

Hold is a **pause flag**, not a status:
- Setting `heldAt` blocks the ticket from advancing (dispatcher/system checks `heldAt` before transitioning)
- The ticket retains its current operational status (e.g., "scheduled and held", "assigned and held")
- Clearing `heldAt` (setting to `null`) resumes normal flow
- `holdReason` provides context

---

## 6. Quantity Model

| Column | Meaning |
|--------|---------|
| `quantityYd` | Planned/ordered quantity for this load |
| `quantityBatched` | Actual quantity mixed at plant (from batch system) |
| `quantityDischarged` | Quantity poured at job site |
| `quantityReturned` | Quantity brought back to plant (wash water, excess) |
| `isShortLoad` | Boolean — true if `quantityDischarged < quantityYd` beyond threshold |

**Delivered quantity** = `quantityDischarged` (what the customer received).
**Billable quantity** = depends on contract: may be `quantityYd` (ordered) or `quantityDischarged` (actual), or `quantityBatched` (loaded).

---

## 7. Migration Notes

### Statuses to remove from `TicketStatus` enum:
- `on_hold` → convert existing `on_hold` tickets to `scheduled` + set `heldAt`
- `rejected` → convert existing `rejected` tickets to `completed` + set `rejectedAt`
- `void` → convert existing `void` tickets to their previous terminal status + set `voidedAt`

### New column:
- `heldAt` (timestamp, nullable) — already exists on orders, needs to be added to tickets
- `holdReason` (text, nullable) — for ticket-level hold context

### Schema changes:
- `TicketStatus` union: remove `on_hold`, `rejected`, `void`
- `TICKET_TRANSITIONS`: remove `on_hold`, `rejected`, `void` entries; remove `on_hold` from `scheduled` targets
- `TICKET_STATUS_LABELS`: remove `on_hold`, `rejected`, `void`
- Add `heldAt` and `holdReason` to tickets table, entity, schemas, mappers, repository, view models
