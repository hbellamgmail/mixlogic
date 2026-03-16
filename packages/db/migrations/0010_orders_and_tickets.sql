-- Migration 0010: Orders table, Tickets expansion, join tables
-- Covers: Order entity (new), Ticket expansion (45+ new columns), TicketExtra, TicketAdditive

-- ================================================================
-- 1. CREATE TABLE orders
-- ================================================================

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  external_id TEXT NOT NULL,
  order_number TEXT NOT NULL,
  business_line TEXT NOT NULL DEFAULT 'ready_mix',
  order_type TEXT NOT NULL DEFAULT 'standard',
  status TEXT NOT NULL DEFAULT 'draft',

  -- Customer & Job
  customer_id TEXT NOT NULL,
  job_id TEXT,
  mix_id TEXT NOT NULL,
  additive_ids TEXT[] NOT NULL DEFAULT '{}',

  -- Quantity
  quantity_ordered DOUBLE PRECISION NOT NULL,
  quantity_delivered DOUBLE PRECISION NOT NULL DEFAULT 0,
  quantity_unit TEXT NOT NULL DEFAULT 'yd',
  load_size DOUBLE PRECISION,
  load_spacing_min INTEGER,

  -- Pour
  pour_type TEXT,
  placement_method TEXT,

  -- Scheduling
  delivery_date DATE NOT NULL,
  requested_time TIMESTAMPTZ NOT NULL,
  priority TEXT NOT NULL DEFAULT 'normal',

  -- Site Contact
  site_contact_name TEXT,
  site_contact_phone TEXT,

  -- Commercial
  po_number TEXT,
  quote_id TEXT,
  special_instructions TEXT,

  -- Lifecycle
  cancelled_at TIMESTAMPTZ,
  cancel_reason TEXT,
  hold_reason TEXT,

  -- People
  sales_rep_id TEXT,
  created_by_user_id TEXT,

  -- AI-native
  created_by TEXT NOT NULL DEFAULT 'manual',
  copilot_reasoning TEXT,
  copilot_confidence DOUBLE PRECISION,

  -- Notes & Metadata
  notes TEXT,
  metadata JSONB,

  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS orders_tenant_idx ON orders (tenant_id);
CREATE UNIQUE INDEX IF NOT EXISTS orders_tenant_external_idx ON orders (tenant_id, external_id);
CREATE UNIQUE INDEX IF NOT EXISTS orders_tenant_order_number_idx ON orders (tenant_id, order_number);
CREATE INDEX IF NOT EXISTS orders_status_idx ON orders (tenant_id, status);
CREATE INDEX IF NOT EXISTS orders_delivery_date_idx ON orders (tenant_id, delivery_date);
CREATE INDEX IF NOT EXISTS orders_customer_idx ON orders (customer_id);
CREATE INDEX IF NOT EXISTS orders_job_idx ON orders (job_id);

-- ================================================================
-- 2. ALTER TABLE tickets — add new columns
-- ================================================================

-- Identity
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS ticket_number TEXT NOT NULL DEFAULT '';

-- Relationships
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS job_id TEXT;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS driver_id TEXT;

-- Load info
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS load_number INTEGER;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS total_loads INTEGER;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS quantity_ordered DOUBLE PRECISION;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS quantity_batched DOUBLE PRECISION;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS quantity_discharged DOUBLE PRECISION;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS quantity_returned DOUBLE PRECISION;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS cumulative_delivered DOUBLE PRECISION;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS quantity_unit TEXT NOT NULL DEFAULT 'yd';

-- Billing status
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS billing_status TEXT NOT NULL DEFAULT 'unbilled';

-- Additional timestamps
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS assigned_time TIMESTAMPTZ;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS water_added_time TIMESTAMPTZ;

-- Batch data
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS target_weights JSONB;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS water_total DOUBLE PRECISION;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS water_withheld DOUBLE PRECISION;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS max_water_allowed_at_site DOUBLE PRECISION;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS water_added_at_site DOUBLE PRECISION;

