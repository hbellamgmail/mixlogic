import { canGrantPermissions, mergePermissions } from "@dcop/shared";
import type {
  InviteMemberInput,
  MembershipCreateInput,
  Role,
  TenantMembership,
  UpdateMemberAccessInput,
  UpdateMemberActionInput,
  User,
} from "@dcop/types";
import { TRPCError } from "@trpc/server";

import type { Context } from "../context";
import { generateId } from "./id";

type MemberManagementContext = Context & {
  user: NonNullable<Context["user"]>;
  session: NonNullable<Context["session"]>;
};

interface InviteMemberOptions {
  allowExistingMembership?: boolean;
}

interface InviteMemberOperationResult {
  outcome: "invited" | "existing_member";
  user: User;
  membership: TenantMembership;
}

function dedupeIds(ids: string[]): string[] {
  return Array.from(new Set(ids));
}

async function resolveRoles(
  ctx: MemberManagementContext,
  roleIds: string[],
): Promise<Role[]> {
  const uniqueRoleIds = dedupeIds(roleIds);
  const roles = await Promise.all(
    uniqueRoleIds.map((roleId) => ctx.repositories.role.getById(roleId, ctx.tenantId)),
  );
  const missingRoleIds = uniqueRoleIds.filter((_, index) => !roles[index]);
  if (missingRoleIds.length > 0) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: `Role(s) not found: ${missingRoleIds.join(", ")}`,
    });
  }

  const resolvedRoles = roles.filter((role): role is Role => role !== null);
  const assignedPermissions = mergePermissions(
    resolvedRoles.map((role) => ({
      slug: role.slug,
      name: role.name,
      description: role.description ?? "",
      isSystem: role.isSystem,
      permissions: role.permissions,
    })),
  );

  if (!canGrantPermissions(ctx.session, assignedPermissions)) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Cannot assign roles with permissions you don't have.",
    });
  }

  return resolvedRoles;
}

async function resolvePlantIds(
  ctx: MemberManagementContext,
  plantAccessMode: InviteMemberInput["plantAccessMode"],
  plantIds: string[],
): Promise<string[]> {
  if (plantAccessMode === "all") {
    return [];
  }

  const uniquePlantIds = dedupeIds(plantIds);
  const plants = await Promise.all(
    uniquePlantIds.map((plantId) => ctx.repositories.plant.getById(plantId, ctx.tenantId)),
  );
  const missingPlantIds = uniquePlantIds.filter((_, index) => !plants[index]);
  if (missingPlantIds.length > 0) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: `Plant(s) not found: ${missingPlantIds.join(", ")}`,
    });
  }

  return uniquePlantIds;
}

async function createOrReuseUser(
  ctx: MemberManagementContext,
  input: InviteMemberInput,
): Promise<User> {
  const existingUser = await ctx.repositories.user.getByEmail(input.email);
  if (existingUser) {
    return existingUser;
  }

  return ctx.repositories.user.create(generateId("usr"), {
    email: input.email,
    name: input.name,
  });
}

async function loadMembershipOrThrow(
  ctx: MemberManagementContext,
  membershipId: string,
): Promise<TenantMembership> {
  const membership = await ctx.repositories.membership.getById(membershipId, ctx.tenantId);
  if (!membership) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: `Membership ${membershipId} not found.`,
    });
  }
  return membership;
}

/**
 * Refuses to suspend or revoke the last active member who can administer settings.
 *
 * Without this guard a self-revoke (or suspending the only admin) would lock the
 * tenant out of every settings surface, including the People tab itself, with
 * recovery only via platform admin. The check is intentionally narrow:
 * - It only fires when the target is currently `active` AND has at least one
 *   role granting `settings:write`. Pending members have no effective
 *   permissions; suspended members cannot sign in so they aren't reducing the
 *   active admin pool.
 * - "Other active admin" means a different active membership that holds at
 *   least one role with `settings:write`.
 */
async function assertNotLastSettingsAdmin(
  ctx: MemberManagementContext,
  targetMembership: TenantMembership,
): Promise<void> {
  if (targetMembership.status !== "active") {
    return;
  }

  const [allMembers, allRoles] = await Promise.all([
    ctx.repositories.member.listByTenant(ctx.tenantId),
    ctx.repositories.role.listByTenant(ctx.tenantId),
  ]);

  const adminRoleIds = new Set(
    allRoles.filter((role) => role.permissions.settings?.includes("write")).map((role) => role.id),
  );

  const targetMember = allMembers.find((member) => member.membershipId === targetMembership.id);
  const targetIsAdmin = targetMember?.roles.some((role) => adminRoleIds.has(role.id)) ?? false;
  if (!targetIsAdmin) {
    return;
  }

  const otherActiveAdmins = allMembers.filter((member) =>
    member.membershipId !== targetMembership.id
    && member.status === "active"
    && member.roles.some((role) => adminRoleIds.has(role.id)),
  );

  if (otherActiveAdmins.length === 0) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message:
        "Cannot suspend or revoke the last member with settings access. Assign the role to another member first.",
    });
  }
}

async function appendMemberAudit(
  ctx: MemberManagementContext,
  entityId: string,
  detail: Record<string, unknown>,
  action: "write" | "delete" = "write",
) {
  await ctx.repositories.auditLog.append(generateId("aud"), {
    tenantId: ctx.tenantId,
    userId: ctx.user.id,
    resource: "settings",
    action,
    entityType: "membership",
    entityId,
    detail,
  });
}

