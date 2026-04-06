import { z } from "zod";

import type { Tenant, TenantMembership, User } from "./entities";

/* ------------------------------------------------------------------ */
/*  Resource & Action unions                                           */
/* ------------------------------------------------------------------ */

export type Resource =
  | "dispatch"
  | "plant_ops"
  | "materials"
  | "fleet"
  | "drivers"
  | "driver_pii"
  | "customers"
  | "pricing"
  | "billing"
  | "orders"
  | "mix_designs"
  | "qc"
  | "copilot"
  | "reports"
  | "settings";

export type Action = "read" | "write" | "approve" | "delete";

/** Iterable arrays for UI rendering (dropdowns, permission matrix, etc.) */
export const RESOURCES: Resource[] = [
  "dispatch", "plant_ops", "materials", "fleet", "drivers", "driver_pii",
  "customers", "pricing", "billing", "orders", "mix_designs", "qc",
  "copilot", "reports", "settings",
];

export const ACTIONS: Action[] = ["read", "write", "approve", "delete"];

/* ------------------------------------------------------------------ */
/*  Permission map                                                     */
/* ------------------------------------------------------------------ */

/**
 * Maps resources to their allowed actions.
 * If a resource key is absent, the role has NO access to that resource.
 */
export type PermissionMap = Partial<Record<Resource, Action[]>>;

/* ------------------------------------------------------------------ */
/*  Preset role slugs                                                  */
/* ------------------------------------------------------------------ */

export type PresetRoleSlug =
  | "admin"
  | "dispatcher"
  | "plant_manager"
  | "batch_operator"
  | "sales"
  | "accounting"
  | "fleet_manager"
  | "driver";

/* ------------------------------------------------------------------ */
/*  Role definition (for the PRESET_ROLES constant)                    */
/* ------------------------------------------------------------------ */

export interface RoleDefinition {
  slug: string;
  name: string;
  description: string;
  isSystem: boolean;
  permissions: PermissionMap;
}

/* ------------------------------------------------------------------ */
/*  DB entity interfaces                                               */
/* ------------------------------------------------------------------ */

export interface Role {
  id: string;
  tenantId: string;
  slug: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  permissions: PermissionMap;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export interface UserRole {
  id: string;
  membershipId: string;
  roleId: string;
  assignedBy: string | null;
  assignedAt: Date;
}

export interface UserPlantScope {
  id: string;
  membershipId: string;
  plantId: string;
  assignedBy: string | null;
  assignedAt: Date;
}

export interface AuditLogEntry {
  id: string;
  tenantId: string;
  userId: string;
  resource: Resource;
  action: Action;
  entityType: string | null;
  entityId: string | null;
  detail: Record<string, unknown> | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: Date;
}

/* ------------------------------------------------------------------ */
/*  User session (carried through every API request)                   */
/* ------------------------------------------------------------------ */

/**
 * Resolved at auth middleware time. Passed via tRPC context.
 * `effectivePermissions` is the UNION of all assigned roles,
 * computed once at session creation.
 */
export interface UserSession {
  userId: string;
  membershipId: string;
  tenantId: string;
  email: string;
  name: string;
  roles: RoleDefinition[];
  plantScope: string[] | "all";
  effectivePermissions: PermissionMap;
}

export interface AuthTenantSummary {
  id: string;
  slug: string;
  name: string;
  status: Tenant["status"];
}

export interface AuthTenantMembership extends TenantMembership {
  tenant: AuthTenantSummary;
}

export interface AuthBootstrapResponse {
  user: User;
  memberships: AuthTenantMembership[];
  activeMembership: AuthTenantMembership | null;
  session: UserSession | null;
  tenantSelectionRequired: boolean;
}

/* ------------------------------------------------------------------ */
/*  Zod schemas for role CRUD inputs                                   */
/* ------------------------------------------------------------------ */

export const resourceSchema = z.enum([
  "dispatch", "plant_ops", "materials", "fleet", "drivers", "driver_pii",
  "customers", "pricing", "billing", "orders", "mix_designs", "qc",
  "copilot", "reports", "settings",
]);

export const actionSchema = z.enum(["read", "write", "approve", "delete"]);

export const permissionMapSchema = z.record(resourceSchema, z.array(actionSchema));

export const roleCreateSchema = z.object({
  slug: z.string().min(1).max(64).regex(/^[a-z0-9_]+$/, "Slug must be lowercase alphanumeric with underscores"),
  name: z.string().min(1).max(128),
  description: z.string().max(500).nullable().optional(),
  permissions: permissionMapSchema,
});

export const roleUpdateSchema = z.object({
  name: z.string().min(1).max(128).optional(),
  description: z.string().max(500).nullable().optional(),
  permissions: permissionMapSchema.optional(),
});

export type RoleCreateInput = z.infer<typeof roleCreateSchema>;
export type RoleUpdateInput = z.infer<typeof roleUpdateSchema>;
