# Orders & Tickets: the rollup spine and its invariants

> **Start here** if you're touching orders, tickets, lines, delivered/fulfilled
> quantities, or billing. This is the "how it actually works and where the
> bodies are buried" doc. For per-column entity tables see
> [`backend-object-model.md`](./backend-object-model.md); for the physical
> ticket state machine see [`ticket-lifecycle-v1.md`](./ticket-lifecycle-v1.md).

## The spine: contract → draw → load

Four tables form a three-level hierarchy, with a `projects` contract layer on top:

```
projects ─┬─ project_lines        "the contract"   committed_qty @ committed_unit_price
          │        ▲                                 (delivered_qty — see GAP below)
          │        │ project_line_id  (NOT NULL on order_line)
orders ───┬─ order_lines           "a draw"         order_qty @ unit_price (FROZEN snapshot)
          │        ▲                                 (delivered_qty — derived, recompute)
          │        │ order_line_id  (nullable on ticket_line)
tickets ──┴─ ticket_lines          "one truckload"  planned→shipped→discharged→returned→billable
                                                     + product_code/name snapshots  ← SOURCE OF TRUTH
                                                     + dosage/dosage_uom for additive lines
```

The mental model:

- **`project_line` = the contract.** "We'll sell up to 200 yd of mix #4000 at $142/yd."
- **`order_line` = a scheduled draw against the contract.** "Tuesday, deliver 50 yd."
  Every order line points at a project line (`project_line_id` is `NOT NULL`), and
  its `unit_price` is **snapshotted from the project line and frozen** — repricing is
  cancel + re-add, never mutate (see `orderLineUpdateSchema` in
  [`order-schemas.ts`](../packages/types/src/order-schemas.ts)).
- **`ticket_line` = one truckload executing the order line.** This is where the real
  quantity lifecycle lives.

**Headers vs. lines:** `orders` and `tickets` are containers plus *denormalized totals*.
The **lines** are the source of truth for product, price, and quantity.

## The quantity lifecycle and glossary

A ticket line moves through these stages (all `numeric(12,2)`):

| Stage on `ticket_lines` | Meaning |
|---|---|
| `planned_qty`     | what we intend to load |
| `shipped_qty`     | what was batched/loaded (header mirror: `tickets.quantity_batched`) |
| `discharged_qty`  | what was poured at site (header mirror: `tickets.quantity_discharged`) |
| `returned_qty`    | what came back (header mirror: `tickets.quantity_returned`) |
| `billable_qty`    | what the customer is charged for — **the number that rolls up** |

"Delivered" is spelled several ways across layers; they are not synonyms:

| Term | Where | What it means |
|---|---|---|
| `billable_qty`        | ticket_line | charged quantity for one load (source of truth) |
| `fulfilled_quantity_yd` / `cumulative_delivered` | ticket | per-ticket / running fulfilled (derived) |
| `delivered_qty`       | order_line  | Σ billable_qty of this line's non-voided tickets (derived) |
| `quantity_delivered`  | order       | Σ fulfilled across the order's tickets (derived) |
| `delivered_qty` / `delivered_volume_yd` | project_line / project | contract-level delivered — **see GAP** |

## THE invariant: `ticket_lines` is the single source of truth

Everything above a ticket line is **derived by recompute**, never by incremental
bumping. The orchestrator is `recalcDelivered` in
[`apps/api/src/routers/ticket.ts`](../apps/api/src/routers/ticket.ts), called after
every ticket mutation (create, transition, complete, return, reject):

1. `ticketLine.billableQtyByOrderLine(orderId)` — SQL `SUM(billable_qty)` per order line,
   excluding voided tickets.
2. `orderLine.setDeliveredQtysForOrder(...)` — writes those sums to `order_line.delivered_qty`.
3. `order.quantityDelivered = Σ fulfilled across tickets`.

Because it recomputes from `ticket_lines` each time, the counters **cannot drift** on a
void / return / edit. Do not reintroduce incremental `+= delta` rollups — the old dead
`orderLines.bumpDeliveredQty` was removed for exactly this reason.

