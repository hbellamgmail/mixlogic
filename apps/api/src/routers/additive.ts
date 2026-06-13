import { additiveCreateSchema, additiveUpdateSchema, additiveCatalogQuerySchema } from "@dcop/types";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { router, permissionProcedure } from "../lib/trpc";
import { generateId } from "../lib/id";
import { throwNotFound, handleUniqueConstraint } from "../lib/errors";
import { paginationInput, paginate } from "../lib/pagination";

export const additiveRouter = router({
  list: permissionProcedure("materials", "read").query(({ ctx }) =>
    ctx.repositories.additive.listByTenant(ctx.tenantId)),

  listPaginated: permissionProcedure("materials", "read")
    .input(paginationInput)
    .query(async ({ ctx, input }) => {
      const rows = await ctx.repositories.additive.listByTenant(ctx.tenantId, input);
      return paginate(rows, input.limit);
    }),

  listCatalog: permissionProcedure("materials", "read")
    .input(additiveCatalogQuerySchema)
    .query(({ ctx, input }) => ctx.repositories.additive.listCatalogPage(ctx.tenantId, input)),

  getById: permissionProcedure("materials", "read")
    .input(z.object({ additiveId: z.string() }))
    .query(async ({ ctx, input }) => {
      const additive = await ctx.repositories.additive.getById(input.additiveId, ctx.tenantId);
      if (!additive) throwNotFound("Additive", input.additiveId);
      return additive;
    }),

  create: permissionProcedure("materials", "write")
    .input(additiveCreateSchema)
    .mutation(async ({ ctx, input }) => {
      // Validate material reference if provided
      if (input.defaultMaterialId) {
        const material = await ctx.repositories.material.getById(input.defaultMaterialId, ctx.tenantId);
        if (!material) {
          throw new TRPCError({ code: "BAD_REQUEST", message: `Material ${input.defaultMaterialId} not found.` });
        }
      }
      // Validate compatible mix references
      if (input.compatibleMixIds?.length) {
        for (const mixId of input.compatibleMixIds) {
          const mix = await ctx.repositories.mix.getById(mixId, ctx.tenantId);
          if (!mix) {
            throw new TRPCError({ code: "BAD_REQUEST", message: `Mix ${mixId} not found.` });
          }
        }
      }
      const id = generateId("add");
      try {
        return await ctx.repositories.additive.create(id, ctx.tenantId, input);
      } catch (err) {
        handleUniqueConstraint(err, "An additive with this code or external ID already exists.");
      }
    }),

  update: permissionProcedure("materials", "write")
    .input(z.object({ additiveId: z.string() }).merge(additiveUpdateSchema))
    .mutation(async ({ ctx, input }) => {
      const { additiveId, ...data } = input;
      if (data.defaultMaterialId) {
        const material = await ctx.repositories.material.getById(data.defaultMaterialId, ctx.tenantId);
        if (!material) {
          throw new TRPCError({ code: "BAD_REQUEST", message: `Material ${data.defaultMaterialId} not found.` });
        }
      }
      // Validate compatible mix references
      if (data.compatibleMixIds?.length) {
        for (const mixId of data.compatibleMixIds) {
          const mix = await ctx.repositories.mix.getById(mixId, ctx.tenantId);
          if (!mix) {
            throw new TRPCError({ code: "BAD_REQUEST", message: `Mix ${mixId} not found.` });
          }
        }
      }
      try {
        const updated = await ctx.repositories.additive.update(additiveId, ctx.tenantId, data);
        if (!updated) throwNotFound("Additive", additiveId);
        return updated;
      } catch (err) {
        handleUniqueConstraint(err, "An additive with this code or external ID already exists.");
      }
    }),

  delete: permissionProcedure("materials", "delete")
    .input(z.object({ additiveId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const deleted = await ctx.repositories.additive.softDelete(input.additiveId, ctx.tenantId);
      if (!deleted) throwNotFound("Additive", input.additiveId);
      return { success: true };
    }),
});
