import { userCreateSchema, userUpdateSchema } from "@dcop/types";
import { canGrantPermissions, mergePermissions } from "@dcop/shared";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { router, authedProcedure, permissionProcedure } from "../lib/trpc";
import { generateId } from "../lib/id";
import { throwNotFound, handleUniqueConstraint } from "../lib/errors";
import { inviteMember } from "../lib/member-management";

export const userRouter = router({
  /** Self-service: any authenticated user can fetch their own session. */
  me: authedProcedure.query(async ({ ctx }) => {
    if (!ctx.user) {
      throw new TRPCError({ code: "UNAUTHORIZED", message: "No authenticated user." });
    }

    const memberships = await ctx.repositories.membership.listByUser(ctx.user.id);
    const membershipsWithTenant = (await Promise.all(
      memberships.map(async (membership) => {
        const tenant = await ctx.repositories.tenant.getById(membership.tenantId);
        if (!tenant) return null;

        return {
          ...membership,
          tenant: {
            id: tenant.id,
            slug: tenant.slug,
            name: tenant.name,
            status: tenant.status,
          },
        };
      }),
    )).filter((membership): membership is NonNullable<typeof membership> => membership !== null);

    const activeMembership = ctx.membership
      ? membershipsWithTenant.find((membership) => membership.id === ctx.membership?.id) ?? null
      : null;

    return {
      user: ctx.user,
      memberships: membershipsWithTenant,
      activeMembership,
      session: ctx.session,
      tenantSelectionRequired: ctx.tenantSelectionRequired,
    };
  }),

  getById: permissionProcedure("settings", "read")
    .input(z.object({ userId: z.string() }))
    .query(async ({ ctx, input }) => {
      const user = await ctx.repositories.user.getById(input.userId);
      if (!user) throwNotFound("User", input.userId);
      return user;
    }),

  list: permissionProcedure("settings", "read").query(async ({ ctx }) => {
    return ctx.repositories.user.listByTenant(ctx.tenantId);
  }),

  create: permissionProcedure("settings", "write")
    .input(userCreateSchema)
    .mutation(async ({ ctx, input }) => {
      try {
        const id = generateId("usr");
        return await ctx.repositories.user.create(id, input);
      } catch (err) {
        handleUniqueConstraint(err, `User with email ${input.email} already exists.`);
      }
    }),

  update: permissionProcedure("settings", "write")
    .input(z.object({ userId: z.string() }).merge(userUpdateSchema))
    .mutation(async ({ ctx, input }) => {
      const { userId, ...data } = input;
      const updated = await ctx.repositories.user.update(userId, data);
      if (!updated) throwNotFound("User", userId);
      return updated;
    }),

  /** Invite a user: create user + membership + role assignments + plant scope. */
  invite: permissionProcedure("settings", "write")
    .input(z.object({
      email: z.string().email(),
      name: z.string().min(1).max(128),
      roleIds: z.array(z.string()).min(1, "At least one role is required"),
      plantIds: z.array(z.string()).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const result = await inviteMember(ctx, {
        email: input.email,
        name: input.name,
        roleIds: input.roleIds,
        plantAccessMode: input.plantIds && input.plantIds.length > 0 ? "selected" : "all",
        plantIds: input.plantIds ?? [],
      }, { allowExistingMembership: false });

      const member = await ctx.repositories.member.getById(result.membership.id, ctx.tenantId);
      if (!member) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: `Membership ${result.membership.id} not found after invite.`,
        });
      }

      return {
        user: result.user,
        membership: result.membership,
        roles: member.roles,
        plantScope: member.plantScopeMode === "all" ? "all" : member.plantIds,
      };
    }),

  /** Update a user's role assignments. Replaces all existing roles. */
  updateRoles: permissionProcedure("settings", "write")
    .input(z.object({
      userId: z.string(),
      roleIds: z.array(z.string()).min(1, "At least one role is required"),
    }))
    .mutation(async ({ ctx, input }) => {
      // Validate user exists in this tenant
      const membership = await ctx.repositories.membership.getByTenantAndUser(ctx.tenantId, input.userId);
      if (!membership) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "User is not a member of this tenant." });
      }

      // Validate all role IDs
      const roleChecks = await Promise.all(
        input.roleIds.map((id) => ctx.repositories.role.getById(id, ctx.tenantId)),
      );
      const invalidRoles = input.roleIds.filter((_, i) => !roleChecks[i]);
      if (invalidRoles.length > 0) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Role(s) not found: ${invalidRoles.join(", ")}` });
      }

      // Privilege escalation check
      const validRoles = roleChecks.filter((r): r is NonNullable<typeof r> => r !== null);
      const assignedPermissions = mergePermissions(
        validRoles.map((r) => ({ slug: r.slug, name: r.name, description: r.description ?? "", isSystem: r.isSystem, permissions: r.permissions })),
      );
      if (!canGrantPermissions(ctx.session, assignedPermissions)) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Cannot assign roles with permissions you don't have." });
      }

      // Replace roles
      const roleEntries = input.roleIds.map((roleId) => ({ id: generateId("ur"), roleId }));
      const assignedRoles = await ctx.repositories.userRole.replaceMembershipRoles(
        membership.id, roleEntries, ctx.user.id,
      );

      // Audit log
      await ctx.repositories.auditLog.append(generateId("aud"), {
        tenantId: ctx.tenantId,
        userId: ctx.user.id,
        resource: "settings",
        action: "write",
        entityType: "user",
        entityId: input.userId,
        detail: { action: "updateRoles", roleIds: input.roleIds },
      });

      ctx.publish(["auth"]);
      return { userId: input.userId, roles: assignedRoles };
    }),
});
