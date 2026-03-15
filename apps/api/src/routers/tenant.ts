import {
  featureFlagsSchema,
  operationalDefaultsSchema,
  tenantUpdateSchema,
} from "@dcop/types";

import { router, authedProcedure, adminProcedure } from "../lib/trpc";
import { throwNotFound } from "../lib/errors";

export const tenantRouter = router({
  get: authedProcedure.query(async ({ ctx }) => {
    const tenant = await ctx.repositories.tenant.getById(ctx.tenantId);
    if (!tenant) throwNotFound("Tenant", ctx.tenantId);
    return tenant;
  }),

  update: adminProcedure
    .input(tenantUpdateSchema)
    .mutation(async ({ ctx, input }) => {
      const updated = await ctx.repositories.tenant.update(ctx.tenantId, input);
      if (!updated) throwNotFound("Tenant", ctx.tenantId);
      return updated;
    }),

  updateFeatures: adminProcedure
    .input(featureFlagsSchema)
    .mutation(async ({ ctx, input }) => {
      const updated = await ctx.repositories.tenant.updateFeatures(ctx.tenantId, input);
      if (!updated) throwNotFound("Tenant", ctx.tenantId);
      return updated;
    }),

  updateOperationalDefaults: adminProcedure
    .input(operationalDefaultsSchema)
    .mutation(async ({ ctx, input }) => {
      const updated = await ctx.repositories.tenant.updateOperationalDefaults(ctx.tenantId, input);
      if (!updated) throwNotFound("Tenant", ctx.tenantId);
      return updated;
    }),
});
