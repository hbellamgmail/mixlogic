import {
  createAreaRepository,
  createDispatcherRepository,
  createFleetConfigRepository,
  createMemberRepository,
  createMembershipRepository,
  createPlantConfigRepository,
  createPlatformTenantRepository,
  createTenantRepository,
  createUserRepository,
  createWorkerConfigRepository,
  createMaterialConfigRepository,
  createPlantMaterialRepository,
  createMixConfigRepository,
  createPlantMixRepository,
  createPlantMixMaterialRepository,
  createExtraConfigRepository,
  createAdditiveConfigRepository,
  createPriceConfigRepository,
  createCustomerConfigRepository,
  createProjectConfigRepository,
  createProjectLineConfigRepository,
  createOrderConfigRepository,
  createOrderLineConfigRepository,
  createTicketConfigRepository,
  createTicketLineConfigRepository,
  createScheduleAssignmentRepository,
  createPlantStaffingDemandRepository,
  createShiftTemplateRepository,
  createDemandTemplateRepository,
  createSequenceRepository,
  createRoleRepository,
  createUserRoleRepository,
  createUserPlantScopeRepository,
  createAuditLogRepository,
  type AreaRepository,
  type DatabaseClients,
  type DispatcherRepository,
  type FleetConfigRepository,
  type MemberRepository,
  type PlantConfigRepository,
  type PlatformTenantRepository,
  type TenantMembershipRepository,
  type TenantRepository,
  type UserRepository,
  type WorkerConfigRepository,
  type MaterialConfigRepository,
  type PlantMaterialRepository,
  type MixConfigRepository,
  type PlantMixRepository,
  type PlantMixMaterialRepository,
  type ExtraConfigRepository,
  type AdditiveConfigRepository,
  type PriceConfigRepository,
  type CustomerConfigRepository,
  type ProjectConfigRepository,
  type ProjectLineConfigRepository,
  type OrderConfigRepository,
  type OrderLineConfigRepository,
  type TicketConfigRepository,
  type TicketLineConfigRepository,
  type ScheduleAssignmentRepository,
  type PlantStaffingDemandRepository,
  type ShiftTemplateRepository,
  type DemandTemplateRepository,
  type SequenceRepository,
  type RoleRepository,
  type UserRoleRepository,
  type UserPlantScopeRepository,
  type AuditLogRepository,
} from "@dcop/db";

import { mergePermissions, PRESET_ROLES, createLogger } from "@dcop/shared";
import type { TenantMembership, TenantRole, User, UserSession, PresetRoleSlug, RoleDefinition } from "@dcop/types";
import type { ApiEnv } from "./config";
import { type InvalidateResource, nudgeBus } from "./lib/event-bus";
import { resolveMembershipSelection } from "./lib/membership-access";
import { loadSession } from "./lib/workos";
import type { ApiRuntimeState } from "./state";

const logger = createLogger("auth");

/* ------------------------------------------------------------------ */
/*  Cookie parser (raw Request — no Hono context available)            */
/* ------------------------------------------------------------------ */

