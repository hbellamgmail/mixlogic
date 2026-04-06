import { z } from "zod";
import {
  createPlatformTenantSchema,
  platformTenantReinviteOwnerSchema,
  platformTenantStatusUpdateSchema,
} from "@dcop/types";

import { platformProcedure, router } from "../lib/trpc";
import {
  createPlatformTenant,
  loadPlatformTenantDetail,
  reinvitePlatformTenantOwner,
  updatePlatformTenantStatus,
} from "../lib/platform-tenant-management";
import { throwNotFound } from "../lib/errors";

export const platformTenantRouter = router({
  list: platformProcedure.query(async ({ ctx }) => {
    return ctx.repositories.platformTenant.list();
  }),

  get: platformProcedure
    .input(z.object({ tenantId: z.string().min(1) }))
    .query(async ({ ctx, input }) => {
      const detail = await loadPlatformTenantDetail(ctx, input.tenantId);
      if (!detail) {
        throwNotFound("Tenant", input.tenantId);
      }
      return detail;
    }),

  create: platformProcedure
    .input(createPlatformTenantSchema)
    .mutation(async ({ ctx, input }) => {
      return createPlatformTenant(ctx, input);
    }),

  updateStatus: platformProcedure
    .input(platformTenantStatusUpdateSchema)
    .mutation(async ({ ctx, input }) => {
      return updatePlatformTenantStatus(ctx, input);
    }),

  reinviteOwner: platformProcedure
    .input(platformTenantReinviteOwnerSchema)
    .mutation(async ({ ctx, input }) => {
      return reinvitePlatformTenantOwner(ctx, input.tenantId);
    }),
});
