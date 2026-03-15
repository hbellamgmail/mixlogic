import { checkDatabaseConnection } from "@dcop/db";
import {
  areaCreateSchema,
  areaUpdateSchema,
  featureFlagsSchema,
  membershipCreateSchema,
  membershipUpdateSchema,
  operationalDefaultsSchema,
  plantCreateSchema,
  plantUpdateSchema,
  roleChangeSchema,
  tenantUpdateSchema,
  truckCreateSchema,
  truckUpdateSchema,
  userCreateSchema,
  userUpdateSchema,
} from "@dcop/types";
import crypto from "node:crypto";
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import { z } from "zod";

import type { Context } from "./context";

const t = initTRPC.context<Context>().create({
  transformer: superjson,
});

export const appRouter = t.router({
  system: t.router({
    status: t.procedure.query(async ({ ctx }) => {
      const database = await checkDatabaseConnection(ctx.clients);

      return {
        service: "api",
        tenantId: ctx.tenantId,
        databaseConfigured: database.configured,
        databaseReachable: database.reachable,
        databaseError: database.error,
        redisConfigured: ctx.clients.redis.configured,
        wsPath: ctx.env.WS_PATH,
      };
    }),
  }),

  tickets: t.router({
    listToday: t.procedure.query(({ ctx }) => ctx.repositories.dispatcher.listTodayTickets(ctx.tenantId)),
    getById: t.procedure
      .input(z.object({ ticketId: z.string() }))
      .query(({ ctx, input }) => ctx.repositories.dispatcher.getTicketById(ctx.tenantId, input.ticketId)),
  }),

  trucks: t.router({
    listLive: t.procedure.query(({ ctx }) => ctx.repositories.dispatcher.listLiveTrucks(ctx.tenantId)),
  }),

  plants: t.router({
    listStatus: t.procedure.query(({ ctx }) => ctx.repositories.dispatcher.listPlantStatus(ctx.tenantId)),
  }),

  copilot: t.router({
    pendingSuggestions: t.procedure.query(({ ctx }) => ctx.repositories.dispatcher.listPendingSuggestions(ctx.tenantId)),
    respondToSuggestion: t.procedure
      .input(
        z.object({
          suggestionId: z.string(),
          response: z.enum(["accepted", "modified", "ignored"]),
          modification: z.string().optional(),
        }),
      )
      .mutation(async ({ ctx, input }) => {
        const updated = await ctx.repositories.dispatcher.respondToSuggestion({
          tenantId: ctx.tenantId,
          suggestionId: input.suggestionId,
          response: input.response,
          modification: input.modification,
        });

        if (!updated) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: `Suggestion ${input.suggestionId} was not found for tenant ${ctx.tenantId}.`,
          });
        }

        return updated;
      }),
  }),

  tenant: t.router({
    get: t.procedure.query(async ({ ctx }) => {
      const tenant = await ctx.repositories.tenant.getById(ctx.tenantId);
      if (!tenant) {
        throw new TRPCError({ code: "NOT_FOUND", message: `Tenant ${ctx.tenantId} not found.` });
      }
      return tenant;
    }),

    update: t.procedure
      .input(tenantUpdateSchema)
      .mutation(async ({ ctx, input }) => {
        const updated = await ctx.repositories.tenant.update(ctx.tenantId, input);
        if (!updated) {
          throw new TRPCError({ code: "NOT_FOUND", message: `Tenant ${ctx.tenantId} not found.` });
        }
        return updated;
      }),

    updateFeatures: t.procedure
      .input(featureFlagsSchema)
      .mutation(async ({ ctx, input }) => {
        const updated = await ctx.repositories.tenant.updateFeatures(ctx.tenantId, input);
        if (!updated) {
          throw new TRPCError({ code: "NOT_FOUND", message: `Tenant ${ctx.tenantId} not found.` });
        }
        return updated;
      }),

    updateOperationalDefaults: t.procedure
      .input(operationalDefaultsSchema)
      .mutation(async ({ ctx, input }) => {
        const updated = await ctx.repositories.tenant.updateOperationalDefaults(ctx.tenantId, input);
        if (!updated) {
          throw new TRPCError({ code: "NOT_FOUND", message: `Tenant ${ctx.tenantId} not found.` });
        }
        return updated;
      }),
  }),

  user: t.router({
    me: t.procedure.query(async ({ ctx }) => {
      if (!ctx.user) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "No authenticated user." });
      }
      return ctx.user;
    }),

    getById: t.procedure
      .input(z.object({ userId: z.string() }))
      .query(async ({ ctx, input }) => {
        const user = await ctx.repositories.user.getById(input.userId);
        if (!user) {
          throw new TRPCError({ code: "NOT_FOUND", message: `User ${input.userId} not found.` });
        }
        return user;
      }),

    list: t.procedure.query(async ({ ctx }) => {
      return ctx.repositories.user.list();
    }),

    create: t.procedure
      .input(userCreateSchema)
      .mutation(async ({ ctx, input }) => {
        const id = `usr_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
        return ctx.repositories.user.create(id, input);
      }),

    update: t.procedure
      .input(z.object({ userId: z.string() }).merge(userUpdateSchema))
      .mutation(async ({ ctx, input }) => {
        const { userId, ...data } = input;
        const updated = await ctx.repositories.user.update(userId, data);
        if (!updated) {
          throw new TRPCError({ code: "NOT_FOUND", message: `User ${userId} not found.` });
        }
        return updated;
      }),
  }),

  membership: t.router({
    listByTenant: t.procedure.query(async ({ ctx }) => {
      return ctx.repositories.membership.listByTenant(ctx.tenantId);
    }),

    getById: t.procedure
      .input(z.object({ membershipId: z.string() }))
      .query(async ({ ctx, input }) => {
        const membership = await ctx.repositories.membership.getById(input.membershipId);
        if (!membership) {
          throw new TRPCError({ code: "NOT_FOUND", message: `Membership ${input.membershipId} not found.` });
        }
        return membership;
      }),

    create: t.procedure
      .input(membershipCreateSchema)
      .mutation(async ({ ctx, input }) => {
        const id = `mem_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
        const invitedBy = ctx.user?.id ?? null;
        return ctx.repositories.membership.create(id, ctx.tenantId, input, invitedBy);
      }),

    updateStatus: t.procedure
      .input(z.object({ membershipId: z.string() }).merge(membershipUpdateSchema))
      .mutation(async ({ ctx, input }) => {
        const { membershipId, ...data } = input;
        const updated = await ctx.repositories.membership.updateStatus(membershipId, data);
        if (!updated) {
          throw new TRPCError({ code: "NOT_FOUND", message: `Membership ${membershipId} not found.` });
        }
        return updated;
      }),

    changeRole: t.procedure
      .input(z.object({ membershipId: z.string() }).merge(roleChangeSchema))
      .mutation(async ({ ctx, input }) => {
        const { membershipId, ...data } = input;
        const updated = await ctx.repositories.membership.changeRole(membershipId, data);
        if (!updated) {
          throw new TRPCError({ code: "NOT_FOUND", message: `Membership ${membershipId} not found.` });
        }
        return updated;
      }),
  }),

  area: t.router({
    list: t.procedure.query(({ ctx }) =>
      ctx.repositories.area.listByTenant(ctx.tenantId)),

    getById: t.procedure
      .input(z.object({ areaId: z.string() }))
      .query(async ({ ctx, input }) => {
        const area = await ctx.repositories.area.getById(input.areaId);
        if (!area) {
          throw new TRPCError({ code: "NOT_FOUND", message: `Area ${input.areaId} not found.` });
        }
        return area;
      }),

    create: t.procedure
      .input(areaCreateSchema)
      .mutation(async ({ ctx, input }) => {
        const id = `area_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
        return ctx.repositories.area.create(id, ctx.tenantId, input);
      }),

    update: t.procedure
      .input(z.object({ areaId: z.string() }).merge(areaUpdateSchema))
      .mutation(async ({ ctx, input }) => {
        const { areaId, ...data } = input;
        const updated = await ctx.repositories.area.update(areaId, data);
        if (!updated) {
          throw new TRPCError({ code: "NOT_FOUND", message: `Area ${areaId} not found.` });
        }
        return updated;
      }),

    delete: t.procedure
      .input(z.object({ areaId: z.string() }))
      .mutation(async ({ ctx, input }) => {
        const plants = await ctx.repositories.plantConfig.listByArea(input.areaId);
        if (plants.length > 0) {
          throw new TRPCError({
            code: "PRECONDITION_FAILED",
            message: `Cannot delete area: ${plants.length} plant(s) still assigned. Reassign or remove them first.`,
          });
        }
        const deleted = await ctx.repositories.area.softDelete(input.areaId);
        if (!deleted) {
          throw new TRPCError({ code: "NOT_FOUND", message: `Area ${input.areaId} not found.` });
        }
        return { success: true };
      }),
  }),

  plantConfig: t.router({
    list: t.procedure.query(({ ctx }) =>
      ctx.repositories.plantConfig.listByTenant(ctx.tenantId)),

    create: t.procedure
      .input(plantCreateSchema)
      .mutation(async ({ ctx, input }) => {
        const area = await ctx.repositories.area.getById(input.areaId);
        if (!area || area.tenantId !== ctx.tenantId) {
          throw new TRPCError({ code: "BAD_REQUEST", message: `Area ${input.areaId} not found.` });
        }
        const id = `plant_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
        return ctx.repositories.plantConfig.create(id, ctx.tenantId, input);
      }),

    update: t.procedure
      .input(z.object({ plantId: z.string() }).merge(plantUpdateSchema))
      .mutation(async ({ ctx, input }) => {
        const { plantId, ...data } = input;
        if (data.areaId) {
          const area = await ctx.repositories.area.getById(data.areaId);
          if (!area || area.tenantId !== ctx.tenantId) {
            throw new TRPCError({ code: "BAD_REQUEST", message: `Area ${data.areaId} not found.` });
          }
        }
        const updated = await ctx.repositories.plantConfig.update(plantId, data);
        if (!updated) {
          throw new TRPCError({ code: "NOT_FOUND", message: `Plant ${plantId} not found.` });
        }
        return updated;
      }),

    delete: t.procedure
      .input(z.object({ plantId: z.string() }))
      .mutation(async ({ ctx, input }) => {
        const trucks = await ctx.repositories.fleetConfig.listByPlant(input.plantId);
        if (trucks.length > 0) {
          throw new TRPCError({
            code: "PRECONDITION_FAILED",
            message: `Cannot delete plant: ${trucks.length} truck(s) still assigned as home plant. Reassign them first.`,
          });
        }
        const deleted = await ctx.repositories.plantConfig.softDelete(input.plantId);
        if (!deleted) {
          throw new TRPCError({ code: "NOT_FOUND", message: `Plant ${input.plantId} not found.` });
        }
        return { success: true };
      }),
  }),

  fleetConfig: t.router({
    list: t.procedure.query(({ ctx }) =>
      ctx.repositories.fleetConfig.listByTenant(ctx.tenantId)),

    getById: t.procedure
      .input(z.object({ truckId: z.string() }))
      .query(async ({ ctx, input }) => {
        const truck = await ctx.repositories.fleetConfig.getById(input.truckId);
        if (!truck) {
          throw new TRPCError({ code: "NOT_FOUND", message: `Truck ${input.truckId} not found.` });
        }
        return truck;
      }),

    create: t.procedure
      .input(truckCreateSchema)
      .mutation(async ({ ctx, input }) => {
        const plant = await ctx.repositories.plantConfig.getById(input.homePlantId);
        if (!plant || plant.tenantId !== ctx.tenantId) {
          throw new TRPCError({ code: "BAD_REQUEST", message: `Plant ${input.homePlantId} not found.` });
        }
        const id = `truck_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
        try {
          return await ctx.repositories.fleetConfig.create(id, ctx.tenantId, input);
        } catch (err) {
          if (err instanceof Error && err.message.includes("unique")) {
            throw new TRPCError({
              code: "CONFLICT",
              message: "A truck with this number or external ID already exists.",
            });
          }
          throw err;
        }
      }),

    update: t.procedure
      .input(z.object({ truckId: z.string() }).merge(truckUpdateSchema))
      .mutation(async ({ ctx, input }) => {
        const { truckId, ...data } = input;
        if (data.homePlantId) {
          const plant = await ctx.repositories.plantConfig.getById(data.homePlantId);
          if (!plant || plant.tenantId !== ctx.tenantId) {
            throw new TRPCError({ code: "BAD_REQUEST", message: `Plant ${data.homePlantId} not found.` });
          }
        }
        try {
          const updated = await ctx.repositories.fleetConfig.update(truckId, data);
          if (!updated) {
            throw new TRPCError({ code: "NOT_FOUND", message: `Truck ${truckId} not found.` });
          }
          return updated;
        } catch (err) {
          if (err instanceof Error && err.message.includes("unique")) {
            throw new TRPCError({
              code: "CONFLICT",
              message: "A truck with this number or external ID already exists.",
            });
          }
          throw err;
        }
      }),

    delete: t.procedure
      .input(z.object({ truckId: z.string() }))
      .mutation(async ({ ctx, input }) => {
        const deleted = await ctx.repositories.fleetConfig.softDelete(input.truckId);
        if (!deleted) {
          throw new TRPCError({ code: "NOT_FOUND", message: `Truck ${input.truckId} not found.` });
        }
        return { success: true };
      }),
  }),

  tracking: t.router({
    getTicketTracking: t.procedure
      .input(z.object({ trackingCode: z.string() }))
      .query(({ ctx, input }) => {
        const snapshot = ctx.state.getTicketTracking(input.trackingCode);

        if (!snapshot) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: `Tracking code ${input.trackingCode} was not found.`,
          });
        }

        return {
          ...snapshot,
          wsPath: ctx.env.WS_PATH,
        };
      }),
  }),
});

export type AppRouter = typeof appRouter;
