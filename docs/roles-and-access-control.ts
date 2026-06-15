// ============================================================
// docs/roles-and-access-control.ts
// Roles, Permissions & Separation of Duties — Design Spec
// ============================================================
//
// This document defines dcop's authorization architecture.
// It is a reference spec — not executable code. It was the original
// blueprint; the system has since been built.
//
// ⚠️  STATUS: IMPLEMENTED — historical design snapshot, NOT the source of truth.
//     The live RBAC model lives in:
//       - packages/types/src/rbac.ts    (Resource/Action unions, zod schemas)
//       - packages/shared/src/rbac.ts   (PRESET_ROLES, canAccess)
//     Known deltas from this spec:
//       - The `driver_pii` resource was removed and never shipped — driver PII
//         is currently gated by `drivers`. Ignore every driver_pii row below.
//       - Destructive deletes require the `delete` action across all entities
//         (the API enforces permissionProcedure(resource, "delete")).
//
// Design principles:
//   1. Multiple roles per user (no one-role-per-user limitation)
//   2. Never check role names in code — always check permissions
//   3. Plant-level scoping as a separate dimension from feature access
//   4. Preset roles that can be cloned into custom roles
//   5. Permissions stored as JSONB on the role (simple, queryable, cloneable)
//
// Industry context:
//   - Every competitor (Command Alkon, Sysdyne, JONEL) uses RBAC
//   - Stripe, Shopify, QuickBooks, Datadog all use multi-role-per-user
//   - Salesforce uses permission sets (our evolution path if needed)
//   - No ready-mix vendor uses ABAC — RBAC + plant scoping covers 95%

// ============================================================
// 1. Resources — the feature areas that permissions control
// ============================================================

export type Resource =
  | "dispatch"       // Orders, tickets, scheduling, truck assignments
  | "plant_ops"      // Plant status, lanes, batching operations
  | "materials"      // Silo levels, inventory, replenishment
  | "fleet"          // Trucks, maintenance, GPS tracking
  | "drivers"        // Schedules, HOS, assignments
  | "driver_pii"     // DQ files, medical records, drug/alcohol tests (FMCSA restricted)
  | "customers"      // Customer records, contacts
  | "pricing"        // Price books, agreements, margin floors
  | "billing"        // Invoices, credit memos, payments
  | "orders"         // Sales orders, quotes
  | "mix_designs"    // Mix design formulations
  | "qc"             // Quality control, test results
  | "copilot"        // AI suggestions, decision log, automation config
  | "reports"        // Dashboards, KPIs, analytics
  | "settings";      // Tenant config, connectors, user management

// ============================================================
// 2. Actions — what you can do with a resource
// ============================================================

export type Action =
  | "read"           // View data
  | "write"          // Create and edit
  | "approve"        // Approve/reject workflows (credit memos, pricing changes)
  | "delete";        // Destructive actions (rarely granted)

// ============================================================
// 3. Permission map — the building block for roles
// ============================================================

/**
 * A partial record mapping resources to allowed actions.
 * If a resource key is absent, the role has NO access to that resource.
 * If a resource key is present, its value is the list of allowed actions.
 *
 * Example:
 *   { dispatch: ["read", "write"], pricing: ["read"], settings: [] }
 *   → Can read+write dispatch, read-only pricing, no settings access
 */
export type PermissionMap = Partial<Record<Resource, Action[]>>;

// ============================================================
// 4. Preset role slugs
// ============================================================

/**
 * The 8 industry-aligned roles that ship with every tenant.
 * These are system roles: cannot be deleted, CAN be cloned.
 *
 * Why these 8:
 *   - Dispatcher: central operational role
 *   - Plant Manager: plant oversight, production, QC
 *   - Batch Operator: plant floor only, single-plant scope
 *   - Sales: customer-facing, pricing authority
 *   - Accounting: billing, invoicing, financial controls
 *   - Fleet Manager: truck health, maintenance, DOT compliance
 *   - Driver: mobile, own-data-only access
 *   - Admin: full access, user management, configuration
 *
 * Why NOT "Read-Only" or "GM/Executive":
 *   These are custom roles. Clone Admin, turn off writes → Read-Only.
 *   Clone Admin, turn off settings → GM. Keeps preset count tight.
 */
export type PresetRoleSlug =
  | "admin"
  | "dispatcher"
  | "plant_manager"
  | "batch_operator"
  | "sales"
  | "accounting"
  | "fleet_manager"
  | "driver";

// ============================================================
// 5. Role definition
// ============================================================

