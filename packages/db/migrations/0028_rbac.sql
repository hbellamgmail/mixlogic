-- 0028_rbac.sql
-- RBAC foundation: roles, user_roles, user_plant_scope, audit_log

/* ------------------------------------------------------------------ */
/*  Roles (preset + custom per tenant)                                 */
/* ------------------------------------------------------------------ */

CREATE TABLE IF NOT EXISTS roles (
  id            text PRIMARY KEY,
  tenant_id     text NOT NULL,
  slug          text NOT NULL,
  name          text NOT NULL,
  description   text,
  is_system     boolean NOT NULL DEFAULT false,
  permissions   jsonb NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  deleted_at    timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS roles_tenant_slug_idx
  ON roles (tenant_id, slug);
CREATE INDEX IF NOT EXISTS roles_tenant_idx
  ON roles (tenant_id);
CREATE INDEX IF NOT EXISTS roles_is_system_idx
  ON roles (tenant_id, is_system);

/* ------------------------------------------------------------------ */
/*  User ↔ Role (many-to-many)                                        */
/* ------------------------------------------------------------------ */

CREATE TABLE IF NOT EXISTS user_roles (
  id            text PRIMARY KEY,
  user_id       text NOT NULL,
  role_id       text NOT NULL,
  assigned_by   text,
  assigned_at   timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS user_roles_user_role_idx
  ON user_roles (user_id, role_id);
CREATE INDEX IF NOT EXISTS user_roles_user_idx
  ON user_roles (user_id);
CREATE INDEX IF NOT EXISTS user_roles_role_idx
  ON user_roles (role_id);

/* ------------------------------------------------------------------ */
/*  User ↔ Plant scope (which plants can this user see?)               */
/* ------------------------------------------------------------------ */

CREATE TABLE IF NOT EXISTS user_plant_scope (
  id            text PRIMARY KEY,
  user_id       text NOT NULL,
  plant_id      text NOT NULL,
  assigned_by   text,
  assigned_at   timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS user_plant_scope_user_plant_idx
  ON user_plant_scope (user_id, plant_id);
CREATE INDEX IF NOT EXISTS user_plant_scope_user_idx
  ON user_plant_scope (user_id);
CREATE INDEX IF NOT EXISTS user_plant_scope_plant_idx
  ON user_plant_scope (plant_id);

/* ------------------------------------------------------------------ */
/*  Audit log (append-only, immutable)                                 */
/* ------------------------------------------------------------------ */

CREATE TABLE IF NOT EXISTS audit_log (
  id            text PRIMARY KEY,
  tenant_id     text NOT NULL,
  user_id       text NOT NULL,
  resource      text NOT NULL,
  action        text NOT NULL,
  entity_type   text,
  entity_id     text,
  detail        jsonb,
  ip_address    text,
  user_agent    text,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS audit_log_tenant_time_idx
  ON audit_log (tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS audit_log_user_time_idx
  ON audit_log (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS audit_log_resource_idx
  ON audit_log (tenant_id, resource, created_at DESC);
CREATE INDEX IF NOT EXISTS audit_log_entity_idx
  ON audit_log (tenant_id, entity_type, entity_id);
