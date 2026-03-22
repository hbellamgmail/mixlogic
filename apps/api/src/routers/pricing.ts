import {
  priceCreateSchema,
  priceUpdateSchema,
  priceResolveInputSchema,
  priceBulkCreateSchema,
  priceProductTypeSchema,
  priceScopeSchema,
} from "@dcop/types";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { router, authedProcedure, dispatcherProcedure } from "../lib/trpc";
import { generateId } from "../lib/id";
import { throwNotFound, handleUniqueConstraint } from "../lib/errors";
import { paginationInput, paginate } from "../lib/pagination";
import type { Context } from "../context";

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
    case "job":
      exists = !!(await ctx.repositories.job.getById(scopeId, ctx.tenantId));
      break;
  }
  if (!exists) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: `${scope} ${scopeId} not found.`,
    });
  }
}

/* ------------------------------------------------------------------ */
/*  Router                                                             */
/* ------------------------------------------------------------------ */

export const pricingRouter = router({
  list: authedProcedure
    .input(paginationInput)
    .query(async ({ ctx, input }) => {
      const rows = await ctx.repositories.price.listByTenant(ctx.tenantId, input);
      return paginate(rows, input.limit);
    }),

  getById: authedProcedure
    .input(z.object({ priceId: z.string() }))
    .query(async ({ ctx, input }) => {
      const price = await ctx.repositories.price.getById(input.priceId, ctx.tenantId);
      if (!price) throwNotFound("Price", input.priceId);
      return price;
    }),

  listByProduct: authedProcedure
    .input(
      z.object({
        productType: priceProductTypeSchema,
        productId: z.string(),
      }),
    )
    .query(({ ctx, input }) =>
      ctx.repositories.price.listByProduct(ctx.tenantId, input.productType, input.productId),
    ),

  listByScope: authedProcedure
    .input(
      z.object({
        scope: priceScopeSchema,
        scopeId: z.string().nullable(),
      }),
    )
    .query(({ ctx, input }) => ctx.repositories.price.listByScope(ctx.tenantId, input.scope, input.scopeId)),

  listByCustomer: authedProcedure
    .input(z.object({ customerId: z.string() }))
    .query(({ ctx, input }) => ctx.repositories.price.listByCustomer(ctx.tenantId, input.customerId)),

  listByJob: authedProcedure
    .input(z.object({ jobId: z.string() }))
    .query(({ ctx, input }) => ctx.repositories.price.listByJob(ctx.tenantId, input.jobId)),

  resolve: authedProcedure
    .input(priceResolveInputSchema)
    .query(({ ctx, input }) =>
      ctx.repositories.price.resolvePrice(
        ctx.tenantId,
        input.productType,
        input.productId,
        input.scopeChain,
        input.orderDate,
        input.quantity,
      ),
    ),

  create: dispatcherProcedure
    .input(priceCreateSchema)
    .mutation(async ({ ctx, input }) => {
      await validateProductExists(ctx, input.productType, input.productId);
      if (input.scopeId) {
        await validateScopeExists(ctx, input.scope, input.scopeId);
      }
      const id = generateId("prc");
      try {
        return await ctx.repositories.price.create(id, ctx.tenantId, input, ctx.user?.id);
      } catch (err) {
        handleUniqueConstraint(err, "A price with this product/scope/date combination already exists.");
      }
    }),

  bulkCreate: dispatcherProcedure
    .input(priceBulkCreateSchema)
    .mutation(async ({ ctx, input }) => {
      for (const p of input.prices) {
        await validateProductExists(ctx, p.productType, p.productId);
        if (p.scopeId) {
          await validateScopeExists(ctx, p.scope, p.scopeId);
        }
      }
      const items = input.prices.map((data) => ({ id: generateId("prc"), data }));
      try {
        return await ctx.repositories.price.bulkCreate(ctx.tenantId, items, ctx.user?.id);
      } catch (err) {
        handleUniqueConstraint(err, "Duplicate price in bulk create.");
      }
    }),

  update: dispatcherProcedure
    .input(z.object({ priceId: z.string() }).merge(priceUpdateSchema))
    .mutation(async ({ ctx, input }) => {
      const { priceId, ...data } = input;
      try {
        const updated = await ctx.repositories.price.update(priceId, ctx.tenantId, data);
        if (!updated) throwNotFound("Price", priceId);
        return updated;
      } catch (err) {
        handleUniqueConstraint(err, "A price with this combination already exists.");
      }
    }),

  delete: dispatcherProcedure
    .input(z.object({ priceId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const deleted = await ctx.repositories.price.softDelete(input.priceId, ctx.tenantId);
      if (!deleted) throwNotFound("Price", input.priceId);
      return { success: true };
    }),
});
