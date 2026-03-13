import { checkDatabaseConnection } from "@dcop/db";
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
