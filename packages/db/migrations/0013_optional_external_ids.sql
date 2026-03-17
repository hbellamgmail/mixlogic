-- Migration 0013: Make external_id optional across all entities
-- Rationale: externalId is only meaningful for records synced from external systems.
-- Records created natively in dcop should not require an external reference.
-- PostgreSQL UNIQUE indexes already allow multiple NULLs, so no index changes needed.

ALTER TABLE customers ALTER COLUMN external_id DROP NOT NULL;
ALTER TABLE jobs ALTER COLUMN external_id DROP NOT NULL;
ALTER TABLE orders ALTER COLUMN external_id DROP NOT NULL;
ALTER TABLE tickets ALTER COLUMN external_id DROP NOT NULL;
ALTER TABLE mixes ALTER COLUMN external_id DROP NOT NULL;
ALTER TABLE materials ALTER COLUMN external_id DROP NOT NULL;
ALTER TABLE additives ALTER COLUMN external_id DROP NOT NULL;
ALTER TABLE extras ALTER COLUMN external_id DROP NOT NULL;
ALTER TABLE plants ALTER COLUMN external_id DROP NOT NULL;
ALTER TABLE workers ALTER COLUMN external_id DROP NOT NULL;
