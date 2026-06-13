-- Unify billing/rollup quantity columns from double precision (float8) to
-- numeric(12,2), matching the line-level tables (order_lines, ticket_lines,
-- project_lines). float8 cannot exactly represent decimal yardage or cents, so
-- header-vs-line sums could drift on the fulfillment equality checks in
-- sync-order-status.ts (e.g. `fulfilledQty >= order.quantityOrdered`).
--
-- Scope is deliberately limited to quantities that are summed, compared, or
-- billed. QC, temperature, weight, water, and load_size columns stay float —
-- they are physical measurements, not billed quantities.

-- Orders --------------------------------------------------------------------
alter table orders
  alter column quantity_ordered type numeric(12, 2) using quantity_ordered::numeric(12, 2),
  alter column quantity_delivered type numeric(12, 2) using quantity_delivered::numeric(12, 2);

alter table orders
  alter column quantity_delivered set default '0';

-- Tickets -------------------------------------------------------------------
alter table tickets
  alter column quantity_yd type numeric(12, 2) using quantity_yd::numeric(12, 2),
  alter column quantity_ordered type numeric(12, 2) using quantity_ordered::numeric(12, 2),
  alter column quantity_batched type numeric(12, 2) using quantity_batched::numeric(12, 2),
  alter column quantity_discharged type numeric(12, 2) using quantity_discharged::numeric(12, 2),
  alter column quantity_returned type numeric(12, 2) using quantity_returned::numeric(12, 2),
  alter column fulfilled_quantity_yd type numeric(12, 2) using fulfilled_quantity_yd::numeric(12, 2),
  alter column cumulative_delivered type numeric(12, 2) using cumulative_delivered::numeric(12, 2);
