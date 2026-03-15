import { checkDatabaseConnection } from "@dcop/db";
import { router, publicProcedure } from "../lib/trpc";

export const systemRouter = router({
  status: publicProcedure.query(async ({ ctx }) => {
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
});
