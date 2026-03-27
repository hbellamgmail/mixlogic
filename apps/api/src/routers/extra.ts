import { extraCreateSchema, extraUpdateSchema, extraCatalogQuerySchema } from "@dcop/types";
import { z } from "zod";

import { router, authedProcedure, dispatcherProcedure } from "../lib/trpc";
import { generateId } from "../lib/id";
import { throwNotFound, handleUniqueConstraint } from "../lib/errors";
import { paginationInput, paginate } from "../lib/pagination";

export const extraRouter = router({
  list: authedProcedure.query(({ ctx }) =>
    ctx.repositories.extra.listByTenant(ctx.tenantId)),

  listPaginated: authedProcedure
    .input(paginationInput)
    .query(async ({ ctx, input }) => {
      const rows = await ctx.repositories.extra.listByTenant(ctx.tenantId, input);
      return paginate(rows, input.limit);
    }),

  listCatalog: authedProcedure
    .input(extraCatalogQuerySchema)
    .query(({ ctx, input }) => ctx.repositories.extra.listCatalogPage(ctx.tenantId, input)),

  getById: authedProcedure
    .input(z.object({ extraId: z.string() }))
    .query(async ({ ctx, input }) => {
      const extra = await ctx.repositories.extra.getById(input.extraId, ctx.tenantId);
      if (!extra) throwNotFound("Extra", input.extraId);
      return extra;
    }),

  create: dispatcherProcedure
    .input(extraCreateSchema)
    .mutation(async ({ ctx, input }) => {
      const id = generateId("ext");
      try {
        return await ctx.repositories.extra.create(id, ctx.tenantId, input);
      } catch (err) {
        handleUniqueConstraint(err, "An extra charge with this code or external ID already exists.");
      }
    }),

  update: dispatcherProcedure
    .input(z.object({ extraId: z.string() }).merge(extraUpdateSchema))
    .mutation(async ({ ctx, input }) => {
      const { extraId, ...data } = input;
      try {
        const updated = await ctx.repositories.extra.update(extraId, ctx.tenantId, data);
        if (!updated) throwNotFound("Extra", extraId);
        return updated;
      } catch (err) {
        handleUniqueConstraint(err, "An extra charge with this code or external ID already exists.");
      }
    }),

  delete: dispatcherProcedure
    .input(z.object({ extraId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const deleted = await ctx.repositories.extra.softDelete(input.extraId, ctx.tenantId);
      if (!deleted) throwNotFound("Extra", input.extraId);
      return { success: true };
    }),
});
