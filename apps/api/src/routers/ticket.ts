import { z } from "zod";

import { router, authedProcedure } from "../lib/trpc";

export const ticketRouter = router({
  listToday: authedProcedure.query(({ ctx }) =>
    ctx.repositories.dispatcher.listTodayTickets(ctx.tenantId)),

  getById: authedProcedure
    .input(z.object({ ticketId: z.string() }))
    .query(({ ctx, input }) =>
      ctx.repositories.dispatcher.getTicketById(ctx.tenantId, input.ticketId)),
});
