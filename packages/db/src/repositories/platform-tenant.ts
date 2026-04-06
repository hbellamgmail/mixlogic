import { and, desc, eq, inArray, isNull } from "drizzle-orm";

import type {
  PlatformOwnerAccessView,
  PlatformTenantSummary,
  PlatformTenantOnboardingState,
  Tenant,
  TenantMembership,
} from "@dcop/types";

import { requireDatabase, type DatabaseClients } from "../client";
import { tenantMemberships, tenants, users } from "../schema";

type TenantRow = typeof tenants.$inferSelect;

type MembershipCandidate = {
  tenantId: string;
  membershipId: string;
  userId: string;
  role: TenantMembership["role"];
  status: TenantMembership["status"];
  invitedAt: Date;
  acceptedAt: Date | null;
  createdAt: Date;
  name: string;
  email: string;
};

function toPlatformOwner(candidate: MembershipCandidate): PlatformOwnerAccessView {
  return {
    membershipId: candidate.membershipId,
    userId: candidate.userId,
    name: candidate.name,
    email: candidate.email,
    status: candidate.status,
    role: candidate.role,
    invitedAt: candidate.invitedAt,
    acceptedAt: candidate.acceptedAt,
  };
}

function ownerRoleRank(role: TenantMembership["role"]) {
  if (role === "owner") return 0;
  if (role === "admin") return 1;
  return 2;
}

function ownerStatusRank(status: TenantMembership["status"]) {
  if (status === "active") return 0;
  if (status === "pending") return 1;
  if (status === "suspended") return 2;
  return 3;
}

function selectOwner(candidates: MembershipCandidate[]): PlatformOwnerAccessView | null {
  const ownerCandidates = candidates.filter((candidate) =>
    candidate.role === "owner" || candidate.role === "admin",
  );
  if (ownerCandidates.length === 0) {
    return null;
  }

  ownerCandidates.sort((left, right) => {
    const roleDelta = ownerRoleRank(left.role) - ownerRoleRank(right.role);
    if (roleDelta !== 0) return roleDelta;

    const statusDelta = ownerStatusRank(left.status) - ownerStatusRank(right.status);
    if (statusDelta !== 0) return statusDelta;

    return left.createdAt.getTime() - right.createdAt.getTime();
  });

  return toPlatformOwner(ownerCandidates[0]);
}

function determineOnboardingState(
  tenant: TenantRow,
  owner: PlatformOwnerAccessView | null,
): PlatformTenantOnboardingState {
  if (owner?.status === "pending") {
    return "owner_invite_pending";
  }

  if (tenant.onboardingCompletedAt || tenant.onboardingStep === "completed") {
    return "completed";
  }

  if (tenant.onboardingStep) {
    return "in_progress";
  }

  return "not_started";
}

function humanizeOnboardingStep(step: string) {
  return step.replace(/_/g, " ");
}

function determineAttentionReason(
  tenant: TenantRow,
  owner: PlatformOwnerAccessView | null,
  onboardingState: PlatformTenantOnboardingState,
): string | null {
  if (tenant.status === "suspended") {
    return "Tenant is suspended";
  }

  if (!owner) {
    return "No owner access assigned";
  }

  if (owner.status === "pending") {
    const daysPending = Math.floor((Date.now() - owner.invitedAt.getTime()) / 86_400_000);
    return daysPending >= 1
      ? `Owner invite pending for ${daysPending}d`
      : "Owner invite pending";
  }

  if (owner.status === "suspended" || owner.status === "revoked") {
    return `Owner access is ${owner.status}`;
  }

  if (onboardingState === "in_progress" && tenant.onboardingStep) {
    const daysSinceUpdate = Math.floor((Date.now() - tenant.updatedAt.getTime()) / 86_400_000);
    if (daysSinceUpdate >= 3) {
      return `Onboarding still at ${humanizeOnboardingStep(tenant.onboardingStep)}`;
    }
  }

  return null;
}

