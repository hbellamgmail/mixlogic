import "dotenv/config";

import { PRESET_ROLES } from "@dcop/shared";

import { closeDatabaseClients, createDatabaseClients, requireDatabase } from "../client";
import { roles, tenantMemberships, tenants, userRoles, users } from "../schema";
import { upsertById } from "./seed/upsert";

/**
 * Production tenant onboarding — run DELIBERATELY, once, when standing up a real
 * tenant. This is intentionally NOT a migration: migrations run in every
 * environment (including dev), and seeding a production tenant + admin there is
 * exactly the prod-data-in-dev leak we want to avoid. (Previously lived in
 * migrations 0029/0030.)
 *
 *   pnpm db:seed:prod
 *
 * Idempotent (id-keyed upserts) and safe to re-run. Roles come from the
 * canonical PRESET_ROLES so they never drift from the app's RBAC model. Edit
 * the constants below for a different deployment.
 */
const PROD = {
  tenantId: "tnt_prod_001",
  slug: "readymix-prod",
  tenantName: "ReadyMix Copilot",
  timezone: "America/Chicago",
  adminUserId: "usr_prod_admin_001",
  adminEmail: "davidxqwen@gmail.com",
  adminName: "David Wen",
  membershipId: "mbr_prod_admin_001",
};

async function seedProdTenant() {
  const clients = createDatabaseClients();
  const db = requireDatabase(clients);
  const now = new Date();

  try {
    await upsertById(db, tenants, {
      id: PROD.tenantId,
      slug: PROD.slug,
      name: PROD.tenantName,
      timezone: PROD.timezone,
      status: "active",
      planTier: "professional",
    });

    await upsertById(db, users, {
      id: PROD.adminUserId,
      email: PROD.adminEmail,
      name: PROD.adminName,
      status: "active",
    });

    await upsertById(db, tenantMemberships, {
      id: PROD.membershipId,
      tenantId: PROD.tenantId,
      userId: PROD.adminUserId,
      role: "admin",
      status: "active",
      acceptedAt: now,
    });

    const prodRoles = Object.values(PRESET_ROLES).map((preset) => ({
      id: `role_prod_${preset.slug}`,
      tenantId: PROD.tenantId,
      slug: preset.slug,
      name: preset.name,
      description: preset.description,
      isSystem: true,
      permissions: preset.permissions,
    }));
    await upsertById(db, roles, prodRoles);

    await upsertById(db, userRoles, {
      id: "uro_prod_admin_001",
      userId: PROD.adminUserId,
      membershipId: PROD.membershipId,
      roleId: "role_prod_admin",
    });

    console.log(
      `Onboarded production tenant ${PROD.tenantId} (${PROD.tenantName}) with admin ` +
      `${PROD.adminEmail} and ${prodRoles.length} role(s).`,
    );
  } finally {
    await closeDatabaseClients(clients);
  }
}

await seedProdTenant();
