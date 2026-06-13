-- No hard deletes in the products section: plant_materials and plant_mixes now
-- soft-delete via deleted_at, matching every other catalog entity. Their unique
-- indexes become partial (WHERE deleted_at IS NULL) so a (plant, material) or
-- (plant, mix) pairing can be re-created after the old one is soft-deleted.
--
-- This also retrofits the parent catalog tables (materials, mixes, extras,
-- additives). They already soft-deleted, but their unique indexes were never made
-- partial (migration 0007 only fixed workers/areas/trucks) — so a soft-deleted
-- code/external_id could never be reused. Making them partial closes that gap.

-- plant_materials -----------------------------------------------------------
alter table plant_materials add column if not exists deleted_at timestamptz;

drop index if exists plant_materials_plant_material_idx;
create unique index plant_materials_plant_material_idx
  on plant_materials (plant_id, material_id) where deleted_at is null;

-- plant_mixes ---------------------------------------------------------------
alter table plant_mixes add column if not exists deleted_at timestamptz;

drop index if exists plant_mixes_plant_mix_idx;
create unique index plant_mixes_plant_mix_idx
  on plant_mixes (plant_id, mix_id) where deleted_at is null;

-- Parent catalog tables: make unique indexes soft-delete-aware ---------------
drop index if exists materials_tenant_code_idx;
create unique index materials_tenant_code_idx
  on materials (tenant_id, code) where deleted_at is null;
drop index if exists materials_tenant_external_idx;
create unique index materials_tenant_external_idx
  on materials (tenant_id, external_id) where deleted_at is null;

drop index if exists mixes_tenant_code_idx;
create unique index mixes_tenant_code_idx
  on mixes (tenant_id, code) where deleted_at is null;
drop index if exists mixes_tenant_external_idx;
create unique index mixes_tenant_external_idx
  on mixes (tenant_id, external_id) where deleted_at is null;

drop index if exists extras_tenant_code_idx;
create unique index extras_tenant_code_idx
  on extras (tenant_id, code) where deleted_at is null;
drop index if exists extras_tenant_external_idx;
create unique index extras_tenant_external_idx
  on extras (tenant_id, external_id) where deleted_at is null;

drop index if exists additives_tenant_code_idx;
create unique index additives_tenant_code_idx
  on additives (tenant_id, code) where deleted_at is null;
drop index if exists additives_tenant_external_idx;
create unique index additives_tenant_external_idx
  on additives (tenant_id, external_id) where deleted_at is null;
