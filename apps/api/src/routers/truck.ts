import { truckCreateSchema, truckUpdateSchema } from "@dcop/types";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { router, authedProcedure, dispatcherProcedure } from "../lib/trpc";
import { generateId } from "../lib/id";
import { throwNotFound, handleUniqueConstraint } from "../lib/errors";
import { paginationInput, paginate } from "../lib/pagination";
import { resolveDriverForTruck } from "../lib/resolve-driver";

export const truckRouter = router({
  list: authedProcedure.query(({ ctx }) =>
    ctx.repositories.truck.listByTenant(ctx.tenantId)),

  listPaginated: authedProcedure
    .input(paginationInput)
    .query(async ({ ctx, input }) => {
      const rows = await ctx.repositories.truck.listByTenant(ctx.tenantId, input);
      return paginate(rows, input.limit);
    }),

  listLive: authedProcedure.query(({ ctx }) =>
    ctx.repositories.dispatcher.listLiveTrucks(ctx.tenantId)),

  listAvailableAtPlant: authedProcedure
    .input(z.object({ plantId: z.string() }))
    .query(async ({ ctx, input }) => {
      const allTrucks = await ctx.repositories.truck.listByTenant(ctx.tenantId);
      // Filter to trucks at the specified plant with available statuses
      const availableStatuses = new Set(["at_plant", "idle"]);
      return allTrucks.filter(
        (t) => t.homePlantId === input.plantId && availableStatuses.has(t.status),
      );
    }),

  resolveDriver: authedProcedure
    .input(z.object({
      truckId: z.string(),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    }))
    .query(async ({ ctx, input }) => {
      const driverId = await resolveDriverForTruck(
        input.truckId, input.date, ctx.tenantId, ctx.repositories,
      );
      if (!driverId) return null;
      const worker = await ctx.repositories.worker.getById(driverId, ctx.tenantId);
      return worker ?? null;
    }),

  getById: authedProcedure
    .input(z.object({ truckId: z.string() }))
    .query(async ({ ctx, input }) => {
      const truck = await ctx.repositories.truck.getById(input.truckId, ctx.tenantId);
      if (!truck) throwNotFound("Truck", input.truckId);
      return truck;
    }),

  create: dispatcherProcedure
    .input(truckCreateSchema)
    .mutation(async ({ ctx, input }) => {
      const plant = await ctx.repositories.plant.getById(input.homePlantId, ctx.tenantId);
      if (!plant) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Plant ${input.homePlantId} not found.` });
      }
      const id = generateId("truck");
      try {
        return await ctx.repositories.truck.create(id, ctx.tenantId, input);
      } catch (err) {
        handleUniqueConstraint(err, "A truck with this number or external ID already exists.");
      }
    }),

  update: dispatcherProcedure
    .input(z.object({ truckId: z.string() }).merge(truckUpdateSchema))
    .mutation(async ({ ctx, input }) => {
      const { truckId, ...data } = input;
      if (data.homePlantId) {
        const plant = await ctx.repositories.plant.getById(data.homePlantId, ctx.tenantId);
        if (!plant) {
          throw new TRPCError({ code: "BAD_REQUEST", message: `Plant ${data.homePlantId} not found.` });
        }
      }
      try {
        const updated = await ctx.repositories.truck.update(truckId, ctx.tenantId, data);
        if (!updated) throwNotFound("Truck", truckId);
        return updated;
      } catch (err) {
        handleUniqueConstraint(err, "A truck with this number or external ID already exists.");
      }
    }),

  delete: dispatcherProcedure
    .input(z.object({ truckId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const deleted = await ctx.repositories.truck.softDelete(input.truckId, ctx.tenantId);
      if (!deleted) throwNotFound("Truck", input.truckId);
      return { success: true };
    }),
});
