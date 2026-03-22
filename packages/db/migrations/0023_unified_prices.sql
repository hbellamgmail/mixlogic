-- Migration 0023: Unified pricing table
-- Consolidates mix list prices, plant-mix prices, extra calc rates,
-- and additive prices into a single polymorphic table with scope-based
-- waterfall resolution.

CREATE TABLE IF NOT EXISTS prices (
  id                TEXT PRIMARY KEY,
  tenant_id         TEXT NOT NULL,
  product_type      TEXT NOT NULL,          -- mix | additive | extra
  product_id        TEXT NOT NULL,
  scope             TEXT NOT NULL,          -- base | area | plant | customer | job
  scope_id          TEXT,                   -- NULL for base scope
  price_per_unit    NUMERIC(10, 2),
  calc_rate         NUMERIC(10, 4),
  calc_method       TEXT,
  calc_threshold    NUMERIC(10, 2),
  waived            BOOLEAN NOT NULL DEFAULT FALSE,
  min_quantity      NUMERIC(10, 2),
  effective_from    DATE NOT NULL,
  effective_to      DATE,
  status            TEXT NOT NULL DEFAULT 'draft',
  notes             TEXT,
  created_by        TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at        TIMESTAMPTZ,

  -- Base scope must have NULL scope_id, all others non-null
  CONSTRAINT prices_scope_id_check CHECK (
    (scope = 'base' AND scope_id IS NULL) OR
    (scope <> 'base' AND scope_id IS NOT NULL)
  ),
  -- Mix/additive must have price_per_unit
  CONSTRAINT prices_product_price_check CHECK (
    product_type = 'extra' OR price_per_unit IS NOT NULL
  ),
  -- Extra must have calc_rate or be waived
  CONSTRAINT prices_extra_rate_check CHECK (
    product_type <> 'extra' OR calc_rate IS NOT NULL OR waived = TRUE
  ),
  -- effective_to >= effective_from
  CONSTRAINT prices_date_range_check CHECK (
    effective_to IS NULL OR effective_to >= effective_from
  )
);

-- Standard tenant index
CREATE INDEX IF NOT EXISTS prices_tenant_idx
  ON prices (tenant_id);

-- Resolution hot path: product lookup
CREATE INDEX IF NOT EXISTS prices_tenant_product_idx
  ON prices (tenant_id, product_type, product_id);

-- Scope-based UI views
CREATE INDEX IF NOT EXISTS prices_tenant_scope_idx
  ON prices (tenant_id, scope, scope_id);

-- Effective date range queries
CREATE INDEX IF NOT EXISTS prices_effective_idx
  ON prices (tenant_id, effective_from, effective_to);

-- Partial unique: prevent duplicate active rows for same product+scope+quantity+effective_from
CREATE UNIQUE INDEX IF NOT EXISTS prices_unique_active_idx
  ON prices (tenant_id, product_type, product_id, scope, COALESCE(scope_id, ''), COALESCE(min_quantity::text, ''), effective_from)
  WHERE deleted_at IS NULL;
