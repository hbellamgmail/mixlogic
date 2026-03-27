-- 0030_seed_real_admin.sql
-- Replace placeholder admin with real credentials.

UPDATE users
SET email = 'davidxqwen@gmail.com',
    name  = 'David Wen',
    updated_at = now()
WHERE id = 'usr_prod_admin_001';

UPDATE tenants
SET name = 'ReadyMix Copilot'
WHERE id = 'tnt_prod_001' AND name = '{{TENANT_NAME}}';
