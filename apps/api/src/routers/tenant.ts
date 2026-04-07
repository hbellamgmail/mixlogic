import {
  FEATURE_TIER_REQUIREMENTS,
  TIER_RANK,
  featureFlagsSchema,
  operationalDefaultsSchema,
  tenantOperationsSchema,
  tenantOrganizationSchema,
  tenantSecuritySchema,
  tenantUpdateSchema,
  type FeatureFlagsInput,
  type PlanTier,
} from "@dcop/types";
import { TRPCError } from "@trpc/server";

import { router, permissionProcedure } from "../lib/trpc";
import { throwNotFound } from "../lib/errors";
import { generateId } from "../lib/id";

export const tenantRouter = router({
  get: permissionProcedure("settings", "read").query(async ({ ctx }) => {
    const tenant = await ctx.repositories.tenant.getById(ctx.tenantId);
    if (!tenant) throwNotFound("Tenant", ctx.tenantId);
    return tenant;
  }),

  update: permissionProcedure("settings", "write")
    .input(tenantUpdateSchema)
    .mutation(async ({ ctx, input }) => {
      const updated = await ctx.repositories.tenant.update(ctx.tenantId, input);
      if (!updated) throwNotFound("Tenant", ctx.tenantId);
      await ctx.repositories.auditLog.append(generateId("aud"), {
        tenantId: ctx.tenantId,
        userId: ctx.user.id,
        resource: "settings",
        action: "write",
        entityType: "tenant",
        entityId: ctx.tenantId,
        detail: { action: "updateGeneric", changes: input },
      });
      return updated;
    }),

  updateOrganization: permissionProcedure("settings", "write")
    .input(tenantOrganizationSchema)
    .mutation(async ({ ctx, input }) => {
      const updated = await ctx.repositories.tenant.update(ctx.tenantId, input);
      if (!updated) throwNotFound("Tenant", ctx.tenantId);
      await ctx.repositories.auditLog.append(generateId("aud"), {
        tenantId: ctx.tenantId,
        userId: ctx.user.id,
        resource: "settings",
        action: "write",
        entityType: "tenant",
        entityId: ctx.tenantId,
        detail: { action: "updateOrganization", changes: input },
      });
      return updated;
    }),

  updateOperations: permissionProcedure("settings", "write")
    .input(tenantOperationsSchema)
    .mutation(async ({ ctx, input }) => {
      const updated = await ctx.repositories.tenant.updateOperations(ctx.tenantId, input);
      if (!updated) throwNotFound("Tenant", ctx.tenantId);
      await ctx.repositories.auditLog.append(generateId("aud"), {
        tenantId: ctx.tenantId,
        userId: ctx.user.id,
        resource: "settings",
        action: "write",
        entityType: "tenant",
        entityId: ctx.tenantId,
        detail: { action: "updateOperations", changes: input },
      });
      return updated;
    }),

  updateSecurity: permissionProcedure("settings", "write")
    .input(tenantSecuritySchema)
    .mutation(async ({ ctx, input }) => {
      if (input.ssoEnabled) {
        const tenant = await ctx.repositories.tenant.getById(ctx.tenantId);
        if (!tenant) throwNotFound("Tenant", ctx.tenantId);

        const hasSsoConfiguration = Boolean(tenant.ssoProvider && tenant.ssoConnectionId && tenant.ssoDomain);
        if (!hasSsoConfiguration) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "SSO must be configured before it can be enabled.",
          });
        }
      }

      const updated = await ctx.repositories.tenant.update(ctx.tenantId, input);
      if (!updated) throwNotFound("Tenant", ctx.tenantId);
      await ctx.repositories.auditLog.append(generateId("aud"), {
        tenantId: ctx.tenantId,
        userId: ctx.user.id,
        resource: "settings",
        action: "write",
        entityType: "tenant",
        entityId: ctx.tenantId,
        detail: { action: "updateSecurity", changes: input },
      });
      return updated;
    }),

  updateFeatures: permissionProcedure("settings", "write")
    .input(featureFlagsSchema)
    .mutation(async ({ ctx, input }) => {
      const tenant = await ctx.repositories.tenant.getById(ctx.tenantId);
      if (!tenant) throwNotFound("Tenant", ctx.tenantId);

      const tenantRank = TIER_RANK[tenant.planTier as PlanTier];
      const violations = (Object.entries(input) as [keyof FeatureFlagsInput, boolean][])
        .filter(([key, enabled]) =>
          enabled && TIER_RANK[FEATURE_TIER_REQUIREMENTS[key]] > tenantRank,
        )
        .map(([key]) => key);

      if (violations.length > 0) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: `Plan ${tenant.planTier} does not include: ${violations.join(", ")}.`,
        });
      }

      const updated = await ctx.repositories.tenant.updateFeatures(ctx.tenantId, input);
      if (!updated) throwNotFound("Tenant", ctx.tenantId);
      await ctx.repositories.auditLog.append(generateId("aud"), {
        tenantId: ctx.tenantId,
        userId: ctx.user.id,
        resource: "settings",
        action: "write",
        entityType: "tenant",
        entityId: ctx.tenantId,
        detail: { action: "updateFeatures", changes: input },
      });
      return updated;
    }),

  updateOperationalDefaults: permissionProcedure("settings", "write")
    .input(operationalDefaultsSchema)
    .mutation(async ({ ctx, input }) => {
      const updated = await ctx.repositories.tenant.updateOperationalDefaults(ctx.tenantId, input);
      if (!updated) throwNotFound("Tenant", ctx.tenantId);
      await ctx.repositories.auditLog.append(generateId("aud"), {
        tenantId: ctx.tenantId,
        userId: ctx.user.id,
        resource: "settings",
        action: "write",
        entityType: "tenant",
        entityId: ctx.tenantId,
        detail: { action: "updateOperationalDefaults", changes: input },
      });
      return updated;
    }),
});
