-- 0005_fleet_constraints.sql
-- Add unique constraints on trucks table to prevent duplicate
-- truck_number and external_id per tenant.

-- Drop the old non-unique index on (tenant_id, truck_number)
DROP INDEX IF EXISTS trucks_truck_number_idx;

-- Recreate as unique, matching the areas table pattern
CREATE UNIQUE INDEX IF NOT EXISTS trucks_tenant_truck_number_idx
  ON trucks (tenant_id, truck_number);

-- Add unique index on (tenant_id, external_id)
CREATE UNIQUE INDEX IF NOT EXISTS trucks_tenant_external_idx
  ON trucks (tenant_id, external_id);
