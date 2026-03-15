-- Workers table: unified personnel (drivers, mechanics, helpers, yard workers)
CREATE TABLE IF NOT EXISTS workers (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  external_id TEXT NOT NULL,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  initials TEXT NOT NULL DEFAULT '',
  worker_type TEXT NOT NULL DEFAULT 'driver',
  status TEXT NOT NULL DEFAULT 'active',
  phone TEXT,
  email TEXT,
  emergency_contact_name TEXT,
  emergency_contact_phone TEXT,
  cdl_number TEXT,
  cdl_expiry TIMESTAMP,
  medical_cert_expiry TIMESTAMP,
  home_plant_id TEXT NOT NULL,
  default_start_time TEXT NOT NULL DEFAULT '05:00',
  hours_daily_limit DOUBLE PRECISION,
  hours_weekly_limit DOUBLE PRECISION,
  hours_used_today DOUBLE PRECISION,
  hours_used_this_week DOUBLE PRECISION,
  pay_rate_type TEXT NOT NULL DEFAULT 'hourly',
  pay_rate DOUBLE PRECISION NOT NULL DEFAULT 0,
  payroll_id TEXT,
  payroll_system TEXT,
  hire_date TIMESTAMP,
  certifications JSONB NOT NULL DEFAULT '[]',
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMP
);

CREATE INDEX IF NOT EXISTS workers_tenant_idx ON workers (tenant_id);
CREATE UNIQUE INDEX IF NOT EXISTS workers_tenant_external_idx ON workers (tenant_id, external_id);
CREATE INDEX IF NOT EXISTS workers_home_plant_idx ON workers (home_plant_id);
CREATE INDEX IF NOT EXISTS workers_type_idx ON workers (tenant_id, worker_type);
CREATE INDEX IF NOT EXISTS workers_status_idx ON workers (tenant_id, status);
