-- Schedule assignments, plant staffing demands, shift templates

-- 1. Schedule Assignments
CREATE TABLE IF NOT EXISTS schedule_assignments (
  id                  TEXT PRIMARY KEY,
  tenant_id           TEXT NOT NULL,
  worker_id           TEXT NOT NULL,
  date                DATE NOT NULL,
  is_off              BOOLEAN NOT NULL DEFAULT false,
  off_reason          TEXT,
  start_time          TEXT,
  end_time            TEXT,
  deadhead_plant_id   TEXT,
  assigned_plant_id   TEXT,
  report_plant_id     TEXT,
  truck_id            TEXT,
  status              TEXT NOT NULL DEFAULT 'scheduled',
  source              TEXT NOT NULL DEFAULT 'manual',
  shift_template_id   TEXT,
  notes               TEXT,
  created_by_user_id  TEXT,
  confirmed_at        TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at          TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS schedule_assignments_tenant_idx
  ON schedule_assignments (tenant_id);

CREATE INDEX IF NOT EXISTS schedule_assignments_tenant_date_idx
  ON schedule_assignments (tenant_id, date);

CREATE UNIQUE INDEX IF NOT EXISTS schedule_assignments_worker_date_idx
  ON schedule_assignments (tenant_id, worker_id, date)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS schedule_assignments_plant_date_idx
  ON schedule_assignments (tenant_id, assigned_plant_id, date);

-- 2. Plant Staffing Demands
CREATE TABLE IF NOT EXISTS plant_staffing_demands (
  id                  TEXT PRIMARY KEY,
  tenant_id           TEXT NOT NULL,
  plant_id            TEXT NOT NULL,
  date                DATE NOT NULL,
  worker_type         TEXT NOT NULL DEFAULT 'driver',
  workers_needed      INTEGER NOT NULL,
  source              TEXT NOT NULL DEFAULT 'manual',
  notes               TEXT,
  created_by_user_id  TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS plant_staffing_demands_lookup_idx
  ON plant_staffing_demands (tenant_id, plant_id, date, worker_type);

CREATE INDEX IF NOT EXISTS plant_staffing_demands_date_idx
  ON plant_staffing_demands (tenant_id, date);

-- 3. Shift Templates
CREATE TABLE IF NOT EXISTS shift_templates (
  id                  TEXT PRIMARY KEY,
  tenant_id           TEXT NOT NULL,
  name                TEXT NOT NULL,
  description         TEXT,
  worker_type         TEXT NOT NULL DEFAULT 'driver',
  plant_id            TEXT,
  effective_start     DATE NOT NULL,
  effective_end       DATE,
  is_active           BOOLEAN NOT NULL DEFAULT true,
  created_by_user_id  TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at          TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS shift_templates_tenant_idx
  ON shift_templates (tenant_id);

CREATE INDEX IF NOT EXISTS shift_templates_tenant_active_idx
  ON shift_templates (tenant_id, is_active);

-- 4. Shift Template Days
CREATE TABLE IF NOT EXISTS shift_template_days (
  id                  TEXT PRIMARY KEY,
  shift_template_id   TEXT NOT NULL,
  day_of_week         SMALLINT NOT NULL,
  start_time          TEXT NOT NULL,
  end_time            TEXT,
  deadhead_plant_id   TEXT,
  assigned_plant_id   TEXT
);

CREATE INDEX IF NOT EXISTS shift_template_days_template_idx
  ON shift_template_days (shift_template_id);

CREATE UNIQUE INDEX IF NOT EXISTS shift_template_days_unique_idx
  ON shift_template_days (shift_template_id, day_of_week);
