-- 0032_membership_scoped_auth.sql
-- Add membership-scoped RBAC and plant-scope assignments.

ALTER TABLE user_roles
  ADD COLUMN IF NOT EXISTS membership_id text;

UPDATE user_roles AS ur
SET membership_id = tm.id
FROM roles AS r,
     tenant_memberships AS tm
WHERE ur.role_id = r.id
  AND tm.user_id = ur.user_id
  AND tm.tenant_id = r.tenant_id
  AND ur.membership_id IS NULL;

ALTER TABLE user_roles
  ALTER COLUMN membership_id SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS user_roles_membership_role_idx
  ON user_roles (membership_id, role_id);
CREATE INDEX IF NOT EXISTS user_roles_membership_idx
  ON user_roles (membership_id);

ALTER TABLE user_plant_scope
  ADD COLUMN IF NOT EXISTS membership_id text;

UPDATE user_plant_scope AS ups
SET membership_id = tm.id
FROM plants AS p,
     tenant_memberships AS tm
WHERE ups.plant_id = p.id
  AND tm.user_id = ups.user_id
  AND tm.tenant_id = p.tenant_id
  AND ups.membership_id IS NULL;

ALTER TABLE user_plant_scope
  ALTER COLUMN membership_id SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS user_plant_scope_membership_plant_idx
  ON user_plant_scope (membership_id, plant_id);
CREATE INDEX IF NOT EXISTS user_plant_scope_membership_idx
  ON user_plant_scope (membership_id);
