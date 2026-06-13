import { extraCreateSchema, extraUpdateSchema, extraCatalogQuerySchema } from "@dcop/types";
import { z } from "zod";

import { router, permissionProcedure } from "../lib/trpc";
import { generateId } from "../lib/id";
import { throwNotFound, handleUniqueConstraint } from "../lib/errors";
import { paginationInput, paginate } from "../lib/pagination";

export const extraRouter = router({
  list: permissionProcedure("pricing", "read").query(({ ctx }) =>
    ctx.repositories.extra.listByTenant(ctx.tenantId)),

  listPaginated: permissionProcedure("pricing", "read")
    .input(paginationInput)
    .query(async ({ ctx, input }) => {
      const rows = await ctx.repositories.extra.listByTenant(ctx.tenantId, input);
      return paginate(rows, input.limit);
    }),

  listCatalog: permissionProcedure("pricing", "read")
    .input(extraCatalogQuerySchema)
    .query(({ ctx, input }) => ctx.repositories.extra.listCatalogPage(ctx.tenantId, input)),

  getById: permissionProcedure("pricing", "read")
    .input(z.object({ extraId: z.string() }))
    .query(async ({ ctx, input }) => {
      const extra = await ctx.repositories.extra.getById(input.extraId, ctx.tenantId);
      if (!extra) throwNotFound("Extra", input.extraId);
      return extra;
    }),

  create: permissionProcedure("pricing", "write")
    .input(extraCreateSchema)
    .mutation(async ({ ctx, input }) => {
      const id = generateId("ext");
      try {
        return await ctx.repositories.extra.create(id, ctx.tenantId, input);
      } catch (err) {
        handleUniqueConstraint(err, "An extra charge with this code or external ID already exists.");
      }
    }),

  update: permissionProcedure("pricing", "write")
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

  delete: permissionProcedure("pricing", "delete")
    .input(z.object({ extraId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const deleted = await ctx.repositories.extra.softDelete(input.extraId, ctx.tenantId);
      if (!deleted) throwNotFound("Extra", input.extraId);
      return { success: true };
    }),
});
