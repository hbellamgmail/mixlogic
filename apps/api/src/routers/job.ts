import { jobCreateSchema, jobUpdateSchema, jobCatalogQuerySchema } from "@dcop/types";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { router, permissionProcedure } from "../lib/trpc";
import { generateId, generateJobCode } from "../lib/id";
import { throwNotFound, handleUniqueConstraint } from "../lib/errors";
import { paginationInput, paginate } from "../lib/pagination";

export const jobRouter = router({
  list: permissionProcedure("customers", "read").query(({ ctx }) =>
    ctx.repositories.job.listByTenant(ctx.tenantId)),

  listPaginated: permissionProcedure("customers", "read")
    .input(paginationInput)
    .query(async ({ ctx, input }) => {
      const rows = await ctx.repositories.job.listByTenant(ctx.tenantId, input);
      return paginate(rows, input.limit);
    }),

  listCatalog: permissionProcedure("customers", "read")
    .input(jobCatalogQuerySchema)
    .query(({ ctx, input }) => ctx.repositories.job.listCatalogPage(ctx.tenantId, input)),

  listByCustomer: permissionProcedure("customers", "read")
    .input(z.object({ customerId: z.string() }))
    .query(({ ctx, input }) =>
      ctx.repositories.job.listByCustomer(input.customerId, ctx.tenantId)),

  getById: permissionProcedure("customers", "read")
    .input(z.object({ jobId: z.string() }))
    .query(async ({ ctx, input }) => {
      const job = await ctx.repositories.job.getById(input.jobId, ctx.tenantId);
      if (!job) throwNotFound("Job", input.jobId);
      return job;
    }),

  create: permissionProcedure("customers", "write")
    .input(jobCreateSchema)
    .mutation(async ({ ctx, input }) => {
      // Validate customerId FK
      const customer = await ctx.repositories.customer.getById(input.customerId, ctx.tenantId);
      if (!customer) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Customer ${input.customerId} not found.` });
      }
      // Validate defaultMixId FK
      if (input.defaultMixId) {
        const mix = await ctx.repositories.mix.getById(input.defaultMixId, ctx.tenantId);
        if (!mix) {
          throw new TRPCError({ code: "BAD_REQUEST", message: `Mix ${input.defaultMixId} not found.` });
        }
      }
      // Validate defaultPlantId FK
      if (input.defaultPlantId) {
        const plant = await ctx.repositories.plant.getById(input.defaultPlantId, ctx.tenantId);
        if (!plant) {
          throw new TRPCError({ code: "BAD_REQUEST", message: `Plant ${input.defaultPlantId} not found.` });
        }
      }
      const id = generateId("job");

      // Auto-generate sequential code if not provided
      let code = input.code?.trim();
      if (!code) {
        const jobCount = await ctx.repositories.job.countByTenant(ctx.tenantId);
        code = generateJobCode(jobCount + 1);
      }

      try {
        return await ctx.repositories.job.create(id, ctx.tenantId, code, input);
      } catch (err) {
        // Retry once with incremented number on unique violation (race condition)
        if (!input.code) {
          try {
            const jobCount = await ctx.repositories.job.countByTenant(ctx.tenantId);
            code = generateJobCode(jobCount + 1);
            return await ctx.repositories.job.create(id, ctx.tenantId, code, input);
          } catch { /* fall through to original error */ }
        }
        handleUniqueConstraint(err, "A job with this code or external ID already exists.");
      }
    }),

  update: permissionProcedure("customers", "write")
    .input(z.object({ jobId: z.string() }).merge(jobUpdateSchema))
    .mutation(async ({ ctx, input }) => {
      const { jobId, ...data } = input;
      if (data.customerId) {
        const customer = await ctx.repositories.customer.getById(data.customerId, ctx.tenantId);
        if (!customer) {
          throw new TRPCError({ code: "BAD_REQUEST", message: `Customer ${data.customerId} not found.` });
        }
      }
      if (data.defaultMixId) {
        const mix = await ctx.repositories.mix.getById(data.defaultMixId, ctx.tenantId);
        if (!mix) {
          throw new TRPCError({ code: "BAD_REQUEST", message: `Mix ${data.defaultMixId} not found.` });
        }
      }
      if (data.defaultPlantId) {
        const plant = await ctx.repositories.plant.getById(data.defaultPlantId, ctx.tenantId);
        if (!plant) {
          throw new TRPCError({ code: "BAD_REQUEST", message: `Plant ${data.defaultPlantId} not found.` });
        }
      }
      try {
        const updated = await ctx.repositories.job.update(jobId, ctx.tenantId, data);
        if (!updated) throwNotFound("Job", jobId);
        return updated;
      } catch (err) {
        handleUniqueConstraint(err, "A job with this code or external ID already exists.");
      }
    }),

  delete: permissionProcedure("customers", "write")
    .input(z.object({ jobId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const deleted = await ctx.repositories.job.softDelete(input.jobId, ctx.tenantId);
      if (!deleted) throwNotFound("Job", input.jobId);
      return { success: true };
    }),
});
