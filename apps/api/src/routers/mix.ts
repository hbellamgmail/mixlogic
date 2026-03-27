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

import { router, authedProcedure, dispatcherProcedure } from "../lib/trpc";
import { generateId } from "../lib/id";
import { throwNotFound, handleUniqueConstraint } from "../lib/errors";
import { paginationInput, paginate } from "../lib/pagination";

export const mixRouter = router({
  /* ---- Mixes (customer-facing catalog) ---- */

  list: authedProcedure.query(({ ctx }) =>
    ctx.repositories.mix.listByTenant(ctx.tenantId)),

  listPaginated: authedProcedure
    .input(paginationInput)
    .query(async ({ ctx, input }) => {
      const rows = await ctx.repositories.mix.listByTenant(ctx.tenantId, input);
      return paginate(rows, input.limit);
    }),

  listCatalog: authedProcedure
    .input(mixCatalogQuerySchema)
    .query(({ ctx, input }) => ctx.repositories.mix.listCatalogPage(ctx.tenantId, input)),

  getById: authedProcedure
    .input(z.object({ mixId: z.string() }))
    .query(async ({ ctx, input }) => {
      const mix = await ctx.repositories.mix.getById(input.mixId, ctx.tenantId);
      if (!mix) throwNotFound("Mix", input.mixId);
      return mix;
    }),

  create: dispatcherProcedure
    .input(mixCreateSchema)
    .mutation(async ({ ctx, input }) => {
      const id = generateId("mix");
      try {
        return await ctx.repositories.mix.create(id, ctx.tenantId, input);
      } catch (err) {
        handleUniqueConstraint(err, "A mix with this code or external ID already exists.");
      }
    }),

  update: dispatcherProcedure
    .input(z.object({ mixId: z.string() }).merge(mixUpdateSchema))
    .mutation(async ({ ctx, input }) => {
      const { mixId, ...data } = input;
      try {
        const updated = await ctx.repositories.mix.update(mixId, ctx.tenantId, data);
        if (!updated) throwNotFound("Mix", mixId);
        return updated;
      } catch (err) {
        handleUniqueConstraint(err, "A mix with this code or external ID already exists.");
      }
    }),

  delete: dispatcherProcedure
    .input(z.object({ mixId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const deleted = await ctx.repositories.mix.softDelete(input.mixId, ctx.tenantId);
      if (!deleted) throwNotFound("Mix", input.mixId);
      return { success: true };
    }),

  /* ---- Plant Mixes (plant-specific recipes) ---- */

  plantMix: router({
    listByPlant: authedProcedure
      .input(z.object({ plantId: z.string() }))
      .query(({ ctx, input }) =>
        ctx.repositories.plantMix.listByPlant(input.plantId, ctx.tenantId)),

    listByMix: authedProcedure
      .input(z.object({ mixId: z.string() }))
      .query(({ ctx, input }) =>
        ctx.repositories.plantMix.listByMix(input.mixId, ctx.tenantId)),

    getById: authedProcedure
      .input(z.object({ plantMixId: z.string() }))
      .query(async ({ ctx, input }) => {
        const plantMix = await ctx.repositories.plantMix.getById(input.plantMixId, ctx.tenantId);
        if (!plantMix) throwNotFound("PlantMix", input.plantMixId);
        return plantMix;
      }),

    create: dispatcherProcedure
      .input(plantMixCreateSchema)
      .mutation(async ({ ctx, input }) => {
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

    update: dispatcherProcedure
      .input(z.object({ plantMixId: z.string() }).merge(plantMixUpdateSchema))
      .mutation(async ({ ctx, input }) => {
        const { plantMixId, ...data } = input;
        const updated = await ctx.repositories.plantMix.update(plantMixId, ctx.tenantId, data);
        if (!updated) throwNotFound("PlantMix", plantMixId);
        return updated;
      }),

    delete: dispatcherProcedure
      .input(z.object({ plantMixId: z.string() }))
      .mutation(async ({ ctx, input }) => {
        const deleted = await ctx.repositories.plantMix.delete(input.plantMixId, ctx.tenantId);
        if (!deleted) throwNotFound("PlantMix", input.plantMixId);
        return { success: true };
      }),

    /* ---- Recipe materials ---- */

    materials: router({
      list: authedProcedure
        .input(z.object({ plantMixId: z.string() }))
        .query(({ ctx, input }) =>
          ctx.repositories.plantMixMaterial.listByPlantMix(input.plantMixId)),

      replace: dispatcherProcedure
        .input(z.object({
          plantMixId: z.string(),
          items: z.array(plantMixMaterialSchema),
        }))
        .mutation(async ({ ctx, input }) => {
          const plantMix = await ctx.repositories.plantMix.getById(input.plantMixId, ctx.tenantId);
          if (!plantMix) throwNotFound("PlantMix", input.plantMixId);
          const itemsWithIds = input.items.map((item) => ({
            ...item,
            id: generateId("pmm"),
          }));
          return ctx.repositories.plantMixMaterial.replaceAll(input.plantMixId, itemsWithIds);
        }),
    }),
  }),
});
