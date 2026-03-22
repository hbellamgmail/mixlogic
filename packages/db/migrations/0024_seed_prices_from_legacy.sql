-- Migration 0024: Seed prices table from legacy pricing columns
-- Copies existing pricing data into the unified prices table.
-- Idempotent via ON CONFLICT DO NOTHING.

-- 1. Mixes → base-scope prices (listPricePerUnit)
INSERT INTO prices (id, tenant_id, product_type, product_id, scope, scope_id,
  price_per_unit, effective_from, status, created_at, updated_at)
SELECT
  'prc_' || substr(md5(random()::text), 1, 16),
  m.tenant_id, 'mix', m.id, 'base', NULL,
  m.list_price_per_unit, '2020-01-01', 'active', NOW(), NOW()
FROM mixes m
WHERE m.list_price_per_unit IS NOT NULL
  AND m.deleted_at IS NULL
ON CONFLICT (tenant_id, product_type, product_id, scope, COALESCE(scope_id, ''), COALESCE(min_quantity::text, ''), effective_from)
  WHERE deleted_at IS NULL
DO NOTHING;

-- 2. PlantMixes → plant-scope prices (plantPricePerUnit)
INSERT INTO prices (id, tenant_id, product_type, product_id, scope, scope_id,
  price_per_unit, effective_from, status, created_at, updated_at)
SELECT
  'prc_' || substr(md5(random()::text), 1, 16),
  pm.tenant_id, 'mix', pm.mix_id, 'plant', pm.plant_id,
  pm.plant_price_per_unit, '2020-01-01', 'active', NOW(), NOW()
FROM plant_mixes pm
WHERE pm.plant_price_per_unit IS NOT NULL
ON CONFLICT (tenant_id, product_type, product_id, scope, COALESCE(scope_id, ''), COALESCE(min_quantity::text, ''), effective_from)
  WHERE deleted_at IS NULL
DO NOTHING;

-- 3. Additives → base-scope prices (pricePerUnit)
INSERT INTO prices (id, tenant_id, product_type, product_id, scope, scope_id,
  price_per_unit, effective_from, status, created_at, updated_at)
SELECT
  'prc_' || substr(md5(random()::text), 1, 16),
  a.tenant_id, 'additive', a.id, 'base', NULL,
  a.price_per_unit, '2020-01-01', 'active', NOW(), NOW()
FROM additives a
WHERE a.deleted_at IS NULL
ON CONFLICT (tenant_id, product_type, product_id, scope, COALESCE(scope_id, ''), COALESCE(min_quantity::text, ''), effective_from)
  WHERE deleted_at IS NULL
DO NOTHING;

-- 4. Extras → base-scope prices (calcRate + calcMethod + calcThreshold)
INSERT INTO prices (id, tenant_id, product_type, product_id, scope, scope_id,
  calc_rate, calc_method, calc_threshold, effective_from, status, created_at, updated_at)
SELECT
  'prc_' || substr(md5(random()::text), 1, 16),
  e.tenant_id, 'extra', e.id, 'base', NULL,
  e.calc_rate, e.calc_method, e.calc_threshold, '2020-01-01', 'active', NOW(), NOW()
FROM extras e
WHERE e.deleted_at IS NULL
ON CONFLICT (tenant_id, product_type, product_id, scope, COALESCE(scope_id, ''), COALESCE(min_quantity::text, ''), effective_from)
  WHERE deleted_at IS NULL
DO NOTHING;