export interface RoleDefinition {
  slug: string;          // Unique within tenant. Preset slugs are reserved.
  name: string;          // Display name: "Dispatcher", "Plant Manager"
  description: string;   // One-liner for role management UI
  isSystem: boolean;     // true = preset (can't delete), false = custom (cloned or created)
  permissions: PermissionMap;
}

// ============================================================
// 6. User session — carried through every API request
// ============================================================

/**
 * Resolved at auth middleware time from the JWT/session token.
 * Passed via tRPC context to every procedure.
 *
 * Key design: `effectivePermissions` is the UNION of all assigned roles.
 * This is computed once at session creation, not on every permission check.
 */
export interface UserSession {
  userId: string;
  tenantId: string;
  email: string;
  name: string;
  roles: RoleDefinition[];           // All assigned roles (1 or more)
  plantScope: string[] | "all";      // Plant IDs the user can see, or "all"
  effectivePermissions: PermissionMap; // Merged from all roles (union)
}

// ============================================================
// 7. Permission checking utilities
// ============================================================

/**
 * The PRIMARY authorization check. Used everywhere.
 *
 * ❌ WRONG: if (user.role === "admin") { ... }
 * ✅ RIGHT: if (canAccess(session, "settings", "write")) { ... }
 *
 * Why: checking role names breaks when custom roles exist.
 * Checking permissions works for any role — preset or custom.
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
 *
 * Example:
 *   Dispatcher grants { dispatch: ["read", "write"], pricing: ["read"] }
 *   Plant Manager grants { plant_ops: ["read", "write"], dispatch: ["read"] }
 *   Merged: { dispatch: ["read", "write"], pricing: ["read"], plant_ops: ["read", "write"] }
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
 * Used by repository layer to filter data queries.
 *
 * If plantScope is "all", user sees everything (admin, GM).
 * Otherwise, user sees only the plants in their scope.
 */
export function isPlantInScope(
  session: UserSession,
  plantId: string,
): boolean {
  return session.plantScope === "all" || session.plantScope.includes(plantId);
}

// ============================================================
// 8. Default permission matrix — the source of truth
// ============================================================
//
// Legend:
//   R = read, W = write, A = approve, D = delete
//   — = no access
//   R* = own data only (driver sees own schedule, not other drivers')
//
// ┌──────────────┬───────┬────────────┬───────────┬──────────┬───────┬────────────┬───────────┬────────┐
// │ Resource     │ Admin │ Dispatcher │ Plant Mgr │ Batch Op │ Sales │ Accounting │ Fleet Mgr │ Driver │
// ├──────────────┼───────┼────────────┼───────────┼──────────┼───────┼────────────┼───────────┼────────┤
// │ dispatch     │ RWAD  │ RW         │ R         │ —        │ R     │ R          │ R         │ R*     │
// │ plant_ops    │ RWAD  │ R          │ RW        │ RW       │ —     │ —          │ —         │ —      │
// │ materials    │ RWAD  │ R          │ RW        │ RW       │ —     │ —          │ —         │ —      │
// │ fleet        │ RWAD  │ R          │ R         │ —        │ —     │ —          │ RW        │ R*     │
// │ drivers      │ RWAD  │ R          │ R         │ —        │ —     │ —          │ RW        │ R*     │
// │ driver_pii   │ RA    │ —          │ —         │ —        │ —     │ —          │ R         │ —      │
// │ customers    │ RWAD  │ R          │ —         │ —        │ RW    │ R          │ —         │ —      │
// │ pricing      │ RWAD  │ R          │ —         │ —        │ RWA   │ R          │ —         │ —      │
// │ billing      │ RWAD  │ —          │ —         │ —        │ —     │ RWA        │ —         │ —      │
// │ orders       │ RWAD  │ RW         │ R         │ —        │ RW    │ R          │ —         │ —      │
// │ mix_designs  │ RWAD  │ R          │ R         │ R        │ —     │ —          │ —         │ —      │
// │ qc           │ RWAD  │ R          │ RW        │ R        │ —     │ —          │ —         │ —      │
// │ copilot      │ RWAD  │ RW         │ RW        │ R        │ R     │ —          │ R         │ —      │
// │ reports      │ RWAD  │ R          │ R         │ —        │ R     │ R          │ R         │ —      │
// │ settings     │ RWAD  │ —          │ —         │ —        │ —     │ —          │ —         │ —      │
// └──────────────┴───────┴────────────┴───────────┴──────────┴───────┴────────────┴───────────┴────────┘
//
// Notes:
//   - driver_pii (FMCSA-restricted data) is intentionally separate from drivers.
//     Drug/alcohol tests, medical records, and DQ files have federal access requirements.
//   - pricing:read for dispatchers lets them quote within guidelines.
//     pricing:write+approve for sales lets them negotiate and approve within margin floors.
//   - billing is accounting-only. Dispatchers can't modify invoices. Sales can't approve credits.
//   - R* (own data) is enforced at the query layer, not the permission layer.
//     The driver role has "read" on dispatch/fleet/drivers, but the repository filters to
//     only return records belonging to that driver.

