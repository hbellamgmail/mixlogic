import { plantCreateSchema, plantUpdateSchema, plantCatalogQuerySchema } from "@dcop/types";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { router, permissionProcedure, assertPlantInScope } from "../lib/trpc";
import { generateId } from "../lib/id";
import { throwNotFound, handleUniqueConstraint } from "../lib/errors";
import { paginationInput, paginate } from "../lib/pagination";
import {
  buildPlantDashboardViewModel,
  buildPlantOpsCardViewModel,
  filterSuggestionsForPlant,
} from "../lib/mappers/plant-ops";

export const plantRouter = router({
  list: permissionProcedure("plant_ops", "read").query(({ ctx }) =>
    ctx.repositories.plant.listByTenant(ctx.tenantId)),

  listPaginated: permissionProcedure("plant_ops", "read")
    .input(paginationInput)
    .query(async ({ ctx, input }) => {
      const rows = await ctx.repositories.plant.listByTenant(ctx.tenantId, input);
      return paginate(rows, input.limit);
    }),

  listCatalog: permissionProcedure("plant_ops", "read")
    .input(plantCatalogQuerySchema)
    .query(({ ctx, input }) => ctx.repositories.plant.listCatalogPage(ctx.tenantId, input)),

  listStatus: permissionProcedure("plant_ops", "read").query(({ ctx }) =>
    ctx.repositories.dispatcher.listPlantStatus(ctx.tenantId)),

  /**
   * Plant ops listing — one card per plant in the tenant. Real plant rows
   * + real copilot suggestions; aggregate metrics SYNTHESIZED from existing
   * plant columns until ticket-based aggregation lands.
   */
  listOpsCards: permissionProcedure("plant_ops", "read").query(async ({ ctx }) => {
    const [plants, allSuggestions] = await Promise.all([
      ctx.repositories.plant.listByTenant(ctx.tenantId),
      ctx.repositories.dispatcher.listPendingSuggestions(ctx.tenantId),
    ]);
    const now = new Date();
    return plants.map((plant) =>
      buildPlantOpsCardViewModel(
        plant,
        filterSuggestionsForPlant(allSuggestions, plant.id),
        now,
      ),
    );
  }),

  /**
   * Plant ops dashboard for a single plant. Real plant row + real
   * copilot suggestions; aggregate metrics SYNTHESIZED until
   * ticket-based aggregation lands.
   */
  getDashboard: permissionProcedure("plant_ops", "read")
    .input(z.object({ plantId: z.string() }))
    .query(async ({ ctx, input }) => {
      assertPlantInScope(ctx.session, input.plantId);
      const plant = await ctx.repositories.plant.getById(input.plantId, ctx.tenantId);
      if (!plant) throwNotFound("Plant", input.plantId);
      const allSuggestions = await ctx.repositories.dispatcher.listPendingSuggestions(
        ctx.tenantId,
      );
      return buildPlantDashboardViewModel(
        plant,
        filterSuggestionsForPlant(allSuggestions, input.plantId),
        new Date(),
      );
    }),

  getById: permissionProcedure("plant_ops", "read")
    .input(z.object({ plantId: z.string() }))
    .query(async ({ ctx, input }) => {
      assertPlantInScope(ctx.session, input.plantId);
      const plant = await ctx.repositories.plant.getById(input.plantId, ctx.tenantId);
      if (!plant) throwNotFound("Plant", input.plantId);
      return plant;
    }),

  create: permissionProcedure("plant_ops", "write")
    .input(plantCreateSchema)
    .mutation(async ({ ctx, input }) => {
      const area = await ctx.repositories.area.getById(input.areaId, ctx.tenantId);
      if (!area) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Area ${input.areaId} not found.` });
      }
      const id = generateId("plant");
      return ctx.repositories.plant.create(id, ctx.tenantId, input);
    }),

  update: permissionProcedure("plant_ops", "write")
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

  delete: permissionProcedure("plant_ops", "delete")
    .input(z.object({ plantId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      // Referential integrity: a plant cannot be deleted while trucks or
      // workers still call it home, or they would be orphaned (home plant
      // renders as "Unknown").
      const [homedTrucks, homedWorkers] = await Promise.all([
        ctx.repositories.truck.listByPlant(input.plantId),
        ctx.repositories.worker.listByPlant(input.plantId),
      ]);
      const blockers: string[] = [];
      if (homedTrucks.length > 0) blockers.push(`${homedTrucks.length} truck(s)`);
      if (homedWorkers.length > 0) blockers.push(`${homedWorkers.length} worker(s)`);
      if (blockers.length > 0) {
        throw new TRPCError({
          code: "CONFLICT",
          message: `Cannot delete a plant with ${blockers.join(" and ")} still assigned to it. Reassign them first.`,
        });
      }
      const deleted = await ctx.repositories.plant.softDelete(input.plantId, ctx.tenantId);
      if (!deleted) throwNotFound("Plant", input.plantId);
      return { success: true };
    }),
});
