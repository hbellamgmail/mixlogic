-- Enforce plant recipe integrity after cleaning legacy seed/demo rows.

DELETE FROM plant_mix_materials pmm
WHERE NOT EXISTS (
  SELECT 1
  FROM plant_mixes pm
  WHERE pm.id = pmm.plant_mix_id
);

DELETE FROM plant_mix_materials pmm
WHERE NOT EXISTS (
  SELECT 1
  FROM plant_materials plm
  WHERE plm.id = pmm.plant_material_id
);

DELETE FROM plant_mix_materials pmm
USING plant_mixes pm, plant_materials plm
WHERE pmm.plant_mix_id = pm.id
  AND pmm.plant_material_id = plm.id
  AND pm.plant_id <> plm.plant_id;

DELETE FROM plant_mix_materials keep
USING plant_mix_materials dupe
WHERE keep.ctid < dupe.ctid
  AND keep.plant_mix_id = dupe.plant_mix_id
  AND keep.plant_material_id = dupe.plant_material_id;

DELETE FROM plant_mixes pm
WHERE NOT EXISTS (
  SELECT 1
  FROM plants p
  WHERE p.id = pm.plant_id
    AND p.deleted_at IS NULL
)
OR NOT EXISTS (
  SELECT 1
  FROM mixes m
  WHERE m.id = pm.mix_id
    AND m.deleted_at IS NULL
);

DELETE FROM plant_mix_materials pmm
WHERE NOT EXISTS (
  SELECT 1
  FROM plant_mixes pm
  WHERE pm.id = pmm.plant_mix_id
);

CREATE UNIQUE INDEX IF NOT EXISTS plant_mix_materials_plant_mix_material_idx
  ON plant_mix_materials (plant_mix_id, plant_material_id);

DO $$
BEGIN
  ALTER TABLE plant_mixes
    ADD CONSTRAINT plant_mixes_plant_fk
    FOREIGN KEY (plant_id) REFERENCES plants(id);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE plant_mixes
    ADD CONSTRAINT plant_mixes_mix_fk
    FOREIGN KEY (mix_id) REFERENCES mixes(id);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE plant_mix_materials
    ADD CONSTRAINT plant_mix_materials_plant_mix_fk
    FOREIGN KEY (plant_mix_id) REFERENCES plant_mixes(id) ON DELETE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE plant_mix_materials
    ADD CONSTRAINT plant_mix_materials_plant_material_fk
    FOREIGN KEY (plant_material_id) REFERENCES plant_materials(id);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
