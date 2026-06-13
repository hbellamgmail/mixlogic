import { customerCreateSchema, customerUpdateSchema, customerCatalogQuerySchema } from "@dcop/types";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { router, permissionProcedure } from "../lib/trpc";
import { generateId, generateCustomerCode } from "../lib/id";
import { throwNotFound, handleUniqueConstraint } from "../lib/errors";
import { paginationInput, paginate } from "../lib/pagination";

export const customerRouter = router({
  list: permissionProcedure("customers", "read").query(({ ctx }) =>
    ctx.repositories.customer.listByTenant(ctx.tenantId)),

  listPaginated: permissionProcedure("customers", "read")
    .input(paginationInput)
    .query(async ({ ctx, input }) => {
      const rows = await ctx.repositories.customer.listByTenant(ctx.tenantId, input);
      return paginate(rows, input.limit);
    }),

  listCatalog: permissionProcedure("customers", "read")
    .input(customerCatalogQuerySchema)
    .query(({ ctx, input }) => ctx.repositories.customer.listCatalogPage(ctx.tenantId, input)),

  listByStatus: permissionProcedure("customers", "read")
    .input(z.object({ status: z.string() }))
    .query(({ ctx, input }) =>
      ctx.repositories.customer.listByStatus(ctx.tenantId, input.status)),

  getById: permissionProcedure("customers", "read")
    .input(z.object({ customerId: z.string() }))
    .query(async ({ ctx, input }) => {
      const customer = await ctx.repositories.customer.getById(input.customerId, ctx.tenantId);
      if (!customer) throwNotFound("Customer", input.customerId);
      return customer;
    }),

  create: permissionProcedure("customers", "write")
    .input(customerCreateSchema)
    .mutation(async ({ ctx, input }) => {
      // Validate parentCustomerId FK
      if (input.parentCustomerId) {
        const parent = await ctx.repositories.customer.getById(input.parentCustomerId, ctx.tenantId);
        if (!parent) {
          throw new TRPCError({ code: "BAD_REQUEST", message: `Parent customer ${input.parentCustomerId} not found.` });
        }
      }
      // Validate defaultPlantId FK
      if (input.defaultPlantId) {
        const plant = await ctx.repositories.plant.getById(input.defaultPlantId, ctx.tenantId);
        if (!plant) {
          throw new TRPCError({ code: "BAD_REQUEST", message: `Plant ${input.defaultPlantId} not found.` });
        }
      }
      const id = generateId("cust");

      // Auto-generate code from name if not provided
      let code = input.code?.trim();
      if (!code) {
        code = generateCustomerCode(input.name);
        const existing = await ctx.repositories.customer.listByCodePrefix(ctx.tenantId, code);
        if (existing.length > 0) {
          code = `${code}-${existing.length + 1}`;
        }
      }

      try {
        return await ctx.repositories.customer.create(id, ctx.tenantId, code, input);
      } catch (err) {
        handleUniqueConstraint(err, "A customer with this code or external ID already exists.");
      }
    }),

  update: permissionProcedure("customers", "write")
    .input(z.object({ customerId: z.string() }).merge(customerUpdateSchema))
    .mutation(async ({ ctx, input }) => {
      const { customerId, ...data } = input;
      if (data.parentCustomerId) {
        const parent = await ctx.repositories.customer.getById(data.parentCustomerId, ctx.tenantId);
        if (!parent) {
          throw new TRPCError({ code: "BAD_REQUEST", message: `Parent customer ${data.parentCustomerId} not found.` });
        }
      }
      if (data.defaultPlantId) {
        const plant = await ctx.repositories.plant.getById(data.defaultPlantId, ctx.tenantId);
        if (!plant) {
          throw new TRPCError({ code: "BAD_REQUEST", message: `Plant ${data.defaultPlantId} not found.` });
        }
      }
      try {
        const updated = await ctx.repositories.customer.update(customerId, ctx.tenantId, data);
        if (!updated) throwNotFound("Customer", customerId);
        return updated;
      } catch (err) {
        handleUniqueConstraint(err, "A customer with this code or external ID already exists.");
      }
    }),

  delete: permissionProcedure("customers", "delete")
    .input(z.object({ customerId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const deleted = await ctx.repositories.customer.softDelete(input.customerId, ctx.tenantId);
      if (!deleted) throwNotFound("Customer", input.customerId);
      return { success: true };
    }),
});
