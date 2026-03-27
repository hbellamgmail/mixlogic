import { plantCreateSchema, plantUpdateSchema, plantCatalogQuerySchema } from "@dcop/types";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { router, authedProcedure, dispatcherProcedure } from "../lib/trpc";
import { generateId } from "../lib/id";
import { throwNotFound, handleUniqueConstraint } from "../lib/errors";
import { paginationInput, paginate } from "../lib/pagination";

export const plantRouter = router({
  list: authedProcedure.query(({ ctx }) =>
    ctx.repositories.plant.listByTenant(ctx.tenantId)),

  listPaginated: authedProcedure
    .input(paginationInput)
    .query(async ({ ctx, input }) => {
      const rows = await ctx.repositories.plant.listByTenant(ctx.tenantId, input);
      return paginate(rows, input.limit);
    }),

  listCatalog: authedProcedure
    .input(plantCatalogQuerySchema)
    .query(({ ctx, input }) => ctx.repositories.plant.listCatalogPage(ctx.tenantId, input)),

  listStatus: authedProcedure.query(({ ctx }) =>
    ctx.repositories.dispatcher.listPlantStatus(ctx.tenantId)),

  getById: authedProcedure
    .input(z.object({ plantId: z.string() }))
    .query(async ({ ctx, input }) => {
      const plant = await ctx.repositories.plant.getById(input.plantId, ctx.tenantId);
      if (!plant) throwNotFound("Plant", input.plantId);
      return plant;
    }),

  create: dispatcherProcedure
    .input(plantCreateSchema)
    .mutation(async ({ ctx, input }) => {
      const area = await ctx.repositories.area.getById(input.areaId, ctx.tenantId);
      if (!area) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Area ${input.areaId} not found.` });
      }
      const id = generateId("plant");
      return ctx.repositories.plant.create(id, ctx.tenantId, input);
    }),

  update: dispatcherProcedure
    .input(z.object({ plantId: z.string() }).merge(plantUpdateSchema))
    .mutation(async ({ ctx, input }) => {
      const { plantId, ...data } = input;
      if (data.areaId) {
        const area = await ctx.repositories.area.getById(data.areaId, ctx.tenantId);
        if (!area) {
          throw new TRPCError({ code: "BAD_REQUEST", message: `Area ${data.areaId} not found.` });
        }
      }
      const updated = await ctx.repositories.plant.update(plantId, ctx.tenantId, data);
      if (!updated) throwNotFound("Plant", plantId);
      return updated;
    }),

  delete: dispatcherProcedure
    .input(z.object({ plantId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const deleted = await ctx.repositories.plant.softDelete(input.plantId, ctx.tenantId);
      if (!deleted) throwNotFound("Plant", input.plantId);
      return { success: true };
    }),
});
