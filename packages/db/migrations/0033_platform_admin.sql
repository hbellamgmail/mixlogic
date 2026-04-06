ALTER TABLE users
  ADD COLUMN platform_role TEXT NOT NULL DEFAULT 'member';

CREATE INDEX users_platform_role_idx ON users(platform_role);

UPDATE users
SET platform_role = 'platform_admin',
    updated_at = NOW()
WHERE id IN ('usr_demo_admin_001', 'usr_prod_admin_001')
   OR email IN ('admin@demo.dcop.dev', 'davidxqwen@gmail.com');
