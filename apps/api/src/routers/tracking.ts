import { z } from "zod";

import { router, publicProcedure } from "../lib/trpc";
import { throwNotFound } from "../lib/errors";

export const trackingRouter = router({
  getTicketTracking: publicProcedure
    .input(z.object({ trackingCode: z.string() }))
    .query(({ ctx, input }) => {
      const snapshot = ctx.state.getTicketTracking(input.trackingCode);

      if (!snapshot) {
        throwNotFound("Tracking code", input.trackingCode);
      }

      return {
        ...snapshot,
        wsPath: ctx.env.WS_PATH,
      };
    }),
});
