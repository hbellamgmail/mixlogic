-- Enhance materials with subcategory, multi-UOM, and type-specific properties

-- Add sub_type for material classification within type
ALTER TABLE materials ADD COLUMN IF NOT EXISTS sub_type TEXT;

-- Replace single unit_of_measure with four context-specific UOMs
ALTER TABLE materials ADD COLUMN IF NOT EXISTS batch_uom TEXT;
ALTER TABLE materials ADD COLUMN IF NOT EXISTS inventory_uom TEXT;
ALTER TABLE materials ADD COLUMN IF NOT EXISTS dosage_uom TEXT;
ALTER TABLE materials ADD COLUMN IF NOT EXISTS purchase_uom TEXT;
ALTER TABLE materials ADD COLUMN IF NOT EXISTS batch_to_inventory_factor NUMERIC(12,8);

-- Type-specific properties (JSONB — discriminated by material_type)
ALTER TABLE materials ADD COLUMN IF NOT EXISTS properties JSONB;

-- Migrate existing unit_of_measure into batch_uom and default the others
UPDATE materials SET
  batch_uom = unit_of_measure,
  inventory_uom = CASE
    WHEN material_type IN ('cement', 'scm', 'coarse_aggregate', 'fine_aggregate') THEN 'tons'
    WHEN material_type IN ('admixture') THEN 'gal'
    WHEN material_type = 'water' THEN 'gal'
    ELSE unit_of_measure
  END,
  dosage_uom = CASE
    WHEN material_type IN ('cement', 'scm', 'coarse_aggregate', 'fine_aggregate') THEN 'lbs/yd'
    WHEN material_type = 'admixture' THEN 'fl_oz/cwt'
    WHEN material_type = 'water' THEN 'gal/yd'
    WHEN material_type = 'fiber' THEN 'lbs/yd'
    WHEN material_type = 'pigment' THEN 'lbs/yd'
    ELSE unit_of_measure
  END,
  purchase_uom = CASE
    WHEN material_type IN ('cement', 'scm', 'coarse_aggregate', 'fine_aggregate') THEN 'tons'
    WHEN material_type IN ('admixture') THEN 'gal'
    WHEN material_type = 'water' THEN 'gal'
    ELSE unit_of_measure
  END,
  batch_to_inventory_factor = CASE
    WHEN material_type IN ('cement', 'scm', 'coarse_aggregate', 'fine_aggregate') THEN 0.0005    -- lbs -> tons (1/2000)
    WHEN material_type = 'admixture' THEN 0.0078125                                              -- fl_oz -> gal (1/128)
    WHEN material_type = 'water' THEN 0.1198                                                     -- lbs -> gal (1/8.33)
    ELSE 1.0
  END
WHERE batch_uom IS NULL;

-- Make new UOM columns NOT NULL after migration
ALTER TABLE materials ALTER COLUMN batch_uom SET NOT NULL;
ALTER TABLE materials ALTER COLUMN inventory_uom SET NOT NULL;
ALTER TABLE materials ALTER COLUMN dosage_uom SET NOT NULL;
ALTER TABLE materials ALTER COLUMN purchase_uom SET NOT NULL;

-- Drop old column (after migration)
ALTER TABLE materials DROP COLUMN IF EXISTS unit_of_measure;

-- Add current_moisture_pct to plant_materials for aggregate moisture tracking
ALTER TABLE plant_materials ADD COLUMN IF NOT EXISTS current_moisture_pct NUMERIC(5,3);
