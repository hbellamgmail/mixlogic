import {
  inviteMemberSchema,
  updateMemberAccessSchema,
  updateMemberActionSchema,
} from "@dcop/types";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { permissionProcedure, router } from "../lib/trpc";
import {
  inviteMember,
  updateMemberAccess,
  updateMemberStatus,
} from "../lib/member-management";

export const memberRouter = router({
  list: permissionProcedure("settings", "read").query(async ({ ctx }) => {
    return ctx.repositories.member.listByTenant(ctx.tenantId);
  }),

  get: permissionProcedure("settings", "read")
    .input(z.object({ membershipId: z.string() }))
    .query(async ({ ctx, input }) => {
      const member = await ctx.repositories.member.getById(input.membershipId, ctx.tenantId);
      if (!member) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: `Membership ${input.membershipId} not found.`,
        });
      }
      return member;
    }),

  invite: permissionProcedure("settings", "write")
    .input(inviteMemberSchema)
    .mutation(async ({ ctx, input }) => {
      const result = await inviteMember(ctx, input, { allowExistingMembership: true });
      const member = await ctx.repositories.member.getById(result.membership.id, ctx.tenantId);
      if (!member) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: `Membership ${result.membership.id} not found after invite.`,
        });
      }

      return {
        outcome: result.outcome,
        member,
      };
    }),

  updateAccess: permissionProcedure("settings", "write")
    .input(updateMemberAccessSchema)
    .mutation(async ({ ctx, input }) => {
      const membership = await updateMemberAccess(ctx, input);
      const member = await ctx.repositories.member.getById(membership.id, ctx.tenantId);
      if (!member) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: `Membership ${membership.id} not found after access update.`,
        });
      }
      return member;
    }),

  updateStatus: permissionProcedure("settings", "write")
    .input(updateMemberActionSchema)
    .mutation(async ({ ctx, input }) => {
      const membership = await updateMemberStatus(ctx, input);
      const member = await ctx.repositories.member.getById(membership.id, ctx.tenantId);
      if (!member) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: `Membership ${membership.id} not found after status update.`,
        });
      }
      return member;
    }),
});
