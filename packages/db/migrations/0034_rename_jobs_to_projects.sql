-- Rename `jobs` entity to `projects`.
-- Pure rename: no FK constraints to drop, no data backfill (existing job_* IDs stay).
-- The `sequences` table is not used for job code generation (router counts rows directly),
-- so no sequence_name row needs renaming.

BEGIN;

-- Table
ALTER TABLE jobs RENAME TO projects;

-- FK columns on referencing tables
ALTER TABLE orders  RENAME COLUMN job_id TO project_id;
ALTER TABLE tickets RENAME COLUMN job_id TO project_id;

-- Indexes (jobs table)
ALTER INDEX jobs_tenant_idx          RENAME TO projects_tenant_idx;
ALTER INDEX jobs_tenant_external_idx RENAME TO projects_tenant_external_idx;
ALTER INDEX jobs_tenant_code_idx     RENAME TO projects_tenant_code_idx;
ALTER INDEX jobs_customer_idx        RENAME TO projects_customer_idx;
ALTER INDEX jobs_status_idx          RENAME TO projects_status_idx;
ALTER INDEX jobs_segment_idx         RENAME TO projects_segment_idx;

-- Indexes (orders table) referencing job_id
ALTER INDEX orders_job_idx RENAME TO orders_project_idx;

-- Stored enum value used by pricing scope
UPDATE prices SET scope = 'project' WHERE scope = 'job';

COMMIT;
