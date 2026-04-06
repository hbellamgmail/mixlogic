import { PRESET_ROLES } from "@dcop/shared";
import type {
  CreatePlatformTenantInput,
  PlatformTenantActionInput,
  PlatformTenantDetail,
  Tenant,
  User,
} from "@dcop/types";
import { TRPCError } from "@trpc/server";

import { and, eq, isNull, requireDatabase, roles, tenantMemberships, tenants, userRoles, users } from "@dcop/db";

import type { Context } from "../context";
import { nudgeBus } from "./event-bus";
import { generateId } from "./id";

type PlatformContext = Context & {
  user: NonNullable<Context["user"]>;
};

function assertTenantFound(tenant: Tenant | null, tenantId: string): asserts tenant is Tenant {
  if (!tenant) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: `Tenant ${tenantId} not found.`,
    });
  }
}

function cloneMetadata(input: Record<string, unknown>): Record<string, unknown> {
  return { ...input };
}

function resolveTrialDays(input: CreatePlatformTenantInput) {
  if (input.planTier && input.planTier !== "trial") {
    return null;
  }

  const days = input.trialDays ?? 14;
  const now = new Date();
  const end = new Date(now);
  end.setDate(end.getDate() + days);
  return { start: now, end };
}

function resolveReactivatedStatus(tenant: Tenant): Tenant["status"] {
  const metadataStatus = tenant.privateMetadata.preSuspensionStatus;
  if (typeof metadataStatus === "string" && metadataStatus !== "suspended") {
    return metadataStatus as Tenant["status"];
  }

  if (tenant.onboardingCompletedAt || tenant.onboardingStep === "completed") {
    return tenant.planTier === "trial" ? "trialing" : "active";
  }

  return "pending_setup";
}

async function appendPlatformAudit(
  ctx: PlatformContext,
  tenantId: string,
  detail: Record<string, unknown>,
  action: "write" | "delete" = "write",
) {
  await ctx.repositories.auditLog.append(generateId("aud"), {
    tenantId,
    userId: ctx.user.id,
    resource: "settings",
    action,
    entityType: "tenant",
    entityId: tenantId,
    detail,
  });
}

export async function loadPlatformTenantDetail(
  ctx: Context,
  tenantId: string,
): Promise<PlatformTenantDetail | null> {
  const [tenant, summary, members] = await Promise.all([
    ctx.repositories.tenant.getById(tenantId),
    ctx.repositories.platformTenant.getSummary(tenantId),
    ctx.repositories.member.listByTenant(tenantId),
  ]);

  if (!tenant || !summary) {
    return null;
  }

  return {
    tenant,
    owner: summary.owner,
    memberCount: summary.memberCount,
    ownerInvitePending: summary.ownerInvitePending,
    needsOwnerAction: summary.needsOwnerAction,
    attentionReason: summary.attentionReason,
    onboardingState: summary.onboardingState,
    members,
  };
}

export async function createPlatformTenant(
  ctx: PlatformContext,
  input: CreatePlatformTenantInput,
): Promise<PlatformTenantDetail> {
  const existingTenant = await ctx.repositories.tenant.getBySlug(input.slug);
  if (existingTenant) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: `Tenant slug ${input.slug} is already in use.`,
    });
  }

  const db = requireDatabase(ctx.clients);
  const trialWindow = resolveTrialDays(input);
  const tenantId = generateId("tnt");

  await db.transaction(async (tx) => {
    const existingOwner = await tx
      .select()
      .from(users)
      .where(and(eq(users.email, input.ownerEmail), isNull(users.deletedAt)))
      .limit(1);

    const ownerUser = existingOwner[0] ?? (await tx
      .insert(users)
      .values({
        id: generateId("usr"),
        email: input.ownerEmail,
        name: input.ownerName,
        platformRole: "member",
        status: "active",
      })
      .returning())[0];

    await tx
      .insert(tenants)
      .values({
        id: tenantId,
        slug: input.slug,
        name: input.name,
        primaryEmail: input.ownerEmail,
        timezone: input.timezone,
        status: "pending_setup",
        planTier: input.planTier ?? "trial",
        trialStart: trialWindow?.start ?? null,
        trialEnd: trialWindow?.end ?? null,
        createdBy: ctx.user.id,
      });

    const roleValues = Object.values(PRESET_ROLES).map((preset) => ({
      id: generateId("role"),
      tenantId,
      slug: preset.slug,
      name: preset.name,
      description: preset.description,
      isSystem: true,
      permissions: preset.permissions,
    }));

    const seededRoles = await tx
      .insert(roles)
      .values(roleValues)
      .returning();

    const adminRole = seededRoles.find((role) => role.slug === "admin");
    if (!adminRole) {
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Admin role was not created for the new tenant.",
      });
    }

    const membershipId = generateId("mem");
    await tx
      .insert(tenantMemberships)
      .values({
        id: membershipId,
        tenantId,
        userId: ownerUser.id,
        role: "owner",
        invitedBy: ctx.user.id,
        status: "pending",
      });

    await tx
      .insert(userRoles)
      .values({
        id: generateId("ur"),
        userId: ownerUser.id,
        membershipId,
        roleId: adminRole.id,
        assignedBy: ctx.user.id,
      });
  });

  await appendPlatformAudit(ctx, tenantId, {
    action: "createTenant",
    ownerEmail: input.ownerEmail,
    ownerName: input.ownerName,
    planTier: input.planTier ?? "trial",
  });

  nudgeBus.publish({ tenantId, resources: ["auth"] });

  const detail = await loadPlatformTenantDetail(ctx, tenantId);
  if (!detail) {
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: `Tenant ${tenantId} was created but could not be loaded.`,
    });
  }

  return detail;
}

