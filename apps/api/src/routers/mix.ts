import {
  mixCreateSchema,
  mixUpdateSchema,
  mixCatalogQuerySchema,
  plantMixCreateSchema,
  plantMixUpdateSchema,
  plantMixMaterialSchema,
} from "@dcop/types";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { router, permissionProcedure, assertPlantInScope } from "../lib/trpc";
import { generateId } from "../lib/id";
import { throwNotFound, handleUniqueConstraint } from "../lib/errors";
import { paginationInput, paginate } from "../lib/pagination";

const mixUpdateInputSchema = z.object({ mixId: z.string() }).and(mixUpdateSchema);

function scopedPlantIds(session: Parameters<typeof assertPlantInScope>[0]): string[] | undefined {
  return session.plantScope === "all" ? undefined : session.plantScope;
}

export const mixRouter = router({
  /* ---- Mixes (customer-facing catalog) ---- */

  list: permissionProcedure("mix_designs", "read").query(({ ctx }) =>
    ctx.repositories.mix.listByTenant(ctx.tenantId)),

  listPaginated: permissionProcedure("mix_designs", "read")
    .input(paginationInput)
    .query(async ({ ctx, input }) => {
      const rows = await ctx.repositories.mix.listByTenant(ctx.tenantId, input);
      return paginate(rows, input.limit);
    }),

  listCatalog: permissionProcedure("mix_designs", "read")
    .input(mixCatalogQuerySchema)
    .query(({ ctx, input }) => ctx.repositories.mix.listCatalogPage(ctx.tenantId, input)),

  summary: permissionProcedure("mix_designs", "read")
    .query(({ ctx }) => ctx.repositories.mix.getCatalogSummary(ctx.tenantId)),

  recipeComparison: permissionProcedure("mix_designs", "read")
    .input(z.object({ mixId: z.string() }))
    .query(async ({ ctx, input }) => {
      const comparison = await ctx.repositories.mix.getRecipeComparison(
        input.mixId,
        ctx.tenantId,
        scopedPlantIds(ctx.session),
      );
      if (!comparison) throwNotFound("Mix", input.mixId);
      return comparison;
    }),

  getById: permissionProcedure("mix_designs", "read")
    .input(z.object({ mixId: z.string() }))
    .query(async ({ ctx, input }) => {
      const mix = await ctx.repositories.mix.getById(input.mixId, ctx.tenantId);
      if (!mix) throwNotFound("Mix", input.mixId);
      return mix;
    }),

  create: permissionProcedure("mix_designs", "write")
    .input(mixCreateSchema)
    .mutation(async ({ ctx, input }) => {
      const id = generateId("mix");
      try {
        return await ctx.repositories.mix.create(id, ctx.tenantId, input);
      } catch (err) {
        handleUniqueConstraint(err, "A mix with this code or external ID already exists.");
      }
    }),

  update: permissionProcedure("mix_designs", "write")
    .input(mixUpdateInputSchema)
    .mutation(async ({ ctx, input }) => {
      const { mixId, ...data } = input;
      const current = await ctx.repositories.mix.getById(mixId, ctx.tenantId);
      if (!current) throwNotFound("Mix", mixId);
      mixCreateSchema.parse({
        externalId: data.externalId !== undefined ? data.externalId : current.externalId ?? undefined,
        code: data.code ?? current.code,
        name: data.name ?? current.name,
        businessLine: data.businessLine ?? current.businessLine,
        status: data.status ?? current.status,
        specs: data.specs ?? current.specs,
        specType: data.specType ?? current.specType,
        dotSpec: data.dotSpec !== undefined ? data.dotSpec : current.dotSpec,
        category: data.category !== undefined ? data.category : current.category,
        tags: data.tags ?? current.tags,
        specialInstructions: data.specialInstructions !== undefined ? data.specialInstructions : current.specialInstructions,
        listPricePerUnit: data.listPricePerUnit !== undefined ? data.listPricePerUnit : current.listPricePerUnit,
        unitOfMeasure: data.unitOfMeasure ?? current.unitOfMeasure,
        sortOrder: data.sortOrder ?? current.sortOrder,
      });
      try {
        const updated = await ctx.repositories.mix.update(mixId, ctx.tenantId, data);
        if (!updated) throwNotFound("Mix", mixId);
        return updated;
      } catch (err) {
        handleUniqueConstraint(err, "A mix with this code or external ID already exists.");
      }
    }),

  delete: permissionProcedure("mix_designs", "delete")
    .input(z.object({ mixId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const deleted = await ctx.repositories.mix.softDelete(input.mixId, ctx.tenantId);
      if (!deleted) throwNotFound("Mix", input.mixId);
      return { success: true };
    }),

  /* ---- Plant Mixes (plant-specific recipes) ---- */

  plantMix: router({
    listByPlant: permissionProcedure("mix_designs", "read")
      .input(z.object({ plantId: z.string() }))
      .query(async ({ ctx, input }) => {
        assertPlantInScope(ctx.session, input.plantId);
        const plant = await ctx.repositories.plant.getById(input.plantId, ctx.tenantId);
        if (!plant) throwNotFound("Plant", input.plantId);
        return ctx.repositories.plantMix.listByPlant(input.plantId, ctx.tenantId);
      }),

    listByMix: permissionProcedure("mix_designs", "read")
      .input(z.object({ mixId: z.string() }))
      .query(async ({ ctx, input }) => {
        const mix = await ctx.repositories.mix.getById(input.mixId, ctx.tenantId);
        if (!mix) throwNotFound("Mix", input.mixId);
        return ctx.repositories.plantMix.listByMix(input.mixId, ctx.tenantId, scopedPlantIds(ctx.session));
      }),

    getById: permissionProcedure("mix_designs", "read")
      .input(z.object({ plantMixId: z.string() }))
      .query(async ({ ctx, input }) => {
        const plantMix = await ctx.repositories.plantMix.getById(input.plantMixId, ctx.tenantId);
        if (!plantMix) throwNotFound("PlantMix", input.plantMixId);
        assertPlantInScope(ctx.session, plantMix.plantId);
        return plantMix;
      }),

    create: permissionProcedure("mix_designs", "write")
      .input(plantMixCreateSchema)
      .mutation(async ({ ctx, input }) => {
        assertPlantInScope(ctx.session, input.plantId);
        const plant = await ctx.repositories.plant.getById(input.plantId, ctx.tenantId);
        if (!plant) throw new TRPCError({ code: "BAD_REQUEST", message: `Plant ${input.plantId} not found.` });
        const mix = await ctx.repositories.mix.getById(input.mixId, ctx.tenantId);
        if (!mix) throw new TRPCError({ code: "BAD_REQUEST", message: `Mix ${input.mixId} not found.` });
        const id = generateId("pmx");
        try {
          return await ctx.repositories.plantMix.create(id, ctx.tenantId, input);
        } catch (err) {
          handleUniqueConstraint(err, "This mix is already assigned to this plant.");
        }
      }),

    update: permissionProcedure("mix_designs", "write")
      .input(z.object({ plantMixId: z.string() }).merge(plantMixUpdateSchema))
      .mutation(async ({ ctx, input }) => {
        const { plantMixId, ...data } = input;
        const plantMix = await ctx.repositories.plantMix.getById(plantMixId, ctx.tenantId);
        if (!plantMix) throwNotFound("PlantMix", plantMixId);
        assertPlantInScope(ctx.session, plantMix.plantId);
        const updated = await ctx.repositories.plantMix.update(plantMixId, ctx.tenantId, data);
        if (!updated) throwNotFound("PlantMix", plantMixId);
        return updated;
      }),

    delete: permissionProcedure("mix_designs", "delete")
      .input(z.object({ plantMixId: z.string() }))
      .mutation(async ({ ctx, input }) => {
        const plantMix = await ctx.repositories.plantMix.getById(input.plantMixId, ctx.tenantId);
        if (!plantMix) throwNotFound("PlantMix", input.plantMixId);
        assertPlantInScope(ctx.session, plantMix.plantId);
        const deleted = await ctx.repositories.plantMix.delete(input.plantMixId, ctx.tenantId);
        if (!deleted) throwNotFound("PlantMix", input.plantMixId);
        return { success: true };
      }),

    /* ---- Recipe materials ---- */

    materials: router({
      list: permissionProcedure("mix_designs", "read")
        .input(z.object({ plantMixId: z.string() }))
        .query(async ({ ctx, input }) => {
          const plantMix = await ctx.repositories.plantMix.getById(input.plantMixId, ctx.tenantId);
          if (!plantMix) throwNotFound("PlantMix", input.plantMixId);
          assertPlantInScope(ctx.session, plantMix.plantId);
          return ctx.repositories.plantMixMaterial.listByPlantMix(input.plantMixId, ctx.tenantId);
        }),

      replace: permissionProcedure("mix_designs", "write")
        .input(z.object({
          plantMixId: z.string(),
          items: z.array(plantMixMaterialSchema),
        }))
        .mutation(async ({ ctx, input }) => {
          const plantMix = await ctx.repositories.plantMix.getById(input.plantMixId, ctx.tenantId);
          if (!plantMix) throwNotFound("PlantMix", input.plantMixId);
          assertPlantInScope(ctx.session, plantMix.plantId);
          const itemsWithIds = input.items.map((item) => ({
            ...item,
            id: generateId("pmm"),
          }));
          try {
            return await ctx.repositories.plantMixMaterial.replaceAll(plantMix, ctx.tenantId, itemsWithIds);
          } catch (err) {
            if (err instanceof Error && err.message.startsWith("Recipe")) {
              throw new TRPCError({ code: "BAD_REQUEST", message: err.message });
            }
            throw err;
          }
        }),
    }),
  }),
});
