import { areaCreateSchema, areaUpdateSchema } from "@dcop/types";
import { z } from "zod";

import { router, authedProcedure, dispatcherProcedure } from "../lib/trpc";
import { generateId } from "../lib/id";
import { throwNotFound, handleUniqueConstraint } from "../lib/errors";
import { paginationInput, paginate } from "../lib/pagination";

export const areaRouter = router({
  list: authedProcedure.query(({ ctx }) =>
    ctx.repositories.area.listByTenant(ctx.tenantId)),

  listPaginated: authedProcedure
    .input(paginationInput)
    .query(async ({ ctx, input }) => {
      const rows = await ctx.repositories.area.listByTenant(ctx.tenantId, input);
      return paginate(rows, input.limit);
    }),

  getById: authedProcedure
    .input(z.object({ areaId: z.string() }))
    .query(async ({ ctx, input }) => {
      const area = await ctx.repositories.area.getById(input.areaId, ctx.tenantId);
      if (!area) throwNotFound("Area", input.areaId);
      return area;
    }),

  create: dispatcherProcedure
    .input(areaCreateSchema)
    .mutation(async ({ ctx, input }) => {
      try {
        const id = generateId("area");
        return await ctx.repositories.area.create(id, ctx.tenantId, input);
      } catch (err) {
        handleUniqueConstraint(err, `Area with externalId ${input.externalId} already exists.`);
      }
    }),

  update: dispatcherProcedure
    .input(z.object({ areaId: z.string() }).merge(areaUpdateSchema))
    .mutation(async ({ ctx, input }) => {
      const { areaId, ...data } = input;
      const updated = await ctx.repositories.area.update(areaId, ctx.tenantId, data);
      if (!updated) throwNotFound("Area", areaId);
      return updated;
    }),

  delete: dispatcherProcedure
    .input(z.object({ areaId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const deleted = await ctx.repositories.area.softDelete(input.areaId, ctx.tenantId);
      if (!deleted) throwNotFound("Area", input.areaId);
      return { success: true };
    }),
});
