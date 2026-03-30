ALTER TABLE plant_staffing_demands
  ADD COLUMN IF NOT EXISTS demand_template_id TEXT;

CREATE INDEX IF NOT EXISTS plant_staffing_demands_template_idx
  ON plant_staffing_demands (tenant_id, demand_template_id, date);

CREATE TABLE IF NOT EXISTS shift_template_workers (
  id                  TEXT PRIMARY KEY,
  shift_template_id   TEXT NOT NULL,
  worker_id           TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS shift_template_workers_template_idx
  ON shift_template_workers (shift_template_id);

CREATE UNIQUE INDEX IF NOT EXISTS shift_template_workers_unique_idx
  ON shift_template_workers (shift_template_id, worker_id);

CREATE TABLE IF NOT EXISTS demand_templates (
  id                  TEXT PRIMARY KEY,
  tenant_id           TEXT NOT NULL,
  name                TEXT NOT NULL,
  description         TEXT,
  worker_type         TEXT NOT NULL DEFAULT 'driver',
  effective_start     DATE NOT NULL,
  effective_end       DATE,
  is_active           BOOLEAN NOT NULL DEFAULT true,
  created_by_user_id  TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at          TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS demand_templates_tenant_idx
  ON demand_templates (tenant_id);

CREATE INDEX IF NOT EXISTS demand_templates_tenant_active_idx
  ON demand_templates (tenant_id, is_active);

CREATE TABLE IF NOT EXISTS demand_template_days (
  id                  TEXT PRIMARY KEY,
  demand_template_id  TEXT NOT NULL,
  day_of_week         SMALLINT NOT NULL,
  plant_id            TEXT NOT NULL,
  workers_needed      INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS demand_template_days_template_idx
  ON demand_template_days (demand_template_id);

CREATE UNIQUE INDEX IF NOT EXISTS demand_template_days_unique_idx
  ON demand_template_days (demand_template_id, day_of_week, plant_id);
