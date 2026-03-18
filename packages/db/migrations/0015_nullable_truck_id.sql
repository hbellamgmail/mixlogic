-- Make truck_id nullable on tickets to support "scheduled" tickets without a truck assigned.
-- This is a metadata-only change — no table rewrite, existing rows are unaffected.
ALTER TABLE tickets ALTER COLUMN truck_id DROP NOT NULL;
