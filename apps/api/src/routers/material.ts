import { materialCreateSchema, materialUpdateSchema, plantMaterialCreateSchema, plantMaterialUpdateSchema } from "@dcop/types";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { router, authedProcedure, dispatcherProcedure } from "../lib/trpc";
import { generateId } from "../lib/id";
import { throwNotFound, handleUniqueConstraint } from "../lib/errors";
import { paginationInput, paginate } from "../lib/pagination";

export const materialRouter = router({
  /* ---- Materials ---- */

  list: authedProcedure.query(({ ctx }) =>
    ctx.repositories.material.listByTenant(ctx.tenantId)),

  listPaginated: authedProcedure
    .input(paginationInput)
    .query(async ({ ctx, input }) => {
      const rows = await ctx.repositories.material.listByTenant(ctx.tenantId, input);
      return paginate(rows, input.limit);
    }),

  getById: authedProcedure
    .input(z.object({ materialId: z.string() }))
    .query(async ({ ctx, input }) => {
      const material = await ctx.repositories.material.getById(input.materialId, ctx.tenantId);
      if (!material) throwNotFound("Material", input.materialId);
      return material;
    }),

  create: dispatcherProcedure
    .input(materialCreateSchema)
    .mutation(async ({ ctx, input }) => {
      const id = generateId("mat");
      try {
        return await ctx.repositories.material.create(id, ctx.tenantId, input);
      } catch (err) {
        handleUniqueConstraint(err, "A material with this code or external ID already exists.");
      }
    }),

  update: dispatcherProcedure
    .input(z.object({ materialId: z.string() }).merge(materialUpdateSchema))
    .mutation(async ({ ctx, input }) => {
      const { materialId, ...data } = input;
      try {
        const updated = await ctx.repositories.material.update(materialId, ctx.tenantId, data);
        if (!updated) throwNotFound("Material", materialId);
        return updated;
      } catch (err) {
        handleUniqueConstraint(err, "A material with this code or external ID already exists.");
      }
    }),

  delete: dispatcherProcedure
    .input(z.object({ materialId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const deleted = await ctx.repositories.material.softDelete(input.materialId, ctx.tenantId);
      if (!deleted) throwNotFound("Material", input.materialId);
      return { success: true };
    }),

  /* ---- Plant Materials ---- */

  plantMaterial: router({
    listByPlant: authedProcedure
      .input(z.object({ plantId: z.string() }))
      .query(({ ctx, input }) =>
        ctx.repositories.plantMaterial.listByPlant(input.plantId, ctx.tenantId)),

    create: dispatcherProcedure
      .input(plantMaterialCreateSchema)
      .mutation(async ({ ctx, input }) => {
        // Validate plant exists
        const plant = await ctx.repositories.plant.getById(input.plantId, ctx.tenantId);
        if (!plant) throw new TRPCError({ code: "BAD_REQUEST", message: `Plant ${input.plantId} not found.` });
        // Validate material exists
        const material = await ctx.repositories.material.getById(input.materialId, ctx.tenantId);
        if (!material) throw new TRPCError({ code: "BAD_REQUEST", message: `Material ${input.materialId} not found.` });
        const id = generateId("pm");
        try {
          return await ctx.repositories.plantMaterial.create(id, ctx.tenantId, input);
        } catch (err) {
          handleUniqueConstraint(err, "This material is already assigned to this plant.");
        }
      }),

    update: dispatcherProcedure
      .input(z.object({ plantMaterialId: z.string() }).merge(plantMaterialUpdateSchema))
      .mutation(async ({ ctx, input }) => {
        const { plantMaterialId, ...data } = input;
        const updated = await ctx.repositories.plantMaterial.update(plantMaterialId, ctx.tenantId, data);
        if (!updated) throwNotFound("PlantMaterial", plantMaterialId);
        return updated;
      }),

    delete: dispatcherProcedure
      .input(z.object({ plantMaterialId: z.string() }))
      .mutation(async ({ ctx, input }) => {
        const deleted = await ctx.repositories.plantMaterial.delete(input.plantMaterialId, ctx.tenantId);
        if (!deleted) throwNotFound("PlantMaterial", input.plantMaterialId);
        return { success: true };
      }),
  }),
});
