import { userCreateSchema, userUpdateSchema } from "@dcop/types";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { router, authedProcedure, permissionProcedure } from "../lib/trpc";
import { generateId } from "../lib/id";
import { throwNotFound, handleUniqueConstraint } from "../lib/errors";

export const userRouter = router({
  /** Self-service: any authenticated user can fetch their own session. */
  me: authedProcedure.query(async ({ ctx }) => {
    if (!ctx.user) {
      throw new TRPCError({ code: "UNAUTHORIZED", message: "No authenticated user." });
    }
    return {
      ...ctx.user,
      membership: ctx.membership,
      session: ctx.session,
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
      // 1. Validate all role IDs belong to this tenant
      const roleChecks = await Promise.all(
        input.roleIds.map((id) => ctx.repositories.role.getById(id, ctx.tenantId)),
      );
      const invalidRoles = input.roleIds.filter((_, i) => !roleChecks[i]);
      if (invalidRoles.length > 0) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Role(s) not found: ${invalidRoles.join(", ")}`,
        });
      }

      // 2. Validate all plant IDs if provided
      if (input.plantIds && input.plantIds.length > 0) {
        const plantChecks = await Promise.all(
          input.plantIds.map((id) => ctx.repositories.plant.getById(id, ctx.tenantId)),
        );
        const invalidPlants = input.plantIds.filter((_, i) => !plantChecks[i]);
        if (invalidPlants.length > 0) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: `Plant(s) not found: ${invalidPlants.join(", ")}`,
          });
        }
      }

      // 3. Find or create user
      let user = await ctx.repositories.user.getByEmail(input.email);
      if (!user) {
        const userId = generateId("usr");
        user = await ctx.repositories.user.create(userId, {
          email: input.email,
          name: input.name,
        });
      }

      // 4. Create membership (idempotent — will fail if already exists)
      let membership = await ctx.repositories.membership.getByTenantAndUser(ctx.tenantId, user.id);
      if (!membership) {
        try {
          const memId = generateId("mem");
          membership = await ctx.repositories.membership.create(memId, ctx.tenantId, {
            userId: user.id,
            role: "viewer",
          }, ctx.user.id);
        } catch (err) {
          handleUniqueConstraint(err, `User ${input.email} is already a member of this tenant.`);
        }
      }

      // 5. Assign roles
      const roleEntries = input.roleIds.map((roleId) => ({
        id: generateId("ur"),
        roleId,
      }));
      const assignedRoles = await ctx.repositories.userRole.replaceUserRoles(
        user.id, roleEntries, ctx.user.id,
      );

      // 6. Set plant scope (if provided)
      let plantScope: string[] | "all" = "all";
      if (input.plantIds && input.plantIds.length > 0) {
        const scopeEntries = input.plantIds.map((plantId) => ({
          id: generateId("ups"),
          plantId,
        }));
        await ctx.repositories.userPlantScope.replaceUserScope(
          user.id, scopeEntries, ctx.user.id,
        );
        plantScope = input.plantIds;
      }

      // 7. Audit log
      await ctx.repositories.auditLog.append(generateId("aud"), {
        tenantId: ctx.tenantId,
        userId: ctx.user.id,
        resource: "settings",
        action: "write",
        entityType: "user",
        entityId: user.id,
        detail: {
          action: "invite",
          email: input.email,
          roleIds: input.roleIds,
          plantIds: input.plantIds ?? null,
        },
      });

      return {
        user,
        membership,
        roles: assignedRoles,
        plantScope,
      };
    }),
});
