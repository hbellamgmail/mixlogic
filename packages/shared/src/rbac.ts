import type {
  Action,
  PermissionMap,
  PresetRoleSlug,
  Resource,
  RoleDefinition,
  UserSession,
} from "@dcop/types";

/* ------------------------------------------------------------------ */
/*  Permission shorthand (internal)                                    */
/* ------------------------------------------------------------------ */

const ALL: Action[] = ["read", "write", "approve", "delete"];
const RW: Action[] = ["read", "write"];
const RWA: Action[] = ["read", "write", "approve"];
const RA: Action[] = ["read", "approve"];
const R: Action[] = ["read"];

/* ------------------------------------------------------------------ */
/*  Preset roles — seeded into every tenant on creation                */
/* ------------------------------------------------------------------ */

export const PRESET_ROLES: Record<PresetRoleSlug, RoleDefinition> = {
  admin: {
    slug: "admin",
    name: "Administrator",
    description: "Full access to all resources. Manages users, roles, and tenant settings.",
    isSystem: true,
    permissions: {
      dispatch: ALL, plant_ops: ALL, materials: ALL, fleet: ALL,
      drivers: ALL, driver_pii: RA, customers: ALL, pricing: ALL,
      billing: ALL, orders: ALL, mix_designs: ALL, qc: ALL,
      copilot: ALL, reports: ALL, settings: ALL,
    },
  },

  dispatcher: {
    slug: "dispatcher",
    name: "Dispatcher",
    description: "Day-to-day operations: scheduling, truck assignments, load management.",
    isSystem: true,
    permissions: {
      dispatch: RW, plant_ops: R, materials: R, fleet: R,
      drivers: R, customers: R, pricing: R,
      orders: RW, mix_designs: R, qc: R,
      copilot: RW, reports: R,
    },
  },

  plant_manager: {
    slug: "plant_manager",
    name: "Plant Manager",
    description: "Plant oversight: production, materials, batching, QC, local fleet.",
    isSystem: true,
    permissions: {
      dispatch: R, plant_ops: RW, materials: RW, fleet: R,
      drivers: R, orders: R, mix_designs: R,
      qc: RW, copilot: RW, reports: R,
    },
  },

  batch_operator: {
    slug: "batch_operator",
    name: "Batch Operator",
    description: "Plant floor: batching operations, inventory counts. Scoped to assigned plant(s).",
    isSystem: true,
    permissions: {
      plant_ops: RW, materials: RW, mix_designs: R, qc: R,
      copilot: R,
    },
  },

  sales: {
    slug: "sales",
    name: "Sales",
    description: "Customer-facing: quotes, pricing agreements, contracts, pipeline.",
    isSystem: true,
    permissions: {
      dispatch: R, customers: RW, pricing: RWA,
      orders: RW, copilot: R, reports: R,
    },
  },

  accounting: {
    slug: "accounting",
    name: "Accounting",
    description: "Financial operations: invoicing, credit memos, payments, AR/AP.",
    isSystem: true,
    permissions: {
      dispatch: R, customers: R, pricing: R,
      billing: RWA, orders: R, reports: R,
    },
  },

  fleet_manager: {
    slug: "fleet_manager",
    name: "Fleet Manager",
    description: "Fleet health: trucks, maintenance, DOT compliance, driver management.",
    isSystem: true,
    permissions: {
      dispatch: R, fleet: RW, drivers: RW, driver_pii: R,
      copilot: R, reports: R,
    },
  },

  driver: {
    slug: "driver",
    name: "Driver",
    description: "Mobile access: own schedule, assigned loads, DVIR, time tracking.",
    isSystem: true,
    permissions: {
      dispatch: R,   // Own loads only — filtered at query layer
      fleet: R,      // Own truck only
      drivers: R,    // Own profile only
    },
  },
};

/* ------------------------------------------------------------------ */
/*  Permission checking utilities                                      */
/* ------------------------------------------------------------------ */

/**
 * The PRIMARY authorization check. Used everywhere.
 *
 * ❌ WRONG: if (user.role === "admin") { ... }
 * ✅ RIGHT: if (canAccess(session, "settings", "write")) { ... }
 */
export function canAccess(
  session: UserSession,
  resource: Resource,
  action: Action,
): boolean {
  const actions = session.effectivePermissions[resource];
  return actions?.includes(action) ?? false;
}

/**
 * Merge multiple roles into a single effective permission map.
 * Uses UNION semantics: if ANY role grants an action, it's allowed.
 */
export function mergePermissions(roles: RoleDefinition[]): PermissionMap {
  const merged: PermissionMap = {};
  for (const role of roles) {
    for (const [resource, actions] of Object.entries(role.permissions)) {
      const key = resource as Resource;
      const existing = merged[key] ?? [];
      const unique = new Set([...existing, ...actions]);
      merged[key] = [...unique] as Action[];
    }
  }
  return merged;
}

/**
 * Check if a plant is within the user's scope.
 * If plantScope is "all", user sees everything (admin, GM).
 * Otherwise, user sees only the plants in their scope.
 */
export function isPlantInScope(
  session: UserSession,
  plantId: string,
): boolean {
  return session.plantScope === "all" || session.plantScope.includes(plantId);
}

/**
 * Check if an assigner's permissions are a superset of the target permission map.
 * Enforces "you can't give what you don't have" — prevents privilege escalation.
 *
 * Returns true if the assigner can grant ALL permissions in the target.
 */
export function canGrantPermissions(
  assignerSession: UserSession,
  targetPermissions: PermissionMap,
): boolean {
  for (const [resource, actions] of Object.entries(targetPermissions)) {
    const assignerActions = assignerSession.effectivePermissions[resource as Resource];
    if (!assignerActions) return false;
    for (const action of actions) {
      if (!assignerActions.includes(action as Action)) return false;
    }
  }
  return true;
}
