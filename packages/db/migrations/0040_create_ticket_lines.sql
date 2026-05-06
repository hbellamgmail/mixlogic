-- Phase 4: normalize ticket product fulfillment into ticket_lines.
--
-- Tickets remain the load/lifecycle record. ticket_lines capture the product
-- and per-line shipment quantities, with nullable order/project lineage for
-- auto-applied extras and imported/manual lines.

BEGIN;

CREATE TABLE ticket_lines (
  id                    text PRIMARY KEY,
  tenant_id             text NOT NULL,
  ticket_id             text NOT NULL,
  line_no               integer NOT NULL,
  line_type             text NOT NULL,
  order_line_id         text,
  project_line_id       text,
  product_id            text NOT NULL,
  product_code_snapshot text,
  product_name_snapshot text,
  planned_qty           numeric(12,2),
  shipped_qty           numeric(12,2),
  discharged_qty        numeric(12,2),
  returned_qty          numeric(12,2),
  billable_qty          numeric(12,2),
  unit                  text NOT NULL,
  unit_price            numeric(10,2),
  amount                numeric(12,2),
  source                text NOT NULL DEFAULT 'order_line',
  waived                boolean NOT NULL DEFAULT false,
  notes                 text,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  deleted_at            timestamptz,

  CONSTRAINT ticket_lines_line_type_check CHECK (line_type IN ('primary', 'additive', 'extra')),
  CONSTRAINT ticket_lines_source_check CHECK (source IN ('order_line', 'auto_applied', 'manual', 'adapter', 'batch_import'))
);

CREATE INDEX ticket_lines_tenant_idx ON ticket_lines (tenant_id);
CREATE INDEX ticket_lines_ticket_idx ON ticket_lines (ticket_id);
CREATE UNIQUE INDEX ticket_lines_ticket_lineno_idx ON ticket_lines (ticket_id, line_no);
CREATE INDEX ticket_lines_tenant_product_idx ON ticket_lines (tenant_id, product_id);
CREATE INDEX ticket_lines_order_line_idx ON ticket_lines (order_line_id) WHERE order_line_id IS NOT NULL;
CREATE INDEX ticket_lines_project_line_idx ON ticket_lines (project_line_id) WHERE project_line_id IS NOT NULL;
CREATE INDEX ticket_lines_line_type_idx ON ticket_lines (tenant_id, line_type);

