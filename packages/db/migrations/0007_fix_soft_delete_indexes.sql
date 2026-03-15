-- 0007: Fix partial unique indexes for soft-delete and rename worker types
-- Problem: Unique indexes block re-use of external IDs after soft-delete.
-- Fix: Recreate with WHERE deleted_at IS NULL.

-- Workers: partial unique index
DROP INDEX IF EXISTS workers_tenant_external_idx;
CREATE UNIQUE INDEX workers_tenant_external_idx ON workers (tenant_id, external_id) WHERE deleted_at IS NULL;

-- Areas: partial unique index
DROP INDEX IF EXISTS areas_tenant_external_idx;
CREATE UNIQUE INDEX areas_tenant_external_idx ON areas (tenant_id, external_id) WHERE deleted_at IS NULL;

-- Trucks: partial unique indexes (both)
DROP INDEX IF EXISTS trucks_tenant_truck_number_idx;
CREATE UNIQUE INDEX trucks_tenant_truck_number_idx ON trucks (tenant_id, truck_number) WHERE deleted_at IS NULL;

DROP INDEX IF EXISTS trucks_tenant_external_idx;
CREATE UNIQUE INDEX trucks_tenant_external_idx ON trucks (tenant_id, external_id) WHERE deleted_at IS NULL;

-- Rename worker types: mechanic → maintenance, helper → support
UPDATE workers SET worker_type = 'maintenance' WHERE worker_type = 'mechanic';
UPDATE workers SET worker_type = 'support' WHERE worker_type = 'helper';
