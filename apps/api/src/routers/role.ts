import { roleCreateSchema, roleUpdateSchema } from "@dcop/types";
import { canGrantPermissions } from "@dcop/shared";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { router, permissionProcedure } from "../lib/trpc";
import { generateId } from "../lib/id";
import { throwNotFound, handleUniqueConstraint } from "../lib/errors";

export const roleRouter = router({
  list: permissionProcedure("settings", "read").query(async ({ ctx }) => {
    return ctx.repositories.role.listByTenant(ctx.tenantId);
  }),

  getById: permissionProcedure("settings", "read")
    .input(z.object({ roleId: z.string() }))
    .query(async ({ ctx, input }) => {
      const role = await ctx.repositories.role.getById(input.roleId, ctx.tenantId);
      if (!role) throwNotFound("Role", input.roleId);
      return role;
    }),

  create: permissionProcedure("settings", "write")
    .input(roleCreateSchema)
    .mutation(async ({ ctx, input }) => {
      // Privilege escalation check — can't create a role with permissions you don't have
      if (!canGrantPermissions(ctx.session, input.permissions)) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Cannot create a role with permissions you don't have.",
        });
      }

      const id = generateId("role");
      try {
        const role = await ctx.repositories.role.create(id, ctx.tenantId, input);

        await ctx.repositories.auditLog.append(generateId("aud"), {
          tenantId: ctx.tenantId,
          userId: ctx.user.id,
          resource: "settings",
          action: "write",
          entityType: "role",
          entityId: id,
          detail: { action: "create", slug: input.slug },
        });

        return role;
      } catch (err) {
        handleUniqueConstraint(err, `A role with slug "${input.slug}" already exists.`);
      }
    }),

  update: permissionProcedure("settings", "write")
    .input(z.object({ roleId: z.string() }).merge(roleUpdateSchema))
    .mutation(async ({ ctx, input }) => {
      const { roleId, ...data } = input;

      // Privilege escalation check — can't add permissions you don't have
      if (data.permissions && !canGrantPermissions(ctx.session, data.permissions)) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Cannot update a role with permissions you don't have.",
        });
      }

      try {
        const updated = await ctx.repositories.role.update(roleId, ctx.tenantId, data);
        if (!updated) throwNotFound("Role", roleId);

        await ctx.repositories.auditLog.append(generateId("aud"), {
          tenantId: ctx.tenantId,
          userId: ctx.user.id,
          resource: "settings",
          action: "write",
          entityType: "role",
          entityId: roleId,
          detail: { action: "update", changes: data },
        });

        ctx.publish(["auth"]);
        return updated;
      } catch (err) {
        // System role protection from repository
        if (err instanceof Error && err.message.includes("system role")) {
          throw new TRPCError({ code: "FORBIDDEN", message: err.message });
        }
        throw err;
      }
    }),

  delete: permissionProcedure("settings", "delete")
    .input(z.object({ roleId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      try {
        // Remove all user_role assignments pointing to this role first
        const assignments = await ctx.repositories.userRole.listByRole(input.roleId);
        for (const assignment of assignments) {
          await ctx.repositories.userRole.unassign(assignment.membershipId, input.roleId);
        }

        const deleted = await ctx.repositories.role.softDelete(input.roleId, ctx.tenantId);
        if (!deleted) throwNotFound("Role", input.roleId);

        await ctx.repositories.auditLog.append(generateId("aud"), {
          tenantId: ctx.tenantId,
          userId: ctx.user.id,
          resource: "settings",
          action: "delete",
          entityType: "role",
          entityId: input.roleId,
          detail: { action: "delete", unassignedUsers: assignments.length },
        });

        ctx.publish(["auth"]);
        return { success: true };
      } catch (err) {
        if (err instanceof Error && err.message.includes("system role")) {
          throw new TRPCError({ code: "FORBIDDEN", message: err.message });
        }
        throw err;
      }
    }),

  /** Clone a role: copy permissions from source role into a new custom role. */
  clone: permissionProcedure("settings", "write")
    .input(z.object({
      sourceRoleId: z.string(),
      slug: z.string().min(1).max(64).regex(/^[a-z0-9_]+$/, "Slug must be lowercase alphanumeric with underscores"),
      name: z.string().min(1).max(128),
      description: z.string().max(500).nullable().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const source = await ctx.repositories.role.getById(input.sourceRoleId, ctx.tenantId);
      if (!source) throwNotFound("Source role", input.sourceRoleId);

      // Privilege escalation check — can't clone a role with permissions you don't have
      if (!canGrantPermissions(ctx.session, source.permissions)) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Cannot clone a role with permissions you don't have.",
        });
      }

      const id = generateId("role");
      try {
        const cloned = await ctx.repositories.role.create(id, ctx.tenantId, {
          slug: input.slug,
          name: input.name,
          description: input.description ?? source.description,
          permissions: source.permissions,
        });

        await ctx.repositories.auditLog.append(generateId("aud"), {
          tenantId: ctx.tenantId,
          userId: ctx.user.id,
          resource: "settings",
          action: "write",
          entityType: "role",
          entityId: id,
          detail: { action: "clone", sourceRoleId: input.sourceRoleId, sourceSlug: source.slug },
        });

        return cloned;
      } catch (err) {
        handleUniqueConstraint(err, `A role with slug "${input.slug}" already exists.`);
      }
    }),
});
