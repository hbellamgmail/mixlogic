import { workerCreateSchema, workerUpdateSchema, workerCatalogQuerySchema } from "@dcop/types";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { router, permissionProcedure, assertPlantInScope } from "../lib/trpc";
import { generateId } from "../lib/id";
import { throwNotFound, handleUniqueConstraint } from "../lib/errors";
import { paginationInput, paginate } from "../lib/pagination";

export const workerRouter = router({
  list: permissionProcedure("drivers", "read").query(({ ctx }) =>
    ctx.repositories.worker.listByTenant(ctx.tenantId)),

  listPaginated: permissionProcedure("drivers", "read")
    .input(paginationInput)
    .query(async ({ ctx, input }) => {
      const rows = await ctx.repositories.worker.listByTenant(ctx.tenantId, input);
      return paginate(rows, input.limit);
    }),

  listCatalog: permissionProcedure("drivers", "read")
    .input(workerCatalogQuerySchema)
    .query(({ ctx, input }) => ctx.repositories.worker.listCatalogPage(ctx.tenantId, input)),

  getById: permissionProcedure("drivers", "read")
    .input(z.object({ workerId: z.string() }))
    .query(async ({ ctx, input }) => {
      const worker = await ctx.repositories.worker.getById(input.workerId, ctx.tenantId);
      if (!worker) throwNotFound("Worker", input.workerId);
      return worker;
    }),

  create: permissionProcedure("drivers", "write")
    .input(workerCreateSchema)
    .mutation(async ({ ctx, input }) => {
      assertPlantInScope(ctx.session, input.homePlantId);
      const plant = await ctx.repositories.plant.getById(input.homePlantId, ctx.tenantId);
      if (!plant) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Plant ${input.homePlantId} not found.` });
      }
      const id = generateId("wkr");
      try {
        return await ctx.repositories.worker.create(id, ctx.tenantId, input);
      } catch (err) {
        handleUniqueConstraint(err, "A worker with this external ID already exists.");
      }
    }),

  update: permissionProcedure("drivers", "write")
    .input(z.object({ workerId: z.string() }).merge(workerUpdateSchema))
    .mutation(async ({ ctx, input }) => {
      const { workerId, ...data } = input;
      if (data.homePlantId) {
        assertPlantInScope(ctx.session, data.homePlantId);
        const plant = await ctx.repositories.plant.getById(data.homePlantId, ctx.tenantId);
        if (!plant) {
          throw new TRPCError({ code: "BAD_REQUEST", message: `Plant ${data.homePlantId} not found.` });
        }
      }
      try {
        const updated = await ctx.repositories.worker.update(workerId, ctx.tenantId, data);
        if (!updated) throwNotFound("Worker", workerId);
        return updated;
      } catch (err) {
        handleUniqueConstraint(err, "A worker with this external ID already exists.");
      }
    }),

  delete: permissionProcedure("drivers", "delete")
    .input(z.object({ workerId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const deleted = await ctx.repositories.worker.softDelete(input.workerId, ctx.tenantId);
      if (!deleted) throwNotFound("Worker", input.workerId);
      return { success: true };
    }),
});
