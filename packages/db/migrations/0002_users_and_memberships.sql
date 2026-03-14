-- 0002_users_and_memberships.sql
-- Add users and tenant_memberships tables for multi-user auth support.

CREATE TABLE IF NOT EXISTS users (
  id text PRIMARY KEY,
  workos_user_id text,
  email text NOT NULL,
  name text NOT NULL,
  avatar_url text,
  status text NOT NULL DEFAULT 'active',
  last_login_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS users_email_idx ON users (email);
CREATE UNIQUE INDEX IF NOT EXISTS users_workos_idx ON users (workos_user_id) WHERE workos_user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS users_status_idx ON users (status);

CREATE TABLE IF NOT EXISTS tenant_memberships (
  id text PRIMARY KEY,
  tenant_id text NOT NULL,
  user_id text NOT NULL,
  role text NOT NULL DEFAULT 'viewer',
  invited_by text,
  invited_at timestamptz NOT NULL DEFAULT now(),
  accepted_at timestamptz,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS memberships_tenant_idx ON tenant_memberships (tenant_id);
CREATE INDEX IF NOT EXISTS memberships_user_idx ON tenant_memberships (user_id);
CREATE UNIQUE INDEX IF NOT EXISTS memberships_tenant_user_idx ON tenant_memberships (tenant_id, user_id);
CREATE INDEX IF NOT EXISTS memberships_status_idx ON tenant_memberships (status);
