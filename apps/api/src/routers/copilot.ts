import { z } from "zod";

import { router, authedProcedure, dispatcherProcedure } from "../lib/trpc";
import { throwNotFound } from "../lib/errors";

export const copilotRouter = router({
  pendingSuggestions: authedProcedure.query(({ ctx }) =>
    ctx.repositories.dispatcher.listPendingSuggestions(ctx.tenantId)),

  respondToSuggestion: dispatcherProcedure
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
