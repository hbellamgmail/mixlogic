import { userCreateSchema, userUpdateSchema } from "@dcop/types";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { router, authedProcedure, adminProcedure } from "../lib/trpc";
import { generateId } from "../lib/id";
import { throwNotFound, handleUniqueConstraint } from "../lib/errors";

export const userRouter = router({
  me: authedProcedure.query(async ({ ctx }) => {
    if (!ctx.user) {
      throw new TRPCError({ code: "UNAUTHORIZED", message: "No authenticated user." });
    }
    return { ...ctx.user, membership: ctx.membership };
  }),

  getById: authedProcedure
    .input(z.object({ userId: z.string() }))
    .query(async ({ ctx, input }) => {
      const user = await ctx.repositories.user.getById(input.userId);
      if (!user) throwNotFound("User", input.userId);
      return user;
    }),

  list: authedProcedure.query(async ({ ctx }) => {
    return ctx.repositories.user.listByTenant(ctx.tenantId);
  }),

  create: adminProcedure
    .input(userCreateSchema)
    .mutation(async ({ ctx, input }) => {
      try {
        const id = generateId("usr");
        return await ctx.repositories.user.create(id, input);
      } catch (err) {
        handleUniqueConstraint(err, `User with email ${input.email} already exists.`);
      }
    }),

  update: adminProcedure
    .input(z.object({ userId: z.string() }).merge(userUpdateSchema))
    .mutation(async ({ ctx, input }) => {
      const { userId, ...data } = input;
      const updated = await ctx.repositories.user.update(userId, data);
      if (!updated) throwNotFound("User", userId);
      return updated;
    }),
});