const ALL: Action[] = ["read", "write", "approve", "delete"];
const RW: Action[] = ["read", "write"];
const RWA: Action[] = ["read", "write", "approve"];
const RA: Action[] = ["read", "approve"];
const R: Action[] = ["read"];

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

// ============================================================
// 9. Plant scoping — the data-level access dimension
// ============================================================
//
// Plant scoping is SEPARATE from feature-level permissions.
// A dispatcher might have access to the dispatch feature (Layer 1)
// but only see trucks and tickets for North Yard (Layer 2).
//
// Rules:
//   - If a user has NO plant scope entries → they see ALL plants (admin, GM)
//   - If a user has plant scope entries → they see ONLY those plants
//   - Plant scope is enforced at the repository/middleware level,
//     not in individual route handlers
//   - Multi-plant users get multiple entries (e.g., regional manager → 3 plants)
//
// The user_plant_scope table is a simple join:
//   user_plant_scope(user_id, plant_id)
//
// The repository adds a WHERE clause when plant scope is not "all":
//   WHERE plant_id IN (:scopedPlantIds)

// ============================================================
// 10. State-based rules — time/state-dependent invariants
// ============================================================
//
// These are NOT configurable per role. They are business rules
// hardcoded in the API layer because they apply to everyone.
//
// ┌─────────────────────────────────────────────────────────────────────────┐
// │ Rule                              │ Enforcement                        │
// ├───────────────────────────────────┼────────────────────────────────────┤
// │ Tickets immutable after billing   │ API rejects writes to tickets      │
// │                                   │ where billingStatus !== 'pending'  │
// │                                   │                                    │
// │ Credit memos require approval     │ credit_memo.create → auto-pending  │
// │ above threshold                   │ if amount > threshold → requires   │
// │                                   │ user with billing:approve          │
// │                                   │                                    │
// │ Pricing changes require approval  │ price_agreement.update → pending   │
// │                                   │ until user with pricing:approve    │
// │                                   │ confirms                           │
// │                                   │                                    │
// │ Completed tickets: no delete      │ API rejects delete on tickets      │
// │                                   │ where status === 'completed'       │
// │                                   │                                    │
// │ Driver PII: audit every access    │ Every read of driver_pii resource  │
// │                                   │ writes to audit_log                │
// └───────────────────────────────────┴────────────────────────────────────┘
//
// These rules exist because some things should NEVER be allowed regardless
// of role. Even an admin can't delete a completed ticket — that's an audit
// trail requirement, not a permission.

// ============================================================
// 11. Custom roles — how tenant admins create new roles
// ============================================================
//
// Workflow:
//   1. Admin goes to Settings → Roles
//   2. Sees the 8 preset roles (marked with a lock icon)
//   3. Clicks "Clone" on any role → creates a copy with is_system=false
//   4. Edits the copy: rename, toggle permissions per resource
//   5. Assigns the custom role to users
//
// OR:
//   1. Admin clicks "Create Role"
//   2. Starts with a blank permission map
//   3. Toggles permissions per resource
//   4. Saves and assigns
//
// Custom roles are stored in the same `roles` table with is_system=false.
// They CAN be deleted (unlike preset roles).
//
// Why JSONB for permissions:
//   - Cloning is trivial: copy the JSON blob
//   - No join table needed (simpler schema)
//   - Queryable with Postgres JSONB operators
//   - Matches how Shopify and Datadog store permissions

// ============================================================
// 12. Database schema
// ============================================================

