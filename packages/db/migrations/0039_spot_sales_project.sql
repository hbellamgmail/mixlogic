-- Phase 3d: spot-sales project flag + per-(tenant, customer) uniqueness.
--
-- Walk-up / spot-sales orders skip explicit project selection; the
-- order.create router lazily creates (or finds) a per-(tenant, customer)
-- project marked is_default_spot_sales=true.

BEGIN;

ALTER TABLE projects
  ADD COLUMN is_default_spot_sales boolean NOT NULL DEFAULT false;

-- One default Spot Sales project per (tenant, customer).
CREATE UNIQUE INDEX projects_default_spot_sales_idx
  ON projects (tenant_id, customer_id)
  WHERE is_default_spot_sales = true AND deleted_at IS NULL;

COMMIT;
