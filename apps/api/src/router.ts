import { checkDatabaseConnection } from "@dcop/db";
import {
  featureFlagsSchema,
  membershipCreateSchema,
  membershipUpdateSchema,
  operationalDefaultsSchema,
  roleChangeSchema,
  tenantUpdateSchema,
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