-- Backfill one primary line from every legacy ticket.
-- Legacy ticket_extras/ticket_additives are preserved and also mirrored into
-- ticket_lines so new detail views can read a single normalized shape.
WITH source_lines AS (
  SELECT
    t.tenant_id,
    t.id AS ticket_id,
    1 AS group_no,
    1 AS sort_no,
    'primary'::text AS line_type,
    ol.id AS order_line_id,
    ol.project_line_id,
    t.mix_id AS product_id,
    m.code AS product_code_snapshot,
    m.name AS product_name_snapshot,
    t.quantity_yd::numeric(12,2) AS planned_qty,
    t.quantity_batched::numeric(12,2) AS shipped_qty,
    t.quantity_discharged::numeric(12,2) AS discharged_qty,
    t.quantity_returned::numeric(12,2) AS returned_qty,
    t.fulfilled_quantity_yd::numeric(12,2) AS billable_qty,
    t.quantity_unit AS unit,
    ol.unit_price,
    CASE
      WHEN t.fulfilled_quantity_yd IS NOT NULL AND ol.unit_price IS NOT NULL
        THEN (t.fulfilled_quantity_yd::numeric(12,2) * ol.unit_price)::numeric(12,2)
      ELSE NULL
    END AS amount,
    CASE WHEN ol.id IS NULL THEN 'batch_import' ELSE 'order_line' END AS source,
    false AS waived,
    NULL::text AS notes,
    t.created_at,
    t.updated_at
  FROM tickets t
  LEFT JOIN LATERAL (
    SELECT *
    FROM order_lines ol
    WHERE ol.order_id = t.order_id
      AND ol.line_type = 'primary'
      AND ol.product_id = t.mix_id
      AND ol.status <> 'cancelled'
      AND ol.deleted_at IS NULL
    ORDER BY ol.line_no
    LIMIT 1
  ) ol ON true
  LEFT JOIN mixes m ON m.id = t.mix_id
  WHERE t.deleted_at IS NULL

  UNION ALL

  SELECT
    t.tenant_id,
    t.id AS ticket_id,
    2 AS group_no,
    row_number() OVER (PARTITION BY ta.ticket_id ORDER BY ta.id)::integer AS sort_no,
    'additive'::text AS line_type,
    ol.id AS order_line_id,
    ol.project_line_id,
    ta.additive_id AS product_id,
    a.code AS product_code_snapshot,
    a.name AS product_name_snapshot,
    ta.dosage::numeric(12,2) AS planned_qty,
    NULL::numeric(12,2) AS shipped_qty,
    NULL::numeric(12,2) AS discharged_qty,
    NULL::numeric(12,2) AS returned_qty,
    NULL::numeric(12,2) AS billable_qty,
    ta.dosage_uom AS unit,
    ol.unit_price,
    NULL::numeric(12,2) AS amount,
    CASE WHEN ol.id IS NULL THEN 'manual' ELSE 'order_line' END AS source,
    false AS waived,
    ta.notes,
    COALESCE(t.created_at, now()) AS created_at,
    COALESCE(t.updated_at, now()) AS updated_at
  FROM ticket_additives ta
  JOIN tickets t ON t.id = ta.ticket_id AND t.deleted_at IS NULL
  LEFT JOIN LATERAL (
    SELECT *
    FROM order_lines ol
    WHERE ol.order_id = t.order_id
      AND ol.line_type = 'additive'
      AND ol.product_id = ta.additive_id
      AND ol.status <> 'cancelled'
      AND ol.deleted_at IS NULL
    ORDER BY ol.line_no
    LIMIT 1
  ) ol ON true
  LEFT JOIN additives a ON a.id = ta.additive_id

  UNION ALL

  SELECT
    t.tenant_id,
    t.id AS ticket_id,
    3 AS group_no,
    row_number() OVER (PARTITION BY te.ticket_id ORDER BY te.id)::integer AS sort_no,
    'extra'::text AS line_type,
    ol.id AS order_line_id,
    ol.project_line_id,
    te.extra_id AS product_id,
    e.code AS product_code_snapshot,
    e.name AS product_name_snapshot,
    te.quantity::numeric(12,2) AS planned_qty,
    NULL::numeric(12,2) AS shipped_qty,
    NULL::numeric(12,2) AS discharged_qty,
    NULL::numeric(12,2) AS returned_qty,
    (CASE WHEN te.waived THEN 0 ELSE te.quantity END)::numeric(12,2) AS billable_qty,
    'each'::text AS unit,
    te.unit_price,
    te.amount,
    CASE WHEN ol.id IS NULL THEN 'manual' ELSE 'order_line' END AS source,
    te.waived,
    te.notes,
    COALESCE(t.created_at, now()) AS created_at,
    COALESCE(t.updated_at, now()) AS updated_at
  FROM ticket_extras te
  JOIN tickets t ON t.id = te.ticket_id AND t.deleted_at IS NULL
  LEFT JOIN LATERAL (
    SELECT *
    FROM order_lines ol
    WHERE ol.order_id = t.order_id
      AND ol.line_type = 'extra'
      AND ol.product_id = te.extra_id
      AND ol.status <> 'cancelled'
      AND ol.deleted_at IS NULL
    ORDER BY ol.line_no
    LIMIT 1
  ) ol ON true
  LEFT JOIN extras e ON e.id = te.extra_id
),
numbered AS (
  SELECT
    source_lines.*,
    row_number() OVER (PARTITION BY ticket_id ORDER BY group_no, sort_no)::integer AS line_no
  FROM source_lines
)
INSERT INTO ticket_lines (
  id, tenant_id, ticket_id, line_no, line_type, order_line_id, project_line_id,
  product_id, product_code_snapshot, product_name_snapshot,
  planned_qty, shipped_qty, discharged_qty, returned_qty, billable_qty,
  unit, unit_price, amount, source, waived, notes, created_at, updated_at
)
SELECT
  'tln_legacy_' || ticket_id || '_' || line_no,
  tenant_id,
  ticket_id,
  line_no,
  line_type,
  order_line_id,
  project_line_id,
  product_id,
  product_code_snapshot,
  product_name_snapshot,
  planned_qty,
  shipped_qty,
  discharged_qty,
  returned_qty,
  billable_qty,
  unit,
  unit_price,
  amount,
  source,
  waived,
  notes,
  created_at,
  updated_at
FROM numbered;

COMMIT;
