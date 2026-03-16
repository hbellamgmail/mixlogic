-- Migration 0011: Customers and Jobs tables
-- Covers: Customer entity (full CRM fields), Job entity (construction project/site)

-- ================================================================
-- 1. CREATE TABLE customers
-- ================================================================

CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  external_id TEXT NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  dba TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  customer_type TEXT NOT NULL,
  parent_customer_id TEXT,

  -- Credit & Billing
  credit_status TEXT NOT NULL DEFAULT 'cod_only',
  credit_limit NUMERIC(12, 2) NOT NULL DEFAULT 0,
  credit_used NUMERIC(12, 2) NOT NULL DEFAULT 0,
  payment_terms TEXT NOT NULL DEFAULT 'cod',
  overdue_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  tax_exempt BOOLEAN NOT NULL DEFAULT FALSE,
  tax_exempt_cert_no TEXT,
  tax_exempt_expiry TIMESTAMPTZ,
  po_required BOOLEAN NOT NULL DEFAULT FALSE,

  -- Contact & Address
  billing_address JSONB,
  mailing_address JSONB,
  phone TEXT,
  email TEXT,
  website TEXT,

  -- Operational
  priority_tier TEXT NOT NULL DEFAULT 'standard',
  default_plant_id TEXT,
  sales_rep_id TEXT,

  -- Metrics
  ytd_volume_yd NUMERIC(12, 2) NOT NULL DEFAULT 0,
  lifetime_volume_yd NUMERIC(12, 2) NOT NULL DEFAULT 0,
  avg_margin_pct NUMERIC(5, 2),
  avg_site_wait_min NUMERIC(6, 1),

  -- Notes & Metadata
  notes TEXT,
  metadata JSONB,

  -- Lifecycle
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS customers_tenant_idx ON customers (tenant_id);
CREATE UNIQUE INDEX IF NOT EXISTS customers_tenant_external_idx ON customers (tenant_id, external_id);
CREATE UNIQUE INDEX IF NOT EXISTS customers_tenant_code_idx ON customers (tenant_id, code);
CREATE INDEX IF NOT EXISTS customers_status_idx ON customers (tenant_id, status);
CREATE INDEX IF NOT EXISTS customers_parent_idx ON customers (parent_customer_id);
CREATE INDEX IF NOT EXISTS customers_type_idx ON customers (tenant_id, customer_type);

-- ================================================================
-- 2. CREATE TABLE jobs
-- ================================================================

CREATE TABLE IF NOT EXISTS jobs (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  external_id TEXT NOT NULL,
  customer_id TEXT NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',

  -- Location
  site_address JSONB NOT NULL,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  county TEXT,
  access_notes TEXT,
  max_truck_size TEXT,

  -- Pour Info
  pour_type TEXT,
  placement_method TEXT,
  segment TEXT,
  default_mix_id TEXT,
  estimated_volume_yd NUMERIC(10, 2),
  delivered_volume_yd NUMERIC(10, 2) NOT NULL DEFAULT 0,

  -- Scheduling
  start_date DATE,
  estimated_end_date DATE,
  preferred_delivery_window TEXT,
  load_spacing_min INTEGER,

  -- Commercial
  po_number TEXT,
  contract_id TEXT,

  -- Compliance
  is_dot_job BOOLEAN NOT NULL DEFAULT FALSE,
  is_prevailing_wage BOOLEAN NOT NULL DEFAULT FALSE,

  -- Operations
  default_plant_id TEXT,
  travel_time_min INTEGER,
  site_contact_name TEXT,
  site_contact_phone TEXT,
  sales_rep_id TEXT,

  -- Notes & Metadata
  notes TEXT,
  metadata JSONB,

  -- Lifecycle
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS jobs_tenant_idx ON jobs (tenant_id);
CREATE UNIQUE INDEX IF NOT EXISTS jobs_tenant_external_idx ON jobs (tenant_id, external_id);
CREATE UNIQUE INDEX IF NOT EXISTS jobs_tenant_code_idx ON jobs (tenant_id, code);
CREATE INDEX IF NOT EXISTS jobs_customer_idx ON jobs (customer_id);
CREATE INDEX IF NOT EXISTS jobs_status_idx ON jobs (tenant_id, status);
CREATE INDEX IF NOT EXISTS jobs_segment_idx ON jobs (tenant_id, segment);