// -- Users table
// CREATE TABLE users (
//   id            TEXT PRIMARY KEY,
//   tenant_id     TEXT NOT NULL REFERENCES tenants(id),
//   email         TEXT NOT NULL,
//   name          TEXT NOT NULL,
//   status        TEXT NOT NULL DEFAULT 'active',  -- active | invited | suspended
//   created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
//   updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
//   UNIQUE(tenant_id, email)
// );
//
// -- Roles table (preset + custom)
// CREATE TABLE roles (
//   id            TEXT PRIMARY KEY,
//   tenant_id     TEXT NOT NULL REFERENCES tenants(id),
//   slug          TEXT NOT NULL,
//   name          TEXT NOT NULL,
//   description   TEXT,
//   is_system     BOOLEAN NOT NULL DEFAULT false,
//   permissions   JSONB NOT NULL,         -- PermissionMap as JSON
//   created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
//   UNIQUE(tenant_id, slug)
// );
//
// -- User ↔ Role (many-to-many — THE key table for multi-role)
// CREATE TABLE user_roles (
//   user_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
//   role_id       TEXT NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
//   PRIMARY KEY (user_id, role_id)
// );
//
// -- User ↔ Plant scope (which plants can this user see?)
// CREATE TABLE user_plant_scope (
//   user_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
//   plant_id      TEXT NOT NULL,    -- REFERENCES plants(id) when plants table exists
//   PRIMARY KEY (user_id, plant_id)
// );
//
// -- Audit log (every sensitive action attributed to a user)
// CREATE TABLE audit_log (
//   id            TEXT PRIMARY KEY,
//   tenant_id     TEXT NOT NULL,
//   user_id       TEXT NOT NULL,
//   resource      TEXT NOT NULL,       -- which Resource was accessed
//   action        TEXT NOT NULL,       -- which Action was performed
//   entity_id     TEXT,                -- the specific record affected
//   detail        JSONB,              -- additional context (before/after, reason, etc.)
//   created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
// );
// CREATE INDEX audit_log_tenant_idx ON audit_log(tenant_id, created_at DESC);
// CREATE INDEX audit_log_user_idx ON audit_log(user_id, created_at DESC);
//
// Tenant seeding:
//   When a new tenant is created, INSERT the 8 preset roles from PRESET_ROLES
//   with is_system=true. This ensures every tenant has the baseline roles.

// ============================================================
// 13. API integration pattern
// ============================================================
//
// Context extension:
//   The tRPC context carries the resolved UserSession.
//   The auth middleware resolves it from JWT/session token → DB lookup.
//
//   interface Context {
//     env: ApiEnv;
//     tenantId: string;
//     session: UserSession;          // ← carries userId, roles, plantScope
//     clients: DatabaseClients;
//     repositories: { ... };
//   }
//
// Permission middleware:
//   A reusable tRPC middleware that checks resource+action.
//
//   const requirePermission = (resource: Resource, action: Action) =>
//     t.middleware(({ ctx, next }) => {
//       if (!canAccess(ctx.session, resource, action)) {
//         throw new TRPCError({ code: "FORBIDDEN" });
//       }
//       return next();
//     });
//
// Usage:
//   const dispatchRouter = t.router({
//     listJobs: protectedProcedure
//       .use(requirePermission("dispatch", "read"))
//       .query(({ ctx }) => ...),
//
//     updateJob: protectedProcedure
//       .use(requirePermission("dispatch", "write"))
//       .mutation(({ ctx, input }) => ...),
//
//     deleteJob: protectedProcedure
//       .use(requirePermission("dispatch", "delete"))
//       .mutation(({ ctx, input }) => ...),
//   });
//
// Plant-scoped queries:
//   The repository layer automatically applies plant scope:
//
//   async listPlants(tenantId: string, plantScope: string[] | "all") {
//     const query = db.select().from(plants).where(eq(plants.tenantId, tenantId));
//     if (plantScope !== "all") {
//       query.where(inArray(plants.id, plantScope));
//     }
//     return query;
//   }

// ============================================================
// 14. Frontend integration pattern
// ============================================================
//
// Auth context:
//   const AuthContext = createContext<UserSession | null>(null);
//   export function useAuth(): UserSession { ... }
//   export function useCan(resource: Resource, action: Action): boolean {
//     const session = useAuth();
//     return canAccess(session, resource, action);
//   }
//
// Navigation filtering (app-shell.tsx):
//   Each nav item maps to a resource+action requirement.
//   Items the user can't access are hidden, not grayed out.
//
//   const routePermissions: Record<string, [Resource, Action]> = {
//     "/":                ["reports", "read"],       // everyone with reports:read sees overview
//     "/dispatch":        ["dispatch", "read"],
//     "/plant-ops":       ["plant_ops", "read"],
//     "/driver-schedule": ["drivers", "read"],
//     "/orders":          ["orders", "read"],
//     "/jobs":            ["dispatch", "read"],
//     "/tickets":         ["dispatch", "read"],
//     "/customers":       ["customers", "read"],
//     "/copilot":         ["copilot", "read"],
//     "/settings":        ["settings", "read"],
//   };
//
//   const visibleItems = group.items.filter((item) => {
//     const perm = routePermissions[item.to];
//     return !perm || canAccess(session, perm[0], perm[1]);
//   });
//
// Protected routes:
//   function ProtectedRoute({ resource, action, children }) {
//     const allowed = useCan(resource, action);
//     if (!allowed) return <Navigate to="/" />;
//     return children;
//   }
//
// Inline permission checks (e.g., hide "Edit" button):
//   function TicketActions({ ticket }) {
//     const canEdit = useCan("dispatch", "write");
//     const canDelete = useCan("dispatch", "delete");
//     return (
//       <>
//         {canEdit && <Button>Edit</Button>}
//         {canDelete && <Button variant="danger">Delete</Button>}
//       </>
//     );
//   }

