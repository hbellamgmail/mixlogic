import {
  membershipCreateSchema,
  membershipUpdateSchema,
  roleChangeSchema,
} from "@dcop/types";
import { z } from "zod";

import { router, permissionProcedure } from "../lib/trpc";
import { generateId } from "../lib/id";
import { throwNotFound, handleUniqueConstraint } from "../lib/errors";

export const membershipRouter = router({
  list: permissionProcedure("settings", "read").query(async ({ ctx }) => {
    return ctx.repositories.membership.listByTenant(ctx.tenantId);
  }),

  getById: permissionProcedure("settings", "read")
    .input(z.object({ membershipId: z.string() }))
    .query(async ({ ctx, input }) => {
      const membership = await ctx.repositories.membership.getById(input.membershipId, ctx.tenantId);
      if (!membership) throwNotFound("Membership", input.membershipId);
      return membership;
    }),

  create: permissionProcedure("settings", "write")
    .input(membershipCreateSchema)
    .mutation(async ({ ctx, input }) => {
      try {
        const id = generateId("mem");
        const invitedBy = ctx.user?.id ?? null;
        return await ctx.repositories.membership.create(id, ctx.tenantId, input, invitedBy);
      } catch (err) {
        handleUniqueConstraint(err, `User ${input.userId} is already a member of this tenant.`);
      }
    }),

  updateStatus: permissionProcedure("settings", "write")
    .input(z.object({ membershipId: z.string() }).merge(membershipUpdateSchema))
    .mutation(async ({ ctx, input }) => {
      const { membershipId, ...data } = input;
      const updated = await ctx.repositories.membership.updateStatus(membershipId, ctx.tenantId, data);
      if (!updated) throwNotFound("Membership", membershipId);
      return updated;
    }),

  changeRole: permissionProcedure("settings", "write")
    .input(z.object({ membershipId: z.string() }).merge(roleChangeSchema))
    .mutation(async ({ ctx, input }) => {
      const { membershipId, ...data } = input;
      const updated = await ctx.repositories.membership.changeRole(membershipId, ctx.tenantId, data);
      if (!updated) throwNotFound("Membership", membershipId);
      return updated;
    }),
});