function buildCompatibilityMembershipCreateInput(userId: string): MembershipCreateInput {
  return {
    userId,
    role: "viewer",
  };
}

export async function inviteMember(
  ctx: MemberManagementContext,
  input: InviteMemberInput,
  options: InviteMemberOptions = {},
): Promise<InviteMemberOperationResult> {
  const allowExistingMembership = options.allowExistingMembership ?? true;
  const resolvedRoles = await resolveRoles(ctx, input.roleIds);
  const resolvedPlantIds = await resolvePlantIds(ctx, input.plantAccessMode, input.plantIds);
  const user = await createOrReuseUser(ctx, input);

  const existingMembership = await ctx.repositories.membership.getByTenantAndUser(ctx.tenantId, user.id);
  if (existingMembership) {
    if (!allowExistingMembership) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: `User ${input.email} is already a member of this tenant.`,
      });
    }

    return {
      outcome: "existing_member",
      user,
      membership: existingMembership,
    };
  }

  const membership = await ctx.repositories.membership.create(
    generateId("mem"),
    ctx.tenantId,
    buildCompatibilityMembershipCreateInput(user.id),
    ctx.user.id,
  );

  await ctx.repositories.userRole.replaceMembershipRoles(
    membership.id,
    resolvedRoles.map((role) => ({ id: generateId("ur"), roleId: role.id })),
    ctx.user.id,
  );

  await ctx.repositories.userPlantScope.replaceMembershipScope(
    membership.id,
    resolvedPlantIds.map((plantId) => ({ id: generateId("ups"), plantId })),
    ctx.user.id,
  );

  await appendMemberAudit(ctx, membership.id, {
    action: "invite",
    email: user.email,
    userId: user.id,
    roleIds: resolvedRoles.map((role) => role.id),
    plantAccessMode: input.plantAccessMode,
    plantIds: resolvedPlantIds,
  });

  ctx.publish(["auth"]);

  return {
    outcome: "invited",
    user,
    membership,
  };
}

export async function updateMemberAccess(
  ctx: MemberManagementContext,
  input: UpdateMemberAccessInput,
): Promise<TenantMembership> {
  const membership = await loadMembershipOrThrow(ctx, input.membershipId);
  if (membership.status === "revoked") {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Revoked memberships must be re-invited before access can be edited.",
    });
  }

  const resolvedRoles = await resolveRoles(ctx, input.roleIds);
  const resolvedPlantIds = await resolvePlantIds(ctx, input.plantAccessMode, input.plantIds);

  await ctx.repositories.userRole.replaceMembershipRoles(
    membership.id,
    resolvedRoles.map((role) => ({ id: generateId("ur"), roleId: role.id })),
    ctx.user.id,
  );

  await ctx.repositories.userPlantScope.replaceMembershipScope(
    membership.id,
    resolvedPlantIds.map((plantId) => ({ id: generateId("ups"), plantId })),
    ctx.user.id,
  );

  await appendMemberAudit(ctx, membership.id, {
    action: "updateAccess",
    roleIds: resolvedRoles.map((role) => role.id),
    plantAccessMode: input.plantAccessMode,
    plantIds: resolvedPlantIds,
  });

  ctx.publish(["auth"]);
  return membership;
}

export async function updateMemberStatus(
  ctx: MemberManagementContext,
  input: UpdateMemberActionInput,
): Promise<TenantMembership> {
  const currentMembership = await loadMembershipOrThrow(ctx, input.membershipId);

  let updatedMembership: TenantMembership | null = null;
  switch (input.action) {
    case "suspend":
      if (currentMembership.status !== "active") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Only active memberships can be suspended.",
        });
      }
      await assertNotLastSettingsAdmin(ctx, currentMembership);
      updatedMembership = await ctx.repositories.membership.updateStatus(currentMembership.id, ctx.tenantId, {
        status: "suspended",
      });
      break;
    case "reactivate":
      if (currentMembership.status !== "suspended") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Only suspended memberships can be reactivated.",
        });
      }
      updatedMembership = await ctx.repositories.membership.updateStatus(currentMembership.id, ctx.tenantId, {
        status: "active",
      });
      break;
    case "revoke":
      if (currentMembership.status === "revoked") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Membership is already revoked.",
        });
      }
      await assertNotLastSettingsAdmin(ctx, currentMembership);
      updatedMembership = await ctx.repositories.membership.updateStatus(currentMembership.id, ctx.tenantId, {
        status: "revoked",
      });
      break;
    case "reinvite":
      if (currentMembership.status !== "revoked") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Only revoked memberships can be re-invited.",
        });
      }
      updatedMembership = await ctx.repositories.membership.reinvite(currentMembership.id, ctx.tenantId, ctx.user.id);
      break;
  }

  if (!updatedMembership) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: `Membership ${input.membershipId} not found.`,
    });
  }

  await appendMemberAudit(ctx, updatedMembership.id, {
    action: input.action,
    previousStatus: currentMembership.status,
    nextStatus: updatedMembership.status,
  }, input.action === "revoke" ? "delete" : "write");

  ctx.publish(["auth"]);
  return updatedMembership;
}