export async function updatePlatformTenantStatus(
  ctx: PlatformContext,
  input: PlatformTenantActionInput,
): Promise<PlatformTenantDetail> {
  const tenant = await ctx.repositories.tenant.getById(input.tenantId);
  assertTenantFound(tenant, input.tenantId);

  const db = requireDatabase(ctx.clients);
  if (input.action === "suspend") {
    if (tenant.status === "suspended") {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "Tenant is already suspended.",
      });
    }

    const nextMetadata = cloneMetadata(tenant.privateMetadata);
    nextMetadata.preSuspensionStatus = tenant.status;

    await db
      .update(tenants)
      .set({
        status: "suspended",
        suspendedAt: new Date(),
        suspensionReason: "Suspended by platform admin",
        privateMetadata: nextMetadata,
        updatedAt: new Date(),
      })
      .where(and(eq(tenants.id, tenant.id), isNull(tenants.deletedAt)));

    await appendPlatformAudit(ctx, tenant.id, {
      action: "suspendTenant",
      previousStatus: tenant.status,
      nextStatus: "suspended",
    });
  } else {
    if (tenant.status !== "suspended") {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "Only suspended tenants can be reactivated.",
      });
    }

    const reactivatedStatus = resolveReactivatedStatus(tenant);
    const nextMetadata = cloneMetadata(tenant.privateMetadata);
    delete nextMetadata.preSuspensionStatus;

    await db
      .update(tenants)
      .set({
        status: reactivatedStatus,
        suspendedAt: null,
        suspensionReason: null,
        privateMetadata: nextMetadata,
        updatedAt: new Date(),
      })
      .where(and(eq(tenants.id, tenant.id), isNull(tenants.deletedAt)));

    await appendPlatformAudit(ctx, tenant.id, {
      action: "reactivateTenant",
      previousStatus: tenant.status,
      nextStatus: reactivatedStatus,
    });
  }

  nudgeBus.publish({ tenantId: tenant.id, resources: ["auth"] });

  const detail = await loadPlatformTenantDetail(ctx, tenant.id);
  if (!detail) {
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: `Tenant ${tenant.id} could not be loaded after status update.`,
    });
  }

  return detail;
}

export async function reinvitePlatformTenantOwner(
  ctx: PlatformContext,
  tenantId: string,
): Promise<PlatformTenantDetail> {
  const summary = await ctx.repositories.platformTenant.getSummary(tenantId);
  if (!summary) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: `Tenant ${tenantId} not found.`,
    });
  }

  if (!summary.owner) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "This tenant does not have an owner membership to re-invite.",
    });
  }

  const updatedMembership = await ctx.repositories.membership.reinvite(
    summary.owner.membershipId,
    tenantId,
    ctx.user.id,
  );

  if (!updatedMembership) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: `Owner membership ${summary.owner.membershipId} not found.`,
    });
  }

  await appendPlatformAudit(ctx, tenantId, {
    action: "reinviteOwner",
    membershipId: updatedMembership.id,
    previousStatus: summary.owner.status,
    nextStatus: updatedMembership.status,
  });

  nudgeBus.publish({ tenantId, resources: ["auth"] });

  const detail = await loadPlatformTenantDetail(ctx, tenantId);
  if (!detail) {
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: `Tenant ${tenantId} could not be loaded after re-invite.`,
    });
  }

  return detail;
}
