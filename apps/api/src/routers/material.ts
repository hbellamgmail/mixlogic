import { materialCreateSchema, materialUpdateSchema, materialCatalogQuerySchema, plantMaterialCreateSchema, plantMaterialUpdateSchema, getUomConversionFactor } from "@dcop/types";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { router, permissionProcedure, assertPlantInScope } from "../lib/trpc";
import { generateId } from "../lib/id";
import { throwNotFound, handleUniqueConstraint } from "../lib/errors";
import { paginationInput, paginate } from "../lib/pagination";

export const materialRouter = router({
  /* ---- Materials ---- */

  list: permissionProcedure("materials", "read").query(({ ctx }) =>
    ctx.repositories.material.listByTenant(ctx.tenantId)),

  listPaginated: permissionProcedure("materials", "read")
    .input(paginationInput)
    .query(async ({ ctx, input }) => {
      const rows = await ctx.repositories.material.listByTenant(ctx.tenantId, input);
      return paginate(rows, input.limit);
    }),

  listCatalog: permissionProcedure("materials", "read")
    .input(materialCatalogQuerySchema)
    .query(({ ctx, input }) => ctx.repositories.material.listCatalogPage(ctx.tenantId, input)),

  getById: permissionProcedure("materials", "read")
    .input(z.object({ materialId: z.string() }))
    .query(async ({ ctx, input }) => {
      const material = await ctx.repositories.material.getById(input.materialId, ctx.tenantId);
      if (!material) throwNotFound("Material", input.materialId);
      return material;
    }),

  create: permissionProcedure("materials", "write")
    .input(materialCreateSchema)
    .mutation(async ({ ctx, input }) => {
      const id = generateId("mat");
      // Auto-compute batch → inventory conversion factor from UOM pair
      const batchToInventoryFactor = getUomConversionFactor(input.batchUom, input.inventoryUom);
      try {
        return await ctx.repositories.material.create(id, ctx.tenantId, {
          ...input,
          batchToInventoryFactor,
        });
      } catch (err) {
        handleUniqueConstraint(err, "A material with this code or external ID already exists.");
      }
    }),

  update: permissionProcedure("materials", "write")
    .input(z.object({ materialId: z.string() }).merge(materialUpdateSchema))
    .mutation(async ({ ctx, input }) => {
      const { materialId, ...data } = input;
      // Re-compute conversion factor if either UOM changed
      if (data.batchUom !== undefined || data.inventoryUom !== undefined) {
        // Need current material to fill in whichever UOM wasn't provided
        const current = await ctx.repositories.material.getById(materialId, ctx.tenantId);
        if (!current) throwNotFound("Material", materialId);
        const batchUom = data.batchUom ?? current.batchUom;
        const inventoryUom = data.inventoryUom ?? current.inventoryUom;
        (data as Record<string, unknown>).batchToInventoryFactor = getUomConversionFactor(batchUom, inventoryUom);
      }
      try {
        const updated = await ctx.repositories.material.update(materialId, ctx.tenantId, data);
        if (!updated) throwNotFound("Material", materialId);
        return updated;
      } catch (err) {
        handleUniqueConstraint(err, "A material with this code or external ID already exists.");
      }
    }),

  delete: permissionProcedure("materials", "delete")
    .input(z.object({ materialId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const deleted = await ctx.repositories.material.softDelete(input.materialId, ctx.tenantId);
      if (!deleted) throwNotFound("Material", input.materialId);
      return { success: true };
    }),

  /* ---- Plant Materials ---- */

  plantMaterial: router({
    listByPlant: permissionProcedure("materials", "read")
      .input(z.object({ plantId: z.string() }))
      .query(({ ctx, input }) =>
        ctx.repositories.plantMaterial.listByPlant(input.plantId, ctx.tenantId)),

    listByMaterial: permissionProcedure("materials", "read")
      .input(z.object({ materialId: z.string() }))
      .query(({ ctx, input }) =>
        ctx.repositories.plantMaterial.listByMaterial(input.materialId, ctx.tenantId)),

    /** Returns { materialId: count } map of plant assignments per material. */
    plantCounts: permissionProcedure("materials", "read")
      .query(({ ctx }) =>
        ctx.repositories.plantMaterial.countByTenant(ctx.tenantId)),

    create: permissionProcedure("materials", "write")
      .input(plantMaterialCreateSchema)
      .mutation(async ({ ctx, input }) => {
        // Validate plant exists + scope
        assertPlantInScope(ctx.session, input.plantId);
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

    /** Bulk-assign a material to multiple plants at once (default cost=0). */
    bulkAssign: permissionProcedure("materials", "write")
      .input(z.object({
        materialId: z.string(),
        plantIds: z.array(z.string()).min(1),
      }))
      .mutation(async ({ ctx, input }) => {
        const material = await ctx.repositories.material.getById(input.materialId, ctx.tenantId);
        if (!material) throw new TRPCError({ code: "BAD_REQUEST", message: `Material ${input.materialId} not found.` });
        const plants = await ctx.repositories.plant.listByTenant(ctx.tenantId);
        const plantIdSet = new Set(plants.map((p) => p.id));
        for (const plantId of input.plantIds) {
          if (!plantIdSet.has(plantId)) {
            throw new TRPCError({ code: "BAD_REQUEST", message: `Plant ${plantId} not found.` });
          }
        }
        const entries = input.plantIds.map((plantId) => ({
          id: generateId("pm"),
          tenantId: ctx.tenantId,
          data: { plantId, materialId: input.materialId, costPerUnit: 0 },
        }));
        try {
          return await ctx.repositories.plantMaterial.bulkCreate(entries);
        } catch (err) {
          handleUniqueConstraint(err, "One or more plants already have this material assigned.");
        }
      }),

    update: permissionProcedure("materials", "write")
      .input(z.object({ plantMaterialId: z.string() }).merge(plantMaterialUpdateSchema))
      .mutation(async ({ ctx, input }) => {
        const { plantMaterialId, ...data } = input;
        // Re-validate FKs in update (mirrors create) — prevents repointing to a
        // plant outside scope or a non-existent plant/material.
        if (data.plantId !== undefined) {
          assertPlantInScope(ctx.session, data.plantId);
          const plant = await ctx.repositories.plant.getById(data.plantId, ctx.tenantId);
          if (!plant) throw new TRPCError({ code: "BAD_REQUEST", message: `Plant ${data.plantId} not found.` });
        }
        if (data.materialId !== undefined) {
          const material = await ctx.repositories.material.getById(data.materialId, ctx.tenantId);
          if (!material) throw new TRPCError({ code: "BAD_REQUEST", message: `Material ${data.materialId} not found.` });
        }
        const updated = await ctx.repositories.plantMaterial.update(plantMaterialId, ctx.tenantId, data);
        if (!updated) throwNotFound("PlantMaterial", plantMaterialId);
        return updated;
      }),

    delete: permissionProcedure("materials", "delete")
      .input(z.object({ plantMaterialId: z.string() }))
      .mutation(async ({ ctx, input }) => {
        const deleted = await ctx.repositories.plantMaterial.delete(input.plantMaterialId, ctx.tenantId);
        if (!deleted) throwNotFound("PlantMaterial", input.plantMaterialId);
        return { success: true };
      }),
  }),
});
