-- Phase 3c: drop legacy orders.mix_id and orders.additive_ids columns.
--
-- Three-step:
--   A.  Lazy-create active project_lines for every legacy
--       (orders.project_id, orders.mix_id) and (orders.project_id, additive_id)
--       pair that doesn't already have one. Snapshot the unit price by
--       walking the prices scope chain (project → customer → plant → area →
--       base) with mixes.list_price_per_unit / additives.price_per_unit as a
--       legacy fallback. Final fallback is 0.00 — pre-deploy validation
--       must flag those before applying.
--   B.  Insert one order_line per legacy order's mix and one per element of
--       additive_ids, all referencing the project_line from step A.
--   C.  DROP COLUMN mix_id and additive_ids.
--
-- Lazy-created project_lines are stamped with source_price_scope='override'
-- so reports can distinguish them from intentionally-bid lines.

BEGIN;

-- ----------------------------------------------------------------------------
-- Step A: lazy-create project_lines for legacy mixes.
-- ----------------------------------------------------------------------------

INSERT INTO project_lines (
  id, tenant_id, project_id, line_no, line_type, product_id,
  committed_qty, committed_unit, committed_unit_price, status, source_price_scope,
  created_at, updated_at, created_by
)
SELECT
  'pl_legacy_' || pairs.project_id || '_' || pairs.mix_id,
  pairs.tenant_id,
  pairs.project_id,
  COALESCE(
    (SELECT MAX(pl.line_no) FROM project_lines pl WHERE pl.project_id = pairs.project_id),
    0
  ) + ROW_NUMBER() OVER (PARTITION BY pairs.project_id ORDER BY pairs.mix_id),
  'mix',
  pairs.mix_id,
  NULL,
  pairs.unit,
  pairs.price,
  'active',
  'override',
  now(),
  now(),
  NULL
FROM (
  SELECT DISTINCT
    o.tenant_id,
    o.project_id,
    o.mix_id,
    o.quantity_unit AS unit,
    COALESCE(
      (SELECT p.price_per_unit
         FROM prices p
        WHERE p.tenant_id    = o.tenant_id
          AND p.product_type = 'mix'
          AND p.product_id   = o.mix_id
          AND p.deleted_at IS NULL
          AND p.status       = 'active'
        ORDER BY CASE p.scope
                   WHEN 'project'  THEN 1
                   WHEN 'customer' THEN 2
                   WHEN 'plant'    THEN 3
                   WHEN 'area'     THEN 4
                   WHEN 'base'     THEN 5
                   ELSE 6
                 END,
                 p.effective_from DESC
        LIMIT 1),
      (SELECT m.list_price_per_unit FROM mixes m WHERE m.id = o.mix_id),
      0.00
    )::numeric(10,2) AS price
  FROM orders o
  WHERE o.deleted_at IS NULL
    AND o.mix_id IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM project_lines pl
       WHERE pl.project_id = o.project_id
         AND pl.product_id = o.mix_id
         AND pl.line_type  = 'mix'
         AND pl.status     = 'active'
         AND pl.deleted_at IS NULL
    )
) AS pairs;

-- ----------------------------------------------------------------------------
-- Step A2: lazy-create project_lines for legacy additives.
-- ----------------------------------------------------------------------------

INSERT INTO project_lines (
  id, tenant_id, project_id, line_no, line_type, product_id,
  committed_qty, committed_unit, committed_unit_price, status, source_price_scope,
  created_at, updated_at, created_by
)
SELECT
  'pl_legacy_' || pairs.project_id || '_' || pairs.add_id,
  pairs.tenant_id,
  pairs.project_id,
  COALESCE(
    (SELECT MAX(pl.line_no) FROM project_lines pl WHERE pl.project_id = pairs.project_id),
    0
  ) + ROW_NUMBER() OVER (PARTITION BY pairs.project_id ORDER BY pairs.add_id),
  'additive',
  pairs.add_id,
  NULL,
  COALESCE(a.unit_of_measure, 'each'),
  COALESCE(a.price_per_unit, 0.00)::numeric(10,2),
  'active',
  'override',
  now(),
  now(),
  NULL
