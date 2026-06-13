import {
  type PriceActivationPreviewInput,
  priceActivationPreviewInputSchema,
  priceCatalogQuerySchema,
  priceCreateSchema,
  priceUpdateSchema,
  priceResolveInputSchema,
  priceBulkCreateSchema,
  priceProductTypeSchema,
  priceScopeSchema,
} from "@dcop/types";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { router, permissionProcedure } from "../lib/trpc";
import { generateId } from "../lib/id";
import { throwNotFound, handleUniqueConstraint } from "../lib/errors";
import { paginationInput, paginate } from "../lib/pagination";
import type { Context } from "../context";

const OVERLAP_ERROR = "Active prices cannot overlap for the same product, scope, and date range.";

/* ------------------------------------------------------------------ */
/*  FK validation helpers                                              */
/* ------------------------------------------------------------------ */

async function validateProductExists(ctx: Context, productType: string, productId: string) {
  let exists = false;
  switch (productType) {
    case "mix":
      exists = !!(await ctx.repositories.mix.getById(productId, ctx.tenantId));
      break;
    case "additive":
      exists = !!(await ctx.repositories.additive.getById(productId, ctx.tenantId));
      break;
    case "extra":
      exists = !!(await ctx.repositories.extra.getById(productId, ctx.tenantId));
      break;
  }
  if (!exists) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: `${productType} ${productId} not found.`,
    });
  }
}

async function validateScopeExists(ctx: Context, scope: string, scopeId: string) {
  let exists = false;
  switch (scope) {
    case "base":
      return; // base scope has no entity to validate
    case "area":
      exists = !!(await ctx.repositories.area.getById(scopeId, ctx.tenantId));
      break;
    case "plant":
      exists = !!(await ctx.repositories.plant.getById(scopeId, ctx.tenantId));
      break;
    case "customer":
      exists = !!(await ctx.repositories.customer.getById(scopeId, ctx.tenantId));
      break;
    case "project":
      exists = !!(await ctx.repositories.project.getById(scopeId, ctx.tenantId));
      break;
  }
  if (!exists) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: `${scope} ${scopeId} not found.`,
    });
  }
}

async function previewActivation(
  ctx: Context,
  data: PriceActivationPreviewInput,
) {
  if (data.status !== "active") {
    return {
      outcome: "none" as const,
      message: "Draft pricing rules do not affect active pricing.",
    };
  }

  return ctx.repositories.price.previewActivation(
    ctx.tenantId,
    {
      ...data,
      scopeId: data.scopeId ?? null,
    } as const,
  );
}

function throwActivationConflict(message?: string): never {
  throw new TRPCError({
    code: "CONFLICT",
    message: message ?? OVERLAP_ERROR,
  });
}

async function validatePreviewReferences(
  ctx: Context,
  data: {
    productType: "mix" | "additive" | "extra";
    productId: string;
    scope: "base" | "area" | "plant" | "customer" | "project";
    scopeId?: string | null;
  },
) {
  await validateProductExists(ctx, data.productType, data.productId);
  if (data.scopeId) {
    await validateScopeExists(ctx, data.scope, data.scopeId);
  }
}

function toCreateShape(input: {
  productType: "mix" | "additive" | "extra";
  productId: string;
  scope: "base" | "area" | "plant" | "customer" | "project";
  scopeId: string | null;
  pricePerUnit: number | null;
  calcRate: number | null;
  calcMethod: string | null;
  calcThreshold: number | null;
  waived: boolean;
  effectiveFrom: Date;
  effectiveTo: Date | null;
  status: "draft" | "active";
  notes: string | null;
}) {
  return priceCreateSchema.parse({
    productType: input.productType,
    productId: input.productId,
    scope: input.scope,
    scopeId: input.scopeId,
    pricePerUnit: input.pricePerUnit,
    calcRate: input.calcRate,
    calcMethod: input.calcMethod,
    calcThreshold: input.calcThreshold,
    waived: input.waived,
    effectiveFrom: input.effectiveFrom,
    effectiveTo: input.effectiveTo,
    status: input.status,
    notes: input.notes,
  });
}

/* ------------------------------------------------------------------ */
/*  Router                                                             */
/* ------------------------------------------------------------------ */