// ============================================================
// 15. Separation of duties — critical boundaries
// ============================================================
//
// These are the separation-of-duty violations that the permission
// model prevents. Each represents a real industry risk.
//
// ┌────────────────────────────────────────────────────────────────────────┐
// │ Boundary                    │ What's Prevented                        │
// ├─────────────────────────────┼─────────────────────────────────────────┤
// │ Pricing vs. Operations      │ Dispatchers can SEE prices (to quote)   │
// │                             │ but CANNOT modify pricing agreements.    │
// │                             │ pricing:read ≠ pricing:write.           │
// │                             │                                         │
// │ Billing vs. Dispatch        │ Accounting handles invoices and credits. │
// │                             │ Dispatchers can't touch billing.         │
// │                             │ The person creating invoices should not  │
// │                             │ process payments (SOX requirement).      │
// │                             │                                         │
// │ Credit Memo Approval        │ billing:write creates the memo.          │
// │                             │ billing:approve is needed to approve it. │
// │                             │ Same person can't do both if configured. │
// │                             │                                         │
// │ Ticket Integrity            │ Once a ticket enters billing (state      │
// │                             │ rule), nobody can modify quantities.     │
// │                             │ This is an invariant, not a permission.  │
// │                             │                                         │
// │ Driver PII (FMCSA)         │ Drug/alcohol tests, medical records in   │
// │                             │ DQ files have federal access limits.     │
// │                             │ Separate resource from general driver    │
// │                             │ data. Every access is audited.           │
// │                             │                                         │
// │ Sales vs. Plant Ops        │ Salespeople see customers and pricing.    │
// │                             │ They cannot see plant operations,        │
// │                             │ dispatch, or fleet data.                 │
// │                             │                                         │
// │ Plant Scope                │ A plant manager at North Yard cannot     │
// │                             │ see River Batch data unless explicitly   │
// │                             │ scoped. Prevents cross-plant data leak.  │
// └─────────────────────────────┴─────────────────────────────────────────┘

// ============================================================
// 16. Implementation phasing
// ============================================================
//
// Phase 1: Foundation (build this first when auth work starts)
//   - Types: Resource, Action, PermissionMap, UserSession in packages/types/
//   - Utils: canAccess(), mergePermissions(), isPlantInScope() in packages/shared/
//   - Schema: users, roles, user_roles, user_plant_scope, audit_log in packages/db/
//   - Context: add session to tRPC context in apps/api/
//   - Middleware: requirePermission() in apps/api/
//   - Hooks: useAuth(), useCan() in apps/web/
//   - Nav filtering in app-shell.tsx
//   - Tenant seed script for preset roles
//
// Phase 2: Wire up auth
//   - Auth provider integration (Clerk, Auth0, or custom JWT)
//   - Login/signup flow
//   - User management settings page
//   - Role management settings page
//   - Protected routes with redirects
//   - Audit log middleware
//
// Phase 3: Advanced
//   - Custom role builder UI (clone + toggle)
//   - Approval workflows (pricing changes, credit memos)
//   - State-based rule enforcement (ticket immutability)
//   - SSO / SAML for enterprise
//   - Driver mobile app with separate permission track
//   - API key permissions for integrations

// ============================================================
// 17. Why this design won't need redoing
// ============================================================
//
// ┌───────────────────────────────────┬─────────────────────────────────────────┐
// │ Future Risk                       │ How This Design Handles It              │
// ├───────────────────────────────────┼─────────────────────────────────────────┤
// │ One-user-one-role limitation      │ user_roles many-to-many from day one    │
// │ Need custom roles later           │ roles table with is_system=false, JSONB │
// │ Plant scoping added later         │ user_plant_scope table from the start   │
// │ Hardcoded role checks in code     │ canAccess(session, resource, action)    │
// │ New resources or actions needed   │ Add to union type, update preset matrix │
// │ Enterprise SSO required           │ users table is auth-provider-agnostic   │
// │ Driver mobile app                 │ "driver" role + driver_pii separation   │
// │ Audit / compliance requirements   │ audit_log table + userId on context     │
// │ Salesforce-style permission sets  │ Evolution path: group roles into sets   │
// └───────────────────────────────────┴─────────────────────────────────────────┘