FROM (
  SELECT DISTINCT o.tenant_id, o.project_id, n.add_id
  FROM orders o
  CROSS JOIN LATERAL unnest(o.additive_ids) AS n(add_id)
  WHERE o.deleted_at IS NULL
    AND array_length(o.additive_ids, 1) > 0
    AND NOT EXISTS (
      SELECT 1 FROM project_lines pl
       WHERE pl.project_id = o.project_id
         AND pl.product_id = n.add_id
         AND pl.line_type  = 'additive'
         AND pl.status     = 'active'
         AND pl.deleted_at IS NULL
    )
) AS pairs
LEFT JOIN additives a ON a.id = pairs.add_id AND a.deleted_at IS NULL;

-- ----------------------------------------------------------------------------
-- Step B: backfill order_lines for legacy mixes.
-- ----------------------------------------------------------------------------

INSERT INTO order_lines (
  id, tenant_id, order_id, line_no, line_type, product_id,
  project_line_id, order_qty, unit, unit_price, delivered_qty, status,
  created_at, updated_at, created_by
)
SELECT
  'orl_' || o.id || '_1',
  o.tenant_id,
  o.id,
  1,
  'primary',
  o.mix_id,
  pl.id,
  o.quantity_ordered::numeric(12,2),
  o.quantity_unit,
  pl.committed_unit_price,
  COALESCE(o.quantity_delivered, 0)::numeric(12,2),
  CASE
    WHEN o.cancelled_at IS NOT NULL THEN 'cancelled'
    WHEN o.quantity_delivered >= o.quantity_ordered THEN 'fulfilled'
    ELSE 'active'
  END,
  o.created_at,
  o.updated_at,
  o.created_by_user_id
FROM orders o
JOIN project_lines pl
  ON pl.project_id = o.project_id
 AND pl.product_id = o.mix_id
 AND pl.line_type  = 'mix'
 AND pl.status     = 'active'
 AND pl.deleted_at IS NULL
WHERE o.deleted_at IS NULL
  AND o.mix_id IS NOT NULL;

-- ----------------------------------------------------------------------------
-- Step B2: backfill order_lines for legacy additives.
-- ----------------------------------------------------------------------------

INSERT INTO order_lines (
  id, tenant_id, order_id, line_no, line_type, product_id,
  project_line_id, order_qty, unit, unit_price, delivered_qty, status,
  created_at, updated_at, created_by
)
SELECT
  'orl_' || o.id || '_' || (1 + n.idx),
  o.tenant_id,
  o.id,
  1 + n.idx,
  'additive',
  n.add_id,
  pl.id,
  o.quantity_ordered::numeric(12,2),
  COALESCE(a.unit_of_measure, 'each'),
  pl.committed_unit_price,
  0,
  CASE
    WHEN o.cancelled_at IS NOT NULL THEN 'cancelled'
    ELSE 'active'
  END,
  o.created_at,
  o.updated_at,
  o.created_by_user_id
FROM orders o
CROSS JOIN LATERAL unnest(o.additive_ids) WITH ORDINALITY AS n(add_id, idx)
JOIN project_lines pl
  ON pl.project_id = o.project_id
 AND pl.product_id = n.add_id
 AND pl.line_type  = 'additive'
 AND pl.status     = 'active'
 AND pl.deleted_at IS NULL
LEFT JOIN additives a ON a.id = n.add_id AND a.deleted_at IS NULL
WHERE o.deleted_at IS NULL
  AND array_length(o.additive_ids, 1) > 0;

-- ----------------------------------------------------------------------------
-- Step C: drop the legacy columns.
-- ----------------------------------------------------------------------------

ALTER TABLE orders DROP COLUMN mix_id;
ALTER TABLE orders DROP COLUMN additive_ids;

COMMIT;