export const pricingRouter = router({
  list: permissionProcedure("pricing", "read").query(({ ctx }) =>
    ctx.repositories.price.listByTenant(ctx.tenantId)),

  listCatalog: permissionProcedure("pricing", "read")
    .input(priceCatalogQuerySchema)
    .query(({ ctx, input }) => ctx.repositories.price.listCatalogPage(ctx.tenantId, input)),

  summary: permissionProcedure("pricing", "read").query(({ ctx }) =>
    ctx.repositories.price.getCatalogSummary(ctx.tenantId)),

  listPaginated: permissionProcedure("pricing", "read")
    .input(paginationInput)
    .query(async ({ ctx, input }) => {
      const rows = await ctx.repositories.price.listByTenant(ctx.tenantId, input);
      return paginate(rows, input.limit);
    }),

  getById: permissionProcedure("pricing", "read")
    .input(z.object({ priceId: z.string() }))
    .query(async ({ ctx, input }) => {
      const price = await ctx.repositories.price.getById(input.priceId, ctx.tenantId);
      if (!price) throwNotFound("Price", input.priceId);
      return price;
    }),

  listByProduct: permissionProcedure("pricing", "read")
    .input(
      z.object({
        productType: priceProductTypeSchema,
        productId: z.string(),
      }),
    )
    .query(({ ctx, input }) =>
      ctx.repositories.price.listByProduct(ctx.tenantId, input.productType, input.productId),
    ),

  listByScope: permissionProcedure("pricing", "read")
    .input(
      z.object({
        scope: priceScopeSchema,
        scopeId: z.string().nullable(),
      }),
    )
    .query(({ ctx, input }) => ctx.repositories.price.listByScope(ctx.tenantId, input.scope, input.scopeId)),

  listByCustomer: permissionProcedure("pricing", "read")
    .input(z.object({ customerId: z.string() }))
    .query(({ ctx, input }) => ctx.repositories.price.listByCustomer(ctx.tenantId, input.customerId)),

  listByProject: permissionProcedure("pricing", "read")
    .input(z.object({ projectId: z.string() }))
    .query(({ ctx, input }) => ctx.repositories.price.listByProject(ctx.tenantId, input.projectId)),

  previewActivation: permissionProcedure("pricing", "write")
    .input(priceActivationPreviewInputSchema)
    .query(async ({ ctx, input }) => {
      await validatePreviewReferences(ctx, input);
      return previewActivation(ctx, input);
    }),

  resolve: permissionProcedure("pricing", "read")
    .input(priceResolveInputSchema)
    .query(({ ctx, input }) =>
      ctx.repositories.price.resolvePrice(
        ctx.tenantId,
        input.productType,
        input.productId,
        input.scopeChain,
        input.orderDate,
      ),
    ),

  create: permissionProcedure("pricing", "write")
    .input(priceCreateSchema)
    .mutation(async ({ ctx, input }) => {
      const { replaceExistingActive, ...data } = input;
      await validatePreviewReferences(ctx, data);
      const activationPreview = await previewActivation(ctx, data);
      const id = generateId("prc");
      try {
        if (activationPreview.outcome === "replaceable") {
          if (!replaceExistingActive) {
            throwActivationConflict(activationPreview.message);
          }
          return await ctx.repositories.price.createReplacingActive(id, ctx.tenantId, data, activationPreview, ctx.user?.id);
        }
        if (activationPreview.outcome === "blocked") {
          throwActivationConflict(activationPreview.message);
        }
        return await ctx.repositories.price.create(id, ctx.tenantId, data, ctx.user?.id);
      } catch (err) {
        if (err instanceof TRPCError) {
          throw err;
        }
        handleUniqueConstraint(err, "A price with this product/scope/date combination already exists.");
      }
    }),

  bulkCreate: permissionProcedure("pricing", "write")
    .input(priceBulkCreateSchema)
    .mutation(async ({ ctx, input }) => {
      for (const p of input.prices) {
        await validatePreviewReferences(ctx, p);
        const activationPreview = await previewActivation(ctx, p);
        if (activationPreview.outcome !== "none") {
          throwActivationConflict(activationPreview.message);
        }
      }
      const items = input.prices.map((data) => ({ id: generateId("prc"), data }));
      try {
        return await ctx.repositories.price.bulkCreate(ctx.tenantId, items, ctx.user?.id);
      } catch (err) {
        if (err instanceof TRPCError) {
          throw err;
        }
        handleUniqueConstraint(err, "Duplicate price in bulk create.");
      }
    }),

  update: permissionProcedure("pricing", "write")
    .input(z.object({ priceId: z.string() }).merge(priceUpdateSchema))
    .mutation(async ({ ctx, input }) => {
      const { priceId, replaceExistingActive, ...data } = input;
      const current = await ctx.repositories.price.getById(priceId, ctx.tenantId);
      if (!current) throwNotFound("Price", priceId);

      const next = toCreateShape({
        productType: current.productType,
        productId: current.productId,
        scope: current.scope,
        scopeId: current.scopeId,
        pricePerUnit: data.pricePerUnit !== undefined ? data.pricePerUnit : current.pricePerUnit,
        calcRate: data.calcRate !== undefined ? data.calcRate : current.calcRate,
        calcMethod: data.calcMethod !== undefined ? data.calcMethod : current.calcMethod,
        calcThreshold: data.calcThreshold !== undefined ? data.calcThreshold : current.calcThreshold,
        waived: data.waived !== undefined ? data.waived : current.waived,
        effectiveFrom: data.effectiveFrom !== undefined ? data.effectiveFrom : current.effectiveFrom,
        effectiveTo: data.effectiveTo !== undefined ? data.effectiveTo : current.effectiveTo,
        status: data.status !== undefined ? data.status : current.status,
        notes: data.notes !== undefined ? data.notes : current.notes,
      });

      const activationPreview = await previewActivation(ctx, { ...next, priceId });

      try {
        const updated = activationPreview.outcome === "replaceable"
          ? replaceExistingActive
            ? await ctx.repositories.price.updateReplacingActive(priceId, ctx.tenantId, data, activationPreview)
            : throwActivationConflict(activationPreview.message)
          : activationPreview.outcome === "blocked"
            ? throwActivationConflict(activationPreview.message)
            : await ctx.repositories.price.update(priceId, ctx.tenantId, data);
        if (!updated) throwNotFound("Price", priceId);
        return updated;
      } catch (err) {
        if (err instanceof TRPCError) {
          throw err;
        }
        handleUniqueConstraint(err, "A price with this combination already exists.");
      }
    }),

  delete: permissionProcedure("pricing", "delete")
    .input(z.object({ priceId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const deleted = await ctx.repositories.price.softDelete(input.priceId, ctx.tenantId);
      if (!deleted) throwNotFound("Price", input.priceId);
      return { success: true };
    }),
});
