-- 0029_tenant_onboarding_seed.sql
-- Seed the production tenant, first admin user, membership, and RBAC roles.
-- This runs once during initial deployment. The admin logs in via WorkOS
-- and their account is linked by email — no self-registration.
--
-- Replace placeholders before running:
--   • ADMIN_EMAIL  → the real admin email
--   • ADMIN_NAME   → the real admin display name
--   • TENANT_NAME  → the customer's company name
--
-- After running, the admin visits the app, signs in via WorkOS, and gets
-- linked automatically because their email matches the pre-created user.

/* ------------------------------------------------------------------ */
/*  Tenant                                                             */
/* ------------------------------------------------------------------ */

INSERT INTO tenants (id, slug, name, timezone, status, plan_tier, created_at)
VALUES (
  'tnt_prod_001',
  'readymix-prod',
  '{{TENANT_NAME}}',
  'America/Chicago',
  'active',
  'professional',
  now()
)
ON CONFLICT (id) DO NOTHING;

/* ------------------------------------------------------------------ */
/*  First admin user                                                   */
/* ------------------------------------------------------------------ */

INSERT INTO users (id, email, name, status, created_at, updated_at)
VALUES (
  'usr_prod_admin_001',
  '{{ADMIN_EMAIL}}',
  '{{ADMIN_NAME}}',
  'active',
  now(),
  now()
)
ON CONFLICT (id) DO NOTHING;

/* ------------------------------------------------------------------ */
/*  Tenant membership (admin role on legacy membership)                */
/* ------------------------------------------------------------------ */

INSERT INTO tenant_memberships (id, tenant_id, user_id, role, status, accepted_at, created_at, updated_at)
VALUES (
  'mbr_prod_admin_001',
  'tnt_prod_001',
  'usr_prod_admin_001',
  'admin',
  'active',
  now(),
  now(),
  now()
)
ON CONFLICT (id) DO NOTHING;

/* ------------------------------------------------------------------ */
/*  Preset RBAC roles for this tenant                                  */
/* ------------------------------------------------------------------ */

INSERT INTO roles (id, tenant_id, slug, name, description, is_system, permissions)
VALUES
  ('role_prod_admin', 'tnt_prod_001', 'admin', 'Administrator',
   'Full access to all resources and settings.',
   true, '{"dispatch":["read","write","approve","delete"],"plant_ops":["read","write","approve","delete"],"fleet":["read","write","approve","delete"],"drivers":["read","write","approve","delete"],"customers":["read","write","approve","delete"],"orders":["read","write","approve","delete"],"mix_designs":["read","write","approve","delete"],"materials":["read","write","approve","delete"],"pricing":["read","write","approve","delete"],"billing":["read","write","approve","delete"],"qc":["read","write","approve","delete"],"copilot":["read","write","approve","delete"],"reports":["read","write","approve","delete"],"settings":["read","write","approve","delete"],"users":["read","write","approve","delete"]}'),

  ('role_prod_dispatcher', 'tnt_prod_001', 'dispatcher', 'Dispatcher',
   'Day-to-day dispatch operations, order management, and copilot interaction.',
   true, '{"dispatch":["read","write"],"orders":["read","write"],"copilot":["read","write"],"fleet":["read"],"drivers":["read"],"customers":["read"],"plant_ops":["read"],"mix_designs":["read"],"reports":["read"]}'),

  ('role_prod_plant_manager', 'tnt_prod_001', 'plant_manager', 'Plant Manager',
   'Plant oversight including operations, materials, and quality control.',
   true, '{"plant_ops":["read","write"],"materials":["read","write"],"qc":["read","write"],"fleet":["read"],"drivers":["read"],"dispatch":["read"],"orders":["read"],"mix_designs":["read"],"reports":["read"]}'),

  ('role_prod_batch_operator', 'tnt_prod_001', 'batch_operator', 'Batch Operator',
   'Plant floor operations scoped to assigned plants.',
   true, '{"plant_ops":["read","write"],"materials":["read","write"],"mix_designs":["read"]}'),

  ('role_prod_sales', 'tnt_prod_001', 'sales', 'Sales',
   'Customer-facing operations including pricing and orders.',
   true, '{"customers":["read","write"],"pricing":["read","write","approve"],"orders":["read","write"],"mix_designs":["read"],"reports":["read"]}'),

  ('role_prod_accounting', 'tnt_prod_001', 'accounting', 'Accounting',
   'Financial operations and billing.',
   true, '{"billing":["read","write","approve"],"orders":["read"],"customers":["read"],"reports":["read"]}'),

  ('role_prod_fleet_manager', 'tnt_prod_001', 'fleet_manager', 'Fleet Manager',
   'Fleet health monitoring and driver management.',
   true, '{"fleet":["read","write"],"drivers":["read","write"],"dispatch":["read"],"reports":["read"]}'),

  ('role_prod_driver', 'tnt_prod_001', 'driver', 'Driver',
   'Mobile access to own loads and truck status.',
   true, '{"dispatch":["read"],"fleet":["read"]}'),

  ('role_prod_viewer', 'tnt_prod_001', 'viewer', 'View Only',
   'Read-only access to operational data.',
   false, '{"dispatch":["read"],"plant_ops":["read"],"fleet":["read"],"drivers":["read"],"customers":["read"],"orders":["read"],"mix_designs":["read"],"reports":["read"]}')

ON CONFLICT (id) DO NOTHING;

/* ------------------------------------------------------------------ */
/*  Assign admin RBAC role to first user                               */
/* ------------------------------------------------------------------ */

INSERT INTO user_roles (id, user_id, role_id, assigned_by, assigned_at)
VALUES (
  'uro_prod_admin_001',
  'usr_prod_admin_001',
  'role_prod_admin',
  'usr_prod_admin_001',
  now()
)
ON CONFLICT (id) DO NOTHING;
