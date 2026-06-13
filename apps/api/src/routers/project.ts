import {
  projectCreateSchema,
  projectUpdateSchema,
  projectCatalogQuerySchema,
  projectLineCreateSchema,
  projectLineUpdateSchema,
  type ProjectLineCreateInput,
} from "@dcop/types";
import type { ProjectLineEntry } from "@dcop/db";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { router, permissionProcedure } from "../lib/trpc";
import { generateId, generateProjectCode } from "../lib/id";
import { throwNotFound, handleUniqueConstraint } from "../lib/errors";
import { paginationInput, paginate } from "../lib/pagination";
import type { Context } from "../context";

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

/** Validate each line's product exists for its declared type. */
async function validateLineProducts(ctx: Context, lines: ProjectLineCreateInput[]) {
  for (const line of lines) {
    if (line.lineType === "mix") {
      const mix = await ctx.repositories.mix.getById(line.productId, ctx.tenantId);
      if (!mix) throw new TRPCError({ code: "BAD_REQUEST", message: `Mix ${line.productId} not found.` });
    } else if (line.lineType === "extra") {
      const extra = await ctx.repositories.extra.getById(line.productId, ctx.tenantId);
      if (!extra) throw new TRPCError({ code: "BAD_REQUEST", message: `Extra ${line.productId} not found.` });
    } else {
      const additive = await ctx.repositories.additive.getById(line.productId, ctx.tenantId);
      if (!additive) throw new TRPCError({ code: "BAD_REQUEST", message: `Additive ${line.productId} not found.` });
    }
  }
}

/** Build the line entries array (with pre-generated IDs) for the create-with-lines flow. */
function buildLineEntries(lines: ProjectLineCreateInput[]): ProjectLineEntry[] {
  return lines.map((input) => ({
    id: generateId("pln"),
    priceId: generateId("prc"),
    input,
  }));
}