function getCookieFromRequest(request: Request, name: string): string | undefined {
  const header = request.headers.get("cookie") ?? "";
  const match = header.match(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`));
  return match?.[1];
}

/* ------------------------------------------------------------------ */
/*  Legacy role → preset role mapping (backward compat)                */
/* ------------------------------------------------------------------ */

const LEGACY_ROLE_MAP: Record<TenantRole, PresetRoleSlug | null> = {
  owner: "admin",
  admin: "admin",
  dispatcher: "dispatcher",
  plant_manager: "plant_manager",
  driver: "driver",
  viewer: null,
};

export interface Context {
  env: ApiEnv;
  requestedTenantId: string | null;
  tenantId: string;
  tenantSelectionRequired: boolean;
  user: User | null;
  membership: TenantMembership | null;
  /** RBAC session resolved from user_roles + user_plant_scope. Null if unauthenticated. */
  session: UserSession | null;
  clients: DatabaseClients;
  repositories: {
    area: AreaRepository;
    dispatcher: DispatcherRepository;
    truck: FleetConfigRepository;
    member: MemberRepository;
    membership: TenantMembershipRepository;
    plant: PlantConfigRepository;
    platformTenant: PlatformTenantRepository;
    tenant: TenantRepository;
    user: UserRepository;
    worker: WorkerConfigRepository;
    material: MaterialConfigRepository;
    plantMaterial: PlantMaterialRepository;
    mix: MixConfigRepository;
    plantMix: PlantMixRepository;
    plantMixMaterial: PlantMixMaterialRepository;
    extra: ExtraConfigRepository;
    additive: AdditiveConfigRepository;
    price: PriceConfigRepository;
    customer: CustomerConfigRepository;
    project: ProjectConfigRepository;
    projectLine: ProjectLineConfigRepository;
    order: OrderConfigRepository;
    orderLine: OrderLineConfigRepository;
    ticket: TicketConfigRepository;
    ticketLine: TicketLineConfigRepository;
    scheduleAssignment: ScheduleAssignmentRepository;
    plantStaffingDemand: PlantStaffingDemandRepository;
    shiftTemplate: ShiftTemplateRepository;
    demandTemplate: DemandTemplateRepository;
    sequence: SequenceRepository;
    role: RoleRepository;
    userRole: UserRoleRepository;
    userPlantScope: UserPlantScopeRepository;
    auditLog: AuditLogRepository;
  };
  state: ApiRuntimeState;
  /** Publish cache invalidation nudge to all connected clients for this tenant. */
  publish: (resources: InvalidateResource[]) => void;
}

export async function createContext(args: {
  env: ApiEnv;
  clients: DatabaseClients;
  request: Request;
  state: ApiRuntimeState;
  /** Pre-resolved session cookie value from refresh middleware. */
  sessionCookie?: string;
}): Promise<Context> {
  const requestedTenantId = args.request.headers.get("x-tenant-id");
  let tenantId = requestedTenantId ?? args.state.defaultTenantId;

  const repositories = {
    area: createAreaRepository(args.clients),
    dispatcher: createDispatcherRepository(args.clients),
    truck: createFleetConfigRepository(args.clients),
    member: createMemberRepository(args.clients),
    membership: createMembershipRepository(args.clients),
    plant: createPlantConfigRepository(args.clients),
    platformTenant: createPlatformTenantRepository(args.clients),
    tenant: createTenantRepository(args.clients),
    user: createUserRepository(args.clients),
    worker: createWorkerConfigRepository(args.clients),
    material: createMaterialConfigRepository(args.clients),
    plantMaterial: createPlantMaterialRepository(args.clients),
    mix: createMixConfigRepository(args.clients),
    plantMix: createPlantMixRepository(args.clients),
    plantMixMaterial: createPlantMixMaterialRepository(args.clients),
    extra: createExtraConfigRepository(args.clients),
    additive: createAdditiveConfigRepository(args.clients),
    price: createPriceConfigRepository(args.clients),
    customer: createCustomerConfigRepository(args.clients),
    project: createProjectConfigRepository(args.clients),
    projectLine: createProjectLineConfigRepository(args.clients),
    order: createOrderConfigRepository(args.clients),
    orderLine: createOrderLineConfigRepository(args.clients),
    ticket: createTicketConfigRepository(args.clients),
    ticketLine: createTicketLineConfigRepository(args.clients),
    scheduleAssignment: createScheduleAssignmentRepository(args.clients),
    plantStaffingDemand: createPlantStaffingDemandRepository(args.clients),
    shiftTemplate: createShiftTemplateRepository(args.clients),
    demandTemplate: createDemandTemplateRepository(args.clients),
    sequence: createSequenceRepository(args.clients),
    role: createRoleRepository(args.clients),
    userRole: createUserRoleRepository(args.clients),
    userPlantScope: createUserPlantScopeRepository(args.clients),
    auditLog: createAuditLogRepository(args.clients),
  };

  let user: User | null = null;
  let membership: TenantMembership | null = null;
  let session: UserSession | null = null;
  let tenantSelectionRequired = false;

  async function resolveMembershipForUser(authenticatedUser: User) {
    const memberships = await repositories.membership.listByUser(authenticatedUser.id);
    const resolution = resolveMembershipSelection(memberships, requestedTenantId);
    membership = resolution.selectedMembership;
    tenantSelectionRequired = resolution.tenantSelectionRequired;

    if (membership) {
      tenantId = membership.tenantId;
    }
  }

  // Production auth: WorkOS sealed session from cookie
  // If the refresh middleware already resolved a fresh cookie, use it directly.
  const sessionCookie = args.sessionCookie ?? getCookieFromRequest(args.request, "wos-session");
  if (sessionCookie && args.env.WORKOS_CLIENT_ID && args.clients.database.configured) {
    try {
      const sealed = loadSession(args.env, sessionCookie);
      const authResult = await sealed.authenticate();
      if (authResult.authenticated) {
        user = await repositories.user.getByWorkosId(authResult.user.id);
        if (user) {
          await resolveMembershipForUser(user);
        } else {
          logger.warn("WorkOS user authenticated but not found in DB", { workosUserId: authResult.user.id });
        }
      } else {
        logger.warn("WorkOS session not authenticated", { reason: (authResult as { reason?: string }).reason ?? "unknown" });
      }
    } catch (err) {
      logger.error("WorkOS session validation threw", err);
    }
  }

  // Dev-mode mock auth: resolve user from x-dev-user-email header
  // SECURITY: Only process dev-mode header in non-production environments
  if (!user) {
    const devEmail = args.env.NODE_ENV !== "production"
      ? args.request.headers.get("x-dev-user-email")
      : null;
    if (devEmail && args.clients.database.configured) {
      user = await repositories.user.getByEmail(devEmail);
      if (user) {
        await resolveMembershipForUser(user);
      }
    }
  }

  // Resolve RBAC session if user is authenticated
  if (user && membership) {
    session = await resolveSession(user, membership, tenantId, repositories);
  }

  return {
    env: args.env,
    requestedTenantId,
    tenantId,
    tenantSelectionRequired,
    user,
    membership,
    session,
    clients: args.clients,
    repositories,
    state: args.state,
    publish: (resources) => nudgeBus.publish({ tenantId, resources }),
  };
}

/* ------------------------------------------------------------------ */
/*  RBAC session resolution                                            */
/* ------------------------------------------------------------------ */

async function resolveSession(
  user: User,
  membership: TenantMembership,
  tenantId: string,
  repositories: Context["repositories"],
): Promise<UserSession> {
  // 1. Load RBAC roles from user_roles → roles
  const userRoleRows = await repositories.userRole.listByMembership(membership.id);
  let roleDefinitions: RoleDefinition[] = [];

  if (userRoleRows.length > 0) {
    // Resolve full role objects
    const rolePromises = userRoleRows.map((ur) => repositories.role.getById(ur.roleId, tenantId));
    const resolvedRoles = await Promise.all(rolePromises);
    roleDefinitions = resolvedRoles
      .filter((r): r is NonNullable<typeof r> => r !== null)
      .map((r) => ({
        slug: r.slug,
        name: r.name,
        description: r.description ?? "",
        isSystem: r.isSystem,
        permissions: r.permissions,
      }));
  }

  // 2. Fallback: if no RBAC roles, map from legacy membership.role
  if (roleDefinitions.length === 0) {
    const legacySlug = LEGACY_ROLE_MAP[membership.role as TenantRole];
    if (legacySlug && PRESET_ROLES[legacySlug]) {
      roleDefinitions = [PRESET_ROLES[legacySlug]];
    }
  }

  // 3. Load plant scope
  const scopeRows = await repositories.userPlantScope.listByMembership(membership.id);
  const plantScope: string[] | "all" = scopeRows.length > 0
    ? scopeRows.map((s) => s.plantId)
    : "all";

  // 4. Compute effective permissions
  const effectivePermissions = mergePermissions(roleDefinitions);

  return {
    userId: user.id,
    membershipId: membership.id,
    tenantId,
    email: user.email,
    name: user.name,
    roles: roleDefinitions,
    plantScope,
    effectivePermissions,
  };
}
