import { z } from "zod";

import { router, permissionProcedure } from "../lib/trpc";
import { throwNotFound } from "../lib/errors";
import { generateScheduleOptimizationSuggestions } from "../lib/copilot/schedule-suggestion-generator";

const dateInput = z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) });

export const copilotRouter = router({
  pendingSuggestions: permissionProcedure("copilot", "read").query(({ ctx }) =>
    ctx.repositories.dispatcher.listPendingSuggestions(ctx.tenantId)),

  recentSuggestions: permissionProcedure("copilot", "read")
    .input(z.object({ limit: z.number().int().min(1).max(100).default(50) }).optional())
    .query(({ ctx, input }) =>
      ctx.repositories.dispatcher.listRecentSuggestions(ctx.tenantId, input?.limit ?? 50)),

  generateScheduleSuggestions: permissionProcedure("copilot", "write")
    .input(dateInput)
    .mutation(async ({ ctx, input }) => {
      const generated = await generateScheduleOptimizationSuggestions(ctx, input.date);
      const saved = await ctx.repositories.dispatcher.replaceScheduleSuggestionsForDate(
        ctx.tenantId,
        input.date,
        generated,
      );

      return {
        planningDate: input.date,
        generatedCount: saved.length,
        suggestions: saved,
      };
    }),

  respondToSuggestion: permissionProcedure("copilot", "write")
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
        throwNotFound("Suggestion", input.suggestionId);
      }

      return updated;
    }),
});
