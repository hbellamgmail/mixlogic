-- 0004_areas_and_plant_config.sql
-- Create the areas table and expand the plants table with configuration,
-- batch panel connectivity, and lifecycle fields.

-- ------------------------------------------------------------------ --
--  Areas table                                                        --
-- ------------------------------------------------------------------ --

CREATE TABLE IF NOT EXISTS areas (
  id text PRIMARY KEY,
  tenant_id text NOT NULL,
  name text NOT NULL,
  external_id text NOT NULL,
  status text NOT NULL DEFAULT 'active',
  description text,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE INDEX IF NOT EXISTS areas_tenant_idx ON areas (tenant_id);
CREATE INDEX IF NOT EXISTS areas_tenant_sort_idx ON areas (tenant_id, sort_order);
CREATE UNIQUE INDEX IF NOT EXISTS areas_tenant_external_idx ON areas (tenant_id, external_id);

-- ------------------------------------------------------------------ --
--  Expand plants table                                                --
-- ------------------------------------------------------------------ --

-- Configuration fields
ALTER TABLE plants ADD COLUMN IF NOT EXISTS area_id text NOT NULL DEFAULT '__UNASSIGNED__';
ALTER TABLE plants ADD COLUMN IF NOT EXISTS address jsonb;
ALTER TABLE plants ADD COLUMN IF NOT EXISTS phone text;
ALTER TABLE plants ADD COLUMN IF NOT EXISTS operating_hours_start text;
ALTER TABLE plants ADD COLUMN IF NOT EXISTS operating_hours_end text;
ALTER TABLE plants ADD COLUMN IF NOT EXISTS batch_lane_count integer NOT NULL DEFAULT 1;
ALTER TABLE plants ADD COLUMN IF NOT EXISTS max_daily_capacity_yd double precision;
ALTER TABLE plants ADD COLUMN IF NOT EXISTS timezone text;
ALTER TABLE plants ADD COLUMN IF NOT EXISTS plant_manager_user_id text;

-- Batch panel connectivity
ALTER TABLE plants ADD COLUMN IF NOT EXISTS batch_panel_ip text;
ALTER TABLE plants ADD COLUMN IF NOT EXISTS batch_panel_port integer;
ALTER TABLE plants ADD COLUMN IF NOT EXISTS batch_panel_protocol text;
ALTER TABLE plants ADD COLUMN IF NOT EXISTS batch_panel_vendor text;
ALTER TABLE plants ADD COLUMN IF NOT EXISTS batch_panel_enabled boolean NOT NULL DEFAULT false;

-- Lifecycle
ALTER TABLE plants ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE plants ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE plants ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

-- Remove the temporary default on area_id (new rows must supply a real area)
ALTER TABLE plants ALTER COLUMN area_id DROP DEFAULT;

-- Indexes
CREATE INDEX IF NOT EXISTS plants_area_idx ON plants (area_id);
CREATE INDEX IF NOT EXISTS plants_tenant_area_idx ON plants (tenant_id, area_id);