export const projectRouter = router({
  list: permissionProcedure("customers", "read").query(({ ctx }) =>
    ctx.repositories.project.listByTenant(ctx.tenantId)),

  listPaginated: permissionProcedure("customers", "read")
    .input(paginationInput)
    .query(async ({ ctx, input }) => {
      const rows = await ctx.repositories.project.listByTenant(ctx.tenantId, input);
      return paginate(rows, input.limit);
    }),

  listCatalog: permissionProcedure("customers", "read")
    .input(projectCatalogQuerySchema)
    .query(({ ctx, input }) => ctx.repositories.project.listCatalogPage(ctx.tenantId, input)),

  listByCustomer: permissionProcedure("customers", "read")
    .input(z.object({ customerId: z.string() }))
    .query(({ ctx, input }) =>
      ctx.repositories.project.listByCustomer(input.customerId, ctx.tenantId)),

  getById: permissionProcedure("customers", "read")
    .input(z.object({ projectId: z.string() }))
    .query(async ({ ctx, input }) => {
      const project = await ctx.repositories.project.getById(input.projectId, ctx.tenantId);
      if (!project) throwNotFound("Project", input.projectId);
      return project;
    }),

  /** List committed bid lines for a project. */
  listLines: permissionProcedure("customers", "read")
    .input(z.object({ projectId: z.string() }))
    .query(({ ctx, input }) =>
      ctx.repositories.projectLine.listByProject(input.projectId, ctx.tenantId)),

  create: permissionProcedure("customers", "write")
    .input(projectCreateSchema)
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
      // Validate each bid line's product
      await validateLineProducts(ctx, input.lines);

      const id = generateId("project");
      const lineEntries = buildLineEntries(input.lines);
      const createdBy = ctx.user?.id ?? null;

      // Auto-generate sequential code if not provided
      let code = input.code?.trim();
      if (!code) {
        const projectCount = await ctx.repositories.project.countByTenant(ctx.tenantId);
        code = generateProjectCode(projectCount + 1);
      }

      try {
        return await ctx.repositories.project.create(id, ctx.tenantId, code, input, lineEntries, createdBy);
      } catch (err) {
        // Retry once with incremented number on unique violation (race condition)
        if (!input.code) {
          try {
            const projectCount = await ctx.repositories.project.countByTenant(ctx.tenantId);
            code = generateProjectCode(projectCount + 1);
            return await ctx.repositories.project.create(id, ctx.tenantId, code, input, lineEntries, createdBy);
          } catch { /* fall through to original error */ }
        }
        handleUniqueConstraint(err, "A project with this code or external ID already exists.");
      }
    }),

  update: permissionProcedure("customers", "write")
    .input(z.object({ projectId: z.string() }).merge(projectUpdateSchema))
    .mutation(async ({ ctx, input }) => {
      const { projectId, ...data } = input;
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
        const updated = await ctx.repositories.project.update(projectId, ctx.tenantId, data);
        if (!updated) throwNotFound("Project", projectId);
        return updated;
      } catch (err) {
        handleUniqueConstraint(err, "A project with this code or external ID already exists.");
      }
    }),

  delete: permissionProcedure("customers", "delete")
    .input(z.object({ projectId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const deleted = await ctx.repositories.project.softDelete(input.projectId, ctx.tenantId);
      if (!deleted) throwNotFound("Project", input.projectId);
      return { success: true };
    }),

  /* ---------------------------------------------------------------- */
  /*  Project Lines (post-create amendments)                          */
  /* ---------------------------------------------------------------- */

  /** Append a new line to an existing project. Reason optional (adding new product mid-project is normal). */
  addLine: permissionProcedure("customers", "write")
    .input(z.object({
      projectId: z.string(),
      line: projectLineCreateSchema,
      reason: z.string().max(1000).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const project = await ctx.repositories.project.getById(input.projectId, ctx.tenantId);
      if (!project) throwNotFound("Project", input.projectId);

      await validateLineProducts(ctx, [input.line]);

      const lineId = generateId("pln");
      const priceId = generateId("prc");
      const effectiveFrom = project!.startDate ? new Date(project!.startDate) : new Date();

      const line = await ctx.repositories.projectLine.add(
        lineId,
        priceId,
        {
          tenantId: ctx.tenantId,
          projectId: input.projectId,
          effectiveFrom,
          createdBy: ctx.user?.id ?? null,
        },
        input.line,
      );

      // Audit
      await ctx.repositories.auditLog.append(generateId("aud"), {
        tenantId: ctx.tenantId,
        userId: ctx.user?.id ?? "system",
        resource: "customers",
        action: "write",
        entityType: "project_line",
        entityId: line.id,
        detail: {
          changeType: "add",
          before: null,
          after: line,
          reason: input.reason ?? null,
        },
      });

      return line;
    }),

  /** Update a line. `reason` required for audit. */
  updateLine: permissionProcedure("customers", "write")
    .input(z.object({
      lineId: z.string(),
      changes: projectLineUpdateSchema,
    }))
    .mutation(async ({ ctx, input }) => {
      const before = await ctx.repositories.projectLine.getById(input.lineId, ctx.tenantId);
      if (!before) throwNotFound("ProjectLine", input.lineId);

      let after;
      try {
        after = await ctx.repositories.projectLine.update(input.lineId, ctx.tenantId, input.changes);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to update line.";
        throw new TRPCError({ code: "BAD_REQUEST", message });
      }
      if (!after) throwNotFound("ProjectLine", input.lineId);

      await ctx.repositories.auditLog.append(generateId("aud"), {
        tenantId: ctx.tenantId,
        userId: ctx.user?.id ?? "system",
        resource: "customers",
        action: "write",
        entityType: "project_line",
        entityId: input.lineId,
        detail: {
          changeType: "update",
          before,
          after,
          reason: input.changes.reason,
        },
      });

      return after;
    }),

  /** Cancel a line. `reason` required for audit. */
  cancelLine: permissionProcedure("customers", "write")
    .input(z.object({
      lineId: z.string(),
      reason: z.string().min(1).max(1000),
    }))
    .mutation(async ({ ctx, input }) => {
      const before = await ctx.repositories.projectLine.getById(input.lineId, ctx.tenantId);
      if (!before) throwNotFound("ProjectLine", input.lineId);

      const after = await ctx.repositories.projectLine.cancel(input.lineId, ctx.tenantId);
      if (!after) throwNotFound("ProjectLine", input.lineId);

      await ctx.repositories.auditLog.append(generateId("aud"), {
        tenantId: ctx.tenantId,
        userId: ctx.user?.id ?? "system",
        resource: "customers",
        action: "delete",
        entityType: "project_line",
        entityId: input.lineId,
        detail: {
          changeType: "cancel",
          before,
          after,
          reason: input.reason,
        },
      });

      return after;
    }),

  /** Audit history for project lines on a project. */
  lineHistory: permissionProcedure("customers", "read")
    .input(z.object({ projectId: z.string() }))
    .query(async ({ ctx, input }) => {
      const lines = await ctx.repositories.projectLine.listByProject(input.projectId, ctx.tenantId);
      const lineIds = new Set(lines.map((l) => l.id));
      // Pull recent project_line entries for this tenant and filter to our lines.
      const tenantEntries = await ctx.repositories.auditLog.listByTenant(ctx.tenantId, { limit: 200 });
      return tenantEntries.filter((e) => e.entityType === "project_line" && e.entityId && lineIds.has(e.entityId));
    }),
});
