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
import { materialRouter } from "./material";
import { mixRouter } from "./mix";
import { extraRouter } from "./extra";
import { additiveRouter } from "./additive";
import { customerRouter } from "./customer";
import { jobRouter } from "./job";
import { orderRouter } from "./order";
import { scheduleRouter } from "./schedule";
import { pricingRouter } from "./pricing";
import { roleRouter } from "./role";
import { memberRouter } from "./member";
import { platformTenantRouter } from "./platform-tenant";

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
  material: materialRouter,
  mix: mixRouter,
  extra: extraRouter,
  additive: additiveRouter,
  customer: customerRouter,
  job: jobRouter,
  order: orderRouter,
  schedule: scheduleRouter,
  pricing: pricingRouter,
  role: roleRouter,
  member: memberRouter,
  platformTenant: platformTenantRouter,
});

export type AppRouter = typeof appRouter;
