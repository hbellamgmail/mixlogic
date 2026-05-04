-- Phase 2: project lines (committed bid items per project).
-- Each line captures a single product (mix/extra/additive) with committed quantity
-- and unit price. On creation, a matching prices.scope='project' row is written
-- by the application layer so the existing rate engine resolves project rates
-- without special-casing.

BEGIN;

CREATE TABLE project_lines (
  id                    text PRIMARY KEY,
  tenant_id             text NOT NULL,
  project_id            text NOT NULL,
  line_no               integer NOT NULL,
  line_type             text NOT NULL,                       -- 'mix' | 'extra' | 'additive'
  product_id            text NOT NULL,                       -- → mixes.id | extras.id | additives.id
  committed_qty         numeric(12,2),                       -- NULL = open / as-needed
  committed_unit        text NOT NULL,                       -- 'yd' | 'load' | etc.
  committed_unit_price  numeric(10,2) NOT NULL,
  delivered_qty         numeric(12,2) NOT NULL DEFAULT 0,
  status                text NOT NULL DEFAULT 'active',      -- 'active' | 'fulfilled' | 'cancelled'
  source_price_scope    text,                                -- 'base'|'area'|'plant'|'customer'|'override'
  notes                 text,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  deleted_at            timestamptz,
  created_by            text
);

CREATE INDEX project_lines_tenant_idx          ON project_lines (tenant_id);
CREATE INDEX project_lines_project_idx         ON project_lines (project_id);
CREATE UNIQUE INDEX project_lines_project_lineno_idx ON project_lines (project_id, line_no);
CREATE INDEX project_lines_tenant_product_idx  ON project_lines (tenant_id, product_id);
CREATE INDEX project_lines_status_idx          ON project_lines (tenant_id, status);

COMMIT;