**Tripwire:** [`rollup-reconciliation.test.ts`](../packages/db/src/repositories/rollup-reconciliation.test.ts)
asserts `order_line.delivered_qty == Σ ticket_line.billable_qty` (and that voided
tickets are excluded). Run it with `pnpm test:db`. If you change rollup logic and this
goes red, the counters will drift in production.

## Quantities are `numeric`, not `float`

All billing/rollup quantities are `numeric(12,2)` — both the line tables and the order/
ticket **header** columns (unified in migration
[`0042_quantity_columns_to_numeric.sql`](../packages/db/migrations/0042_quantity_columns_to_numeric.sql)).

Float8 cannot exactly represent decimal yardage or cents, so `0.1 + 0.2` stored as float
is `0.30000000000000004` — which breaks the fulfillment equality checks in
[`sync-order-status.ts`](../apps/api/src/lib/sync-order-status.ts) (`fulfilledQty >= order.quantityOrdered`).
The tripwire test pins this exact case.

Drizzle returns `numeric` as a **string**, so:
- **Reads** coerce with `Number(...)` at the mapper boundary
  ([`mappers.ts`](../packages/db/src/repositories/mappers.ts)). Domain entity types stay `number`.
- **Writes** coerce with `String(...)` in the repositories (order-config, ticket-config).

QC, temperature, weight, water, and `load_size` stay `double precision` on purpose —
they are physical measurements, not billed quantities.

## Pricing flows down and is snapshotted

`project_line.committed_unit_price` → `order_line.unit_price` (frozen) →
`ticket_line.unit_price` + `product_code/name_snapshot`. Snapshots make historical
tickets immune to later catalog/price edits. The unified `prices` table is a derived
cache; the line is authoritative.

## Extras & additives — one canonical path

The **only** way to attach a fee or additive to a ticket is a `ticket_line` with
`line_type = 'extra'` or `'additive'`. The order→ticket flow, auto-applied extras, and all
billing math use `ticket_lines`. Additive batching dosage is carried by the `dosage` /
`dosage_uom` columns on `ticket_lines`.

The old `ticket_extras` and `ticket_additives` join tables were **retired** in migration
[`0043_retire_ticket_join_tables.sql`](../packages/db/migrations/0043_retire_ticket_join_tables.sql).
They were manual-only (never populated by the order flow or seed) and pure redundancy with
`ticket_lines`.

## Known gaps & deliberate decisions

- **GAP — contract-level rollup is not wired.** `project_line.delivered_qty` and
  `project.delivered_volume_yd` are **not updated when concrete is delivered** — nothing
  in the ticket flow touches them (`projectLines.bumpDeliveredQty` is only a test helper).
  The order spine reconciles; the project/contract spine does not. To close it, extend
  `recalcDelivered` to also recompute `project_line.delivered_qty` from
  `Σ ticket_line.billable_qty` grouped by `project_line_id` (across all of the line's orders).
- **No foreign keys on the spine — by design.** `orders/order_lines/tickets/ticket_lines/
  projects/project_lines` use plain `text` id columns + indexes (adapter/import tolerance).
  The mix-recipe tables (`plant_mixes`, `plant_mix_materials`) *do* use FKs. Cascade and
  soft-delete are enforced in app code, not the DB.

## Where things live

| Concern | File |
|---|---|
| Schema (all tables) | [`packages/db/src/schema/core.ts`](../packages/db/src/schema/core.ts) |
| Row ↔ domain mappers | [`packages/db/src/repositories/mappers.ts`](../packages/db/src/repositories/mappers.ts) |
| Order / order-line repos | `packages/db/src/repositories/order-config.ts`, `order-line-config.ts` |
| Ticket / ticket-line repos | `packages/db/src/repositories/ticket-config.ts`, `ticket-line-config.ts` |
| Rollup orchestration | `recalcDelivered` in [`apps/api/src/routers/ticket.ts`](../apps/api/src/routers/ticket.ts) |
| Order status derivation | [`apps/api/src/lib/sync-order-status.ts`](../apps/api/src/lib/sync-order-status.ts) |
| Zod contracts + state machine | [`packages/types/src/{order,ticket}-schemas.ts`](../packages/types/src) |
| Reconciliation tripwire | [`packages/db/src/repositories/rollup-reconciliation.test.ts`](../packages/db/src/repositories/rollup-reconciliation.test.ts) |
