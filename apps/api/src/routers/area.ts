import { areaCreateSchema, areaUpdateSchema } from "@dcop/types";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { router, permissionProcedure } from "../lib/trpc";
import { generateId } from "../lib/id";
import { throwNotFound, handleUniqueConstraint } from "../lib/errors";
import { paginationInput, paginate } from "../lib/pagination";

export const areaRouter = router({
  list: permissionProcedure("plant_ops", "read").query(({ ctx }) =>
    ctx.repositories.area.listByTenant(ctx.tenantId)),

  listPaginated: permissionProcedure("plant_ops", "read")
    .input(paginationInput)
    .query(async ({ ctx, input }) => {
      const rows = await ctx.repositories.area.listByTenant(ctx.tenantId, input);
      return paginate(rows, input.limit);
    }),

  getById: permissionProcedure("plant_ops", "read")
    .input(z.object({ areaId: z.string() }))
    .query(async ({ ctx, input }) => {
      const area = await ctx.repositories.area.getById(input.areaId, ctx.tenantId);
      if (!area) throwNotFound("Area", input.areaId);
      return area;
    }),

  create: permissionProcedure("plant_ops", "write")
    .input(areaCreateSchema)
    .mutation(async ({ ctx, input }) => {
      try {
        const id = generateId("area");
        return await ctx.repositories.area.create(id, ctx.tenantId, input);
      } catch (err) {
        handleUniqueConstraint(err, `Area with externalId ${input.externalId} already exists.`);
      }
    }),

  update: permissionProcedure("plant_ops", "write")
    .input(z.object({ areaId: z.string() }).merge(areaUpdateSchema))
    .mutation(async ({ ctx, input }) => {
      const { areaId, ...data } = input;
      const updated = await ctx.repositories.area.update(areaId, ctx.tenantId, data);
      if (!updated) throwNotFound("Area", areaId);
      return updated;
    }),

  delete: permissionProcedure("plant_ops", "delete")
    .input(z.object({ areaId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      // Referential integrity: an area cannot be deleted while it still has
      // plants, or those plants would be orphaned (invisible in the UI, which
      // renders by iterating live areas).
      const childPlants = await ctx.repositories.plant.listByArea(input.areaId);
      if (childPlants.length > 0) {
        throw new TRPCError({
          code: "CONFLICT",
          message: `Cannot delete an area with ${childPlants.length} plant(s). Remove or reassign all plants first.`,
        });
      }
      const deleted = await ctx.repositories.area.softDelete(input.areaId, ctx.tenantId);
      if (!deleted) throwNotFound("Area", input.areaId);
      return { success: true };
    }),
});
