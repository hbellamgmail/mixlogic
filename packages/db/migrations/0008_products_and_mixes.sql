-- Materials: tenant-wide raw ingredients catalog
CREATE TABLE IF NOT EXISTS materials (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  external_id TEXT NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  material_type TEXT NOT NULL,
  unit_of_measure TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS materials_tenant_idx ON materials (tenant_id);
CREATE UNIQUE INDEX IF NOT EXISTS materials_tenant_external_idx ON materials (tenant_id, external_id);
CREATE UNIQUE INDEX IF NOT EXISTS materials_tenant_code_idx ON materials (tenant_id, code);
CREATE INDEX IF NOT EXISTS materials_type_idx ON materials (tenant_id, material_type);

-- Plant Materials: plant-specific source, cost, inventory per material
CREATE TABLE IF NOT EXISTS plant_materials (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  plant_id TEXT NOT NULL,
  material_id TEXT NOT NULL,
  supplier TEXT,
  source TEXT,
  cost_per_unit NUMERIC(10,4) NOT NULL,
  storage_location TEXT,
  capacity NUMERIC(10,2),
  current_level NUMERIC(10,2),
  reorder_point NUMERIC(10,2),
  specific_gravity NUMERIC(6,4),
  absorption_pct NUMERIC(5,3),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS plant_materials_tenant_idx ON plant_materials (tenant_id);
CREATE INDEX IF NOT EXISTS plant_materials_plant_idx ON plant_materials (plant_id);
CREATE UNIQUE INDEX IF NOT EXISTS plant_materials_plant_material_idx ON plant_materials (plant_id, material_id);

-- Mixes: customer-facing product catalog
CREATE TABLE IF NOT EXISTS mixes (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  external_id TEXT NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  business_line TEXT NOT NULL DEFAULT 'ready_mix',
  status TEXT NOT NULL DEFAULT 'active',
  specs JSONB NOT NULL,
  spec_type TEXT NOT NULL DEFAULT 'performance',
  dot_spec TEXT,
  category TEXT,
  tags TEXT[] NOT NULL DEFAULT '{}',
  special_instructions TEXT,
  list_price_per_unit NUMERIC(10,2),
  unit_of_measure TEXT NOT NULL DEFAULT 'yd',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS mixes_tenant_idx ON mixes (tenant_id);
CREATE UNIQUE INDEX IF NOT EXISTS mixes_tenant_external_idx ON mixes (tenant_id, external_id);
CREATE UNIQUE INDEX IF NOT EXISTS mixes_tenant_code_idx ON mixes (tenant_id, code);
CREATE INDEX IF NOT EXISTS mixes_business_line_idx ON mixes (tenant_id, business_line);
CREATE INDEX IF NOT EXISTS mixes_status_idx ON mixes (tenant_id, status);

-- Plant Mixes: plant-specific recipe headers
CREATE TABLE IF NOT EXISTS plant_mixes (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  plant_id TEXT NOT NULL,
  mix_id TEXT NOT NULL,
  plant_mix_code TEXT NOT NULL,
  material_cost_per_unit NUMERIC(10,2),
  plant_price_per_unit NUMERIC(10,2),
  available BOOLEAN NOT NULL DEFAULT TRUE,
  seasonal BOOLEAN NOT NULL DEFAULT FALSE,
  season_start TEXT,
  season_end TEXT,
  dot_approved BOOLEAN NOT NULL DEFAULT FALSE,
  dot_jmf_number TEXT,
  dot_approval_expiry DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS plant_mixes_tenant_idx ON plant_mixes (tenant_id);
CREATE INDEX IF NOT EXISTS plant_mixes_plant_idx ON plant_mixes (plant_id);
CREATE INDEX IF NOT EXISTS plant_mixes_mix_idx ON plant_mixes (mix_id);
CREATE UNIQUE INDEX IF NOT EXISTS plant_mixes_plant_mix_idx ON plant_mixes (plant_id, mix_id);

-- Plant Mix Materials: recipe line items (junction table)
CREATE TABLE IF NOT EXISTS plant_mix_materials (
  id TEXT PRIMARY KEY,
  plant_mix_id TEXT NOT NULL,
  plant_material_id TEXT NOT NULL,
  quantity_per_unit NUMERIC(10,4) NOT NULL,
  quantity_uom TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  notes TEXT
);

CREATE INDEX IF NOT EXISTS plant_mix_materials_plant_mix_idx ON plant_mix_materials (plant_mix_id);
CREATE INDEX IF NOT EXISTS plant_mix_materials_plant_material_idx ON plant_mix_materials (plant_material_id);

-- Extras: surcharges, fees, services
CREATE TABLE IF NOT EXISTS extras (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  external_id TEXT NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  extra_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  calc_method TEXT NOT NULL,
  calc_rate NUMERIC(10,4) NOT NULL,
  calc_threshold NUMERIC(10,2),
  trigger TEXT NOT NULL,
  applies_on_days INTEGER[],
  applies_after_hour INTEGER,
  applies_before_hour INTEGER,
  waivable BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS extras_tenant_idx ON extras (tenant_id);
CREATE UNIQUE INDEX IF NOT EXISTS extras_tenant_external_idx ON extras (tenant_id, external_id);
CREATE UNIQUE INDEX IF NOT EXISTS extras_tenant_code_idx ON extras (tenant_id, code);
CREATE INDEX IF NOT EXISTS extras_type_idx ON extras (tenant_id, extra_type);

-- Additives: customer-facing mix modifiers
CREATE TABLE IF NOT EXISTS additives (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  external_id TEXT NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  default_material_id TEXT,
  default_dosage TEXT,
  unit_of_measure TEXT NOT NULL,
  price_per_unit NUMERIC(10,2) NOT NULL,
  compatible_mix_ids TEXT[],
  affects_drum_time BOOLEAN NOT NULL DEFAULT FALSE,
  drum_time_adjust_min INTEGER,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS additives_tenant_idx ON additives (tenant_id);
CREATE UNIQUE INDEX IF NOT EXISTS additives_tenant_external_idx ON additives (tenant_id, external_id);
CREATE UNIQUE INDEX IF NOT EXISTS additives_tenant_code_idx ON additives (tenant_id, code);
CREATE INDEX IF NOT EXISTS additives_material_idx ON additives (default_material_id);

-- Add plant_mix_id to tickets for tracking which plant recipe was used
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS plant_mix_id TEXT;
