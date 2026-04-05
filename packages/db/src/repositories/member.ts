import { and, eq, inArray, isNull } from "drizzle-orm";

import type {
  TenantMemberDetail,
  TenantMemberRoleSummary,
  TenantMemberSummary,
  TenantRole,
} from "@dcop/types";

import { requireDatabase, type DatabaseClients } from "../client";
import {
  plants,
  roles,
  tenantMemberships,
  userPlantScope,
  userRoles,
  users,
} from "../schema";

function humanizeLegacyRole(role: TenantRole): string {
  return role
    .split("_")
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
    .join(" ");
}

function buildFallbackRole(
  membershipRole: TenantRole,
  tenantRoleLookup: Map<string, TenantMemberRoleSummary>,
): TenantMemberRoleSummary {
  const matchingRole = tenantRoleLookup.get(membershipRole);
  if (matchingRole) {
    return matchingRole;
  }

  return {
    id: `legacy:${membershipRole}`,
    slug: membershipRole,
    name: humanizeLegacyRole(membershipRole),
    isSystem: true,
  };
}

type MembershipRow = {
  membershipId: string;
  tenantId: string;
  userId: string;
  role: TenantRole;
  invitedBy: string | null;
  invitedAt: Date;
  acceptedAt: Date | null;
  status: TenantMemberDetail["status"];
  createdAt: Date;
  updatedAt: Date;
  name: string;
  email: string;
};

function mapMember(
  membership: MembershipRow,
  rolesByMembershipId: Map<string, TenantMemberRoleSummary[]>,
  plantsByMembershipId: Map<string, { plantId: string; plantName: string }[]>,
  tenantRoleLookup: Map<string, TenantMemberRoleSummary>,
): TenantMemberDetail {
  const assignedRoles = rolesByMembershipId.get(membership.membershipId) ?? [];
  const scopedPlants = plantsByMembershipId.get(membership.membershipId) ?? [];

  return {
    membershipId: membership.membershipId,
    userId: membership.userId,
    name: membership.name,
    email: membership.email,
    status: membership.status,
    invitedAt: membership.invitedAt,
    acceptedAt: membership.acceptedAt,
    roles: assignedRoles.length > 0
      ? assignedRoles
      : [buildFallbackRole(membership.role, tenantRoleLookup)],
    plantScopeMode: scopedPlants.length > 0 ? "selected" : "all",
    plantIds: scopedPlants.map((plant) => plant.plantId),
    plantNames: scopedPlants.map((plant) => plant.plantName),
    role: membership.role,
    invitedBy: membership.invitedBy,
    createdAt: membership.createdAt,
    updatedAt: membership.updatedAt,
  };
}

async function loadMemberDetails(
  clients: DatabaseClients,
  tenantId: string,
  whereClause?: ReturnType<typeof and>,
): Promise<TenantMemberDetail[]> {
  const db = requireDatabase(clients);
  const membershipRows = await db
    .select({
      membershipId: tenantMemberships.id,
      tenantId: tenantMemberships.tenantId,
      userId: tenantMemberships.userId,
      role: tenantMemberships.role,
      invitedBy: tenantMemberships.invitedBy,
      invitedAt: tenantMemberships.invitedAt,
      acceptedAt: tenantMemberships.acceptedAt,
      status: tenantMemberships.status,
      createdAt: tenantMemberships.createdAt,
      updatedAt: tenantMemberships.updatedAt,
      name: users.name,
      email: users.email,
    })
    .from(tenantMemberships)
    .innerJoin(users, eq(tenantMemberships.userId, users.id))
    .where(whereClause ?? and(eq(tenantMemberships.tenantId, tenantId), isNull(users.deletedAt)));

  if (membershipRows.length === 0) {
    return [];
  }

  const membershipIds = membershipRows.map((row) => row.membershipId);

  const [roleRows, plantRows, tenantRoleRows] = await Promise.all([
    db
      .select({
        membershipId: userRoles.membershipId,
        roleId: roles.id,
        slug: roles.slug,
        name: roles.name,
        isSystem: roles.isSystem,
      })
      .from(userRoles)
      .innerJoin(roles, eq(userRoles.roleId, roles.id))
      .where(and(
        inArray(userRoles.membershipId, membershipIds),
        eq(roles.tenantId, tenantId),
        isNull(roles.deletedAt),
      )),
    db
      .select({
        membershipId: userPlantScope.membershipId,
        plantId: plants.id,
        plantName: plants.name,
      })
      .from(userPlantScope)
      .innerJoin(plants, eq(userPlantScope.plantId, plants.id))
      .where(and(
        inArray(userPlantScope.membershipId, membershipIds),
        eq(plants.tenantId, tenantId),
        isNull(plants.deletedAt),
      )),
    db
      .select({
        id: roles.id,
        slug: roles.slug,
        name: roles.name,
        isSystem: roles.isSystem,
      })
      .from(roles)
      .where(and(eq(roles.tenantId, tenantId), isNull(roles.deletedAt))),
  ]);

  const rolesByMembershipId = new Map<string, TenantMemberRoleSummary[]>();
  for (const row of roleRows) {
    const entries = rolesByMembershipId.get(row.membershipId) ?? [];
    entries.push({
      id: row.roleId,
      slug: row.slug,
      name: row.name,
      isSystem: row.isSystem,
    });
    rolesByMembershipId.set(row.membershipId, entries);
  }

  const plantsByMembershipId = new Map<string, { plantId: string; plantName: string }[]>();
  for (const row of plantRows) {
    const entries = plantsByMembershipId.get(row.membershipId) ?? [];
    entries.push({
      plantId: row.plantId,
      plantName: row.plantName,
    });
    plantsByMembershipId.set(row.membershipId, entries);
  }

  const tenantRoleLookup = new Map<string, TenantMemberRoleSummary>();
  for (const role of tenantRoleRows) {
    tenantRoleLookup.set(role.slug, {
      id: role.id,
      slug: role.slug,
      name: role.name,
      isSystem: role.isSystem,
    });
  }

  return (membershipRows as MembershipRow[]).map((row) =>
    mapMember(row, rolesByMembershipId, plantsByMembershipId, tenantRoleLookup),
  );
}

export interface MemberRepository {
  listByTenant(tenantId: string): Promise<TenantMemberSummary[]>;
  getById(membershipId: string, tenantId: string): Promise<TenantMemberDetail | null>;
}

export function createMemberRepository(clients: DatabaseClients): MemberRepository {
  return {
    async listByTenant(tenantId) {
      return loadMemberDetails(
        clients,
        tenantId,
        and(eq(tenantMemberships.tenantId, tenantId), isNull(users.deletedAt)),
      );
    },

    async getById(membershipId, tenantId) {
      const rows = await loadMemberDetails(
        clients,
        tenantId,
        and(
          eq(tenantMemberships.tenantId, tenantId),
          eq(tenantMemberships.id, membershipId),
          isNull(users.deletedAt),
        ),
      );
      return rows[0] ?? null;
    },
  };
}
