import { truckCatalogQuerySchema, truckCreateSchema, truckUpdateSchema } from "@dcop/types";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { router, permissionProcedure, assertPlantInScope } from "../lib/trpc";
import { generateId } from "../lib/id";
import { throwNotFound, handleUniqueConstraint } from "../lib/errors";
import { paginationInput, paginate } from "../lib/pagination";
import { resolveDriverForTruck } from "../lib/resolve-driver";
import { getTruckSyncUpdate } from "../lib/ticket-state-machine";
import { syncOrderStatus } from "../lib/sync-order-status";

export const truckRouter = router({
  list: permissionProcedure("fleet", "read").query(({ ctx }) =>
    ctx.repositories.truck.listByTenant(ctx.tenantId)),

  listPaginated: permissionProcedure("fleet", "read")
    .input(paginationInput)
    .query(async ({ ctx, input }) => {
      const rows = await ctx.repositories.truck.listByTenant(ctx.tenantId, input);
      return paginate(rows, input.limit);
    }),

  listCatalog: permissionProcedure("fleet", "read")
    .input(truckCatalogQuerySchema)
    .query(({ ctx, input }) => ctx.repositories.truck.listCatalogPage(ctx.tenantId, input)),

  summary: permissionProcedure("fleet", "read").query(({ ctx }) =>
    ctx.repositories.truck.getCatalogSummary(ctx.tenantId)),

  listLive: permissionProcedure("fleet", "read").query(({ ctx }) =>
    ctx.repositories.dispatcher.listLiveTrucks(ctx.tenantId)),

  listAvailableAtPlant: permissionProcedure("fleet", "read")
    .input(z.object({ plantId: z.string() }))
    .query(async ({ ctx, input }) => {
      const allTrucks = await ctx.repositories.truck.listByTenant(ctx.tenantId);
      // Filter to trucks at the specified plant with available statuses
      const availableStatuses = new Set(["at_plant", "idle"]);
      return allTrucks.filter(
        (t) => t.homePlantId === input.plantId && availableStatuses.has(t.status),
      );
    }),

  resolveDriver: permissionProcedure("fleet", "read")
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

  getById: permissionProcedure("fleet", "read")
    .input(z.object({ truckId: z.string() }))
    .query(async ({ ctx, input }) => {
      const truck = await ctx.repositories.truck.getById(input.truckId, ctx.tenantId);
      if (!truck) throwNotFound("Truck", input.truckId);
      return truck;
    }),

  create: permissionProcedure("fleet", "write")
    .input(truckCreateSchema)
    .mutation(async ({ ctx, input }) => {
      assertPlantInScope(ctx.session, input.homePlantId);
      const plant = await ctx.repositories.plant.getById(input.homePlantId, ctx.tenantId);
      if (!plant) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Plant ${input.homePlantId} not found.` });
      }
      const id = generateId("truck");
      try {
        const created = await ctx.repositories.truck.create(id, ctx.tenantId, input);
        ctx.publish(["trucks"]);
        return created;
      } catch (err) {
        handleUniqueConstraint(err, "A truck with this number or external ID already exists.");
      }
    }),

  update: permissionProcedure("fleet", "write")
    .input(z.object({ truckId: z.string() }).merge(truckUpdateSchema))
    .mutation(async ({ ctx, input }) => {
      const { truckId, ...data } = input;
      if (data.homePlantId) {
        assertPlantInScope(ctx.session, data.homePlantId);
        const plant = await ctx.repositories.plant.getById(data.homePlantId, ctx.tenantId);
        if (!plant) {
          throw new TRPCError({ code: "BAD_REQUEST", message: `Plant ${data.homePlantId} not found.` });
        }
      }
      try {
        const updated = await ctx.repositories.truck.update(truckId, ctx.tenantId, data);
        if (!updated) throwNotFound("Truck", truckId);

        // When a driver is assigned, auto-promote any "scheduled" tickets on
        // this truck to "assigned" so they become batchable.
        if (data.driverId) {
          const scheduledTickets = await ctx.repositories.ticket.listScheduledByTruck(truckId, ctx.tenantId);
          const now = new Date();
          const affectedOrderIds = new Set<string>();

          for (const ticket of scheduledTickets) {
            if (ticket.driverId) continue; // already has a driver, skip

            await ctx.repositories.ticket.update(ticket.id, ctx.tenantId, {
              driverId: data.driverId,
              status: "assigned",
              assignedTime: now,
            });

            // Sync truck live status for the first promoted ticket
            const truckSync = getTruckSyncUpdate(
              { id: ticket.id, truckId, driverId: data.driverId, quantityYd: ticket.quantityYd },
              "assigned",
            );
            if (truckSync) {
              await ctx.repositories.truck.updateLiveStatus(truckId, ctx.tenantId, truckSync);
            }

            affectedOrderIds.add(ticket.orderId);
          }

          // Sync order status for all affected orders
          for (const orderId of affectedOrderIds) {
            await syncOrderStatus(orderId, ctx.tenantId, ctx.repositories);
          }
        }

        ctx.publish(["trucks", "tickets", "orders"]);
        return updated;
      } catch (err) {
        handleUniqueConstraint(err, "A truck with this number or external ID already exists.");
      }
    }),

  delete: permissionProcedure("fleet", "delete")
    .input(z.object({ truckId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const deleted = await ctx.repositories.truck.softDelete(input.truckId, ctx.tenantId);
      if (!deleted) throwNotFound("Truck", input.truckId);
      ctx.publish(["trucks"]);
      return { success: true };
    }),
});
