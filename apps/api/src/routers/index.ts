import { router } from "../lib/trpc";

import { systemRouter } from "./system";
import { areaRouter } from "./area";
import { plantRouter } from "./plant";
import { truckRouter } from "./truck";
import { workerRouter } from "./worker";
import { tenantRouter } from "./tenant";
import { userRouter } from "./user";
import { membershipRouter } from "./membership";
import { ticketRouter } from "./ticket";
import { copilotRouter } from "./copilot";
import { trackingRouter } from "./tracking";

export const appRouter = router({
  system: systemRouter,
  area: areaRouter,
  plant: plantRouter,
  truck: truckRouter,
  worker: workerRouter,
  tenant: tenantRouter,
  user: userRouter,
  membership: membershipRouter,
  ticket: ticketRouter,
  copilot: copilotRouter,
  tracking: trackingRouter,
});

export type AppRouter = typeof appRouter;