function mapPlatformTenantSummary(
  tenant: TenantRow,
  memberships: MembershipCandidate[],
): PlatformTenantSummary {
  const owner = selectOwner(memberships);
  const onboardingState = determineOnboardingState(tenant, owner);
  const attentionReason = determineAttentionReason(tenant, owner, onboardingState);

  return {
    tenantId: tenant.id,
    slug: tenant.slug,
    name: tenant.name,
    status: tenant.status as Tenant["status"],
    onboardingStep: tenant.onboardingStep,
    onboardingState,
    onboardingCompletedAt: tenant.onboardingCompletedAt,
    timezone: tenant.timezone,
    planTier: tenant.planTier as Tenant["planTier"],
    createdAt: tenant.createdAt,
    updatedAt: tenant.updatedAt,
    memberCount: memberships.length,
    owner,
    ownerInvitePending: owner?.status === "pending",
    needsOwnerAction: !owner || owner.status !== "active",
    attentionReason,
  };
}

async function loadMembershipsByTenant(
  clients: DatabaseClients,
  tenantIds: string[],
): Promise<Map<string, MembershipCandidate[]>> {
  if (tenantIds.length === 0) {
    return new Map();
  }

  const db = requireDatabase(clients);
  const rows = await db
    .select({
      tenantId: tenantMemberships.tenantId,
      membershipId: tenantMemberships.id,
      userId: tenantMemberships.userId,
      role: tenantMemberships.role,
      status: tenantMemberships.status,
      invitedAt: tenantMemberships.invitedAt,
      acceptedAt: tenantMemberships.acceptedAt,
      createdAt: tenantMemberships.createdAt,
      name: users.name,
      email: users.email,
    })
    .from(tenantMemberships)
    .innerJoin(users, eq(tenantMemberships.userId, users.id))
    .where(and(inArray(tenantMemberships.tenantId, tenantIds), isNull(users.deletedAt)));

  const byTenantId = new Map<string, MembershipCandidate[]>();
  for (const row of rows) {
    const items = byTenantId.get(row.tenantId) ?? [];
    items.push({
      tenantId: row.tenantId,
      membershipId: row.membershipId,
      userId: row.userId,
      role: row.role as TenantMembership["role"],
      status: row.status as TenantMembership["status"],
      invitedAt: row.invitedAt,
      acceptedAt: row.acceptedAt,
      createdAt: row.createdAt,
      name: row.name,
      email: row.email,
    });
    byTenantId.set(row.tenantId, items);
  }

  return byTenantId;
}

export interface PlatformTenantRepository {
  list(): Promise<PlatformTenantSummary[]>;
  getSummary(tenantId: string): Promise<PlatformTenantSummary | null>;
}

export function createPlatformTenantRepository(clients: DatabaseClients): PlatformTenantRepository {
  return {
    async list() {
      const db = requireDatabase(clients);
      const tenantRows = await db
        .select()
        .from(tenants)
        .where(isNull(tenants.deletedAt))
        .orderBy(desc(tenants.updatedAt));

      const tenantIds = tenantRows.map((tenant) => tenant.id);
      const membershipsByTenant = await loadMembershipsByTenant(clients, tenantIds);

      return tenantRows.map((tenant) =>
        mapPlatformTenantSummary(tenant, membershipsByTenant.get(tenant.id) ?? []),
      );
    },

    async getSummary(tenantId) {
      const db = requireDatabase(clients);
      const [tenant] = await db
        .select()
        .from(tenants)
        .where(and(eq(tenants.id, tenantId), isNull(tenants.deletedAt)))
        .limit(1);

      if (!tenant) {
        return null;
      }

      const membershipsByTenant = await loadMembershipsByTenant(clients, [tenantId]);
      return mapPlatformTenantSummary(tenant, membershipsByTenant.get(tenantId) ?? []);
    },
  };
}