-- QC
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS air_content DOUBLE PRECISION;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS concrete_temperature DOUBLE PRECISION;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS ambient_temperature DOUBLE PRECISION;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS unit_weight DOUBLE PRECISION;

-- ASTM C94
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS time_limit_for_discharge INTEGER;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS discharge_time_exceeded BOOLEAN NOT NULL DEFAULT FALSE;

-- Asphalt
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS gross_weight_lbs DOUBLE PRECISION;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS tare_weight_lbs DOUBLE PRECISION;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS net_weight_lbs DOUBLE PRECISION;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS hma_temperature_f DOUBLE PRECISION;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS ac_content_pct DOUBLE PRECISION;

-- Return tracking
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS return_reason TEXT;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS return_notes TEXT;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS return_disposition TEXT;

-- Rejection
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS rejected_at TIMESTAMPTZ;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS reject_reason TEXT;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS reject_notes TEXT;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS reject_fault TEXT;

-- Cancellation
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS cancelled_by TEXT;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS cancel_reason TEXT;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS cancel_charge_type TEXT;

-- Void
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS voided_at TIMESTAMPTZ;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS voided_by TEXT;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS void_reason TEXT;

-- Proof of delivery
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS customer_signature TEXT;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS signed_by_name TEXT;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS signed_at TIMESTAMPTZ;

-- Wait & fees
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS wait_time_min DOUBLE PRECISION;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS is_short_load BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS is_overtime BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS short_load_fee NUMERIC(10, 2);
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS wait_time_fee NUMERIC(10, 2);
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS overtime_surcharge NUMERIC(10, 2);

-- Notes
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS notes TEXT;

-- Lifecycle timestamps (backfill existing rows)
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

-- New indexes on tickets
CREATE UNIQUE INDEX IF NOT EXISTS tickets_tenant_external_idx ON tickets (tenant_id, external_id);
CREATE UNIQUE INDEX IF NOT EXISTS tickets_tenant_ticket_number_idx ON tickets (tenant_id, ticket_number);
CREATE INDEX IF NOT EXISTS tickets_order_idx ON tickets (order_id);
CREATE INDEX IF NOT EXISTS tickets_status_idx ON tickets (tenant_id, status);
CREATE INDEX IF NOT EXISTS tickets_billing_status_idx ON tickets (tenant_id, billing_status);
CREATE INDEX IF NOT EXISTS tickets_driver_idx ON tickets (driver_id);
CREATE INDEX IF NOT EXISTS tickets_customer_idx ON tickets (customer_id);

-- ================================================================
-- 3. CREATE TABLE ticket_extras
-- ================================================================

CREATE TABLE IF NOT EXISTS ticket_extras (
  id TEXT PRIMARY KEY,
  ticket_id TEXT NOT NULL,
  extra_id TEXT NOT NULL,
  quantity DOUBLE PRECISION NOT NULL DEFAULT 1,
  unit_price NUMERIC(10, 2) NOT NULL,
  amount NUMERIC(10, 2) NOT NULL,
  waived BOOLEAN NOT NULL DEFAULT FALSE,
  waived_by TEXT,
  notes TEXT
);

CREATE INDEX IF NOT EXISTS ticket_extras_ticket_idx ON ticket_extras (ticket_id);
CREATE INDEX IF NOT EXISTS ticket_extras_extra_idx ON ticket_extras (extra_id);

-- ================================================================
-- 4. CREATE TABLE ticket_additives
-- ================================================================

CREATE TABLE IF NOT EXISTS ticket_additives (
  id TEXT PRIMARY KEY,
  ticket_id TEXT NOT NULL,
  additive_id TEXT NOT NULL,
  dosage DOUBLE PRECISION NOT NULL,
  dosage_uom TEXT NOT NULL,
  notes TEXT
);

CREATE INDEX IF NOT EXISTS ticket_additives_ticket_idx ON ticket_additives (ticket_id);
CREATE INDEX IF NOT EXISTS ticket_additives_additive_idx ON ticket_additives (additive_id);
