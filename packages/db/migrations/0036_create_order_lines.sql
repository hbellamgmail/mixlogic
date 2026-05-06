-- Phase 3a: order lines (per-order dispatch commitments).
-- An order_line is a single product (primary mix / extra / additive) that
-- references the project_line it draws from. The unit_price is snapshotted
-- from the parent project_line at write time and frozen — bid amendments
-- never reprice existing order_lines.
--
-- Order-scope extras (Sunday charge, fees) live as order_lines and never
-- slice into tickets. Load-scope extras and additives are stored here for
-- the contract record; auto-slicing into ticket_lines is a future PR.

BEGIN;

CREATE TABLE order_lines (
  id                     text PRIMARY KEY,
  tenant_id              text NOT NULL,
  order_id               text NOT NULL,
  line_no                integer NOT NULL,
  line_type              text NOT NULL,                       -- 'primary' | 'extra' | 'additive'
  product_id             text NOT NULL,                       -- → mixes.id | extras.id | additives.id
  project_line_id        text NOT NULL,                       -- every order_line draws from a project_line
  order_qty              numeric(12,2),                       -- NULL = open / as-needed
  unit                   text NOT NULL,
  unit_price             numeric(10,2) NOT NULL,              -- snapshotted from project_line, frozen
  delivered_qty          numeric(12,2) NOT NULL DEFAULT 0,
  status                 text NOT NULL DEFAULT 'active',      -- 'active' | 'fulfilled' | 'cancelled'
  parent_order_line_id   text,                                -- load-scope extra → primary mix line
  notes                  text,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now(),
  deleted_at             timestamptz,
  created_by             text
);

CREATE INDEX order_lines_tenant_idx              ON order_lines (tenant_id);
CREATE INDEX order_lines_order_idx               ON order_lines (order_id);
CREATE UNIQUE INDEX order_lines_order_lineno_idx ON order_lines (order_id, line_no);
CREATE INDEX order_lines_tenant_product_idx     ON order_lines (tenant_id, product_id);
CREATE INDEX order_lines_status_idx              ON order_lines (tenant_id, status);
CREATE INDEX order_lines_project_line_idx        ON order_lines (project_line_id);
CREATE INDEX order_lines_parent_idx              ON order_lines (parent_order_line_id) WHERE parent_order_line_id IS NOT NULL;

COMMIT;
