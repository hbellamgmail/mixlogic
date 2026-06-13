import { and, asc, count, eq, gt, inArray, isNull, or, sql } from "drizzle-orm";

import type { Worker, WorkerCatalogPage, WorkerCatalogQueryInput, WorkerCreateInput, WorkerUpdateInput } from "@dcop/types";

import { requireDatabase, type DatabaseClients } from "../client";
import { workers } from "../schema";
import type { ListOptions } from "./mappers";

export function deriveInitials(firstName: string, lastName: string): string {
  const f = firstName.trim().charAt(0).toUpperCase();
  const l = lastName.trim().charAt(0).toUpperCase();
  return `${f}.${l}.`;
}

function mapWorker(row: typeof workers.$inferSelect): Worker {
  return {
    id: row.id,
    tenantId: row.tenantId,
    externalId: row.externalId,
    firstName: row.firstName,
    lastName: row.lastName,
    initials: row.initials,
    workerType: row.workerType as Worker["workerType"],
    status: row.status as Worker["status"],
    phone: row.phone,
    email: row.email,
    emergencyContactName: row.emergencyContactName,
    emergencyContactPhone: row.emergencyContactPhone,
    cdlNumber: row.cdlNumber,
    cdlExpiry: row.cdlExpiry,
    medicalCertExpiry: row.medicalCertExpiry,
    homePlantId: row.homePlantId,
    defaultStartTime: row.defaultStartTime,
    hoursDailyLimit: row.hoursDailyLimit,
    hoursWeeklyLimit: row.hoursWeeklyLimit,
    hoursUsedToday: row.hoursUsedToday,
    hoursUsedThisWeek: row.hoursUsedThisWeek,
    payRateType: row.payRateType as Worker["payRateType"],
    payRate: row.payRate,
    payrollId: row.payrollId,
    payrollSystem: row.payrollSystem,
    hireDate: row.hireDate,
    certifications: row.certifications as string[],
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
  };
}

export interface WorkerConfigRepository {
  getById(workerId: string, tenantId: string): Promise<Worker | null>;
  listByTenant(tenantId: string, options?: ListOptions): Promise<Worker[]>;
  listCatalogPage(tenantId: string, input: WorkerCatalogQueryInput): Promise<WorkerCatalogPage>;
  listByPlant(plantId: string): Promise<Worker[]>;
  listByType(tenantId: string, workerType: string): Promise<Worker[]>;
  create(id: string, tenantId: string, data: WorkerCreateInput): Promise<Worker>;
  update(workerId: string, tenantId: string, data: WorkerUpdateInput): Promise<Worker | null>;
  softDelete(workerId: string, tenantId: string): Promise<boolean>;
}

function escapeLikeQuery(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

export function createWorkerConfigRepository(clients: DatabaseClients): WorkerConfigRepository {
  return {
    async getById(workerId, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .select()
        .from(workers)
        .where(and(eq(workers.id, workerId), eq(workers.tenantId, tenantId), isNull(workers.deletedAt)))
        .limit(1);
      return row ? mapWorker(row) : null;
    },

    async listByTenant(tenantId, options) {
      const db = requireDatabase(clients);
      const conditions = [eq(workers.tenantId, tenantId), isNull(workers.deletedAt)];
      if (options?.cursor) conditions.push(gt(workers.id, options.cursor));
      let query = db
        .select()
        .from(workers)
        .where(and(...conditions))
        .orderBy(asc(workers.lastName), asc(workers.firstName));
      if (options?.limit) query = query.limit(options.limit + 1) as typeof query;
      const rows = await query;
      return rows.map(mapWorker);
    },

    async listCatalogPage(tenantId, input) {
      const db = requireDatabase(clients);
      const page = Math.max(input.page, 1);
      const pageSize = input.pageSize;

      const conditions = [eq(workers.tenantId, tenantId), isNull(workers.deletedAt)];
      if (input.workerTypes?.length) {
        conditions.push(inArray(workers.workerType, input.workerTypes));
      }
      if (input.statuses?.length) {
        conditions.push(inArray(workers.status, input.statuses));
      }
      if (input.search) {
        const pattern = `%${escapeLikeQuery(input.search.toLowerCase())}%`;
        conditions.push(
          or(
            sql`lower(${workers.firstName}) like ${pattern} escape '\\'`,
            sql`lower(${workers.lastName}) like ${pattern} escape '\\'`,
            sql`lower(coalesce(${workers.externalId}, '')) like ${pattern} escape '\\'`,
          )!,
        );
      }

      const [countRow] = await db
        .select({ value: count() })
        .from(workers)
        .where(and(...conditions));
      const totalItems = Number(countRow?.value ?? 0);
      const totalPages = Math.max(Math.ceil(totalItems / pageSize), 1);
      const currentPage = Math.min(page, totalPages);
      const offset = (currentPage - 1) * pageSize;

      const rows = await db
        .select()
        .from(workers)
        .where(and(...conditions))
        .orderBy(asc(workers.lastName), asc(workers.firstName), asc(workers.id))
        .limit(pageSize)
        .offset(offset);

      return {
        items: rows.map(mapWorker),
        page: currentPage,
        pageSize,
        totalItems,
        totalPages,
        hasPrevious: currentPage > 1,
        hasNext: currentPage < totalPages,
      };
    },

    async listByPlant(plantId) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(workers)
        .where(and(eq(workers.homePlantId, plantId), isNull(workers.deletedAt)))
        .orderBy(asc(workers.lastName));
      return rows.map(mapWorker);
    },

    async listByType(tenantId, workerType) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(workers)
        .where(and(eq(workers.tenantId, tenantId), eq(workers.workerType, workerType), isNull(workers.deletedAt)))
        .orderBy(asc(workers.lastName), asc(workers.firstName));
      return rows.map(mapWorker);
    },

    async create(id, tenantId, data) {
      const db = requireDatabase(clients);
      const isDriver = data.workerType === "driver";
      const [row] = await db
        .insert(workers)
        .values({
          id,
          tenantId,
          // Identity
          firstName: data.firstName,
          lastName: data.lastName,
          externalId: data.externalId ?? null,
          initials: deriveInitials(data.firstName, data.lastName),
          workerType: data.workerType,
          status: data.status,
          // Contact
          phone: data.phone ?? null,
          email: data.email ?? null,
          emergencyContactName: data.emergencyContactName ?? null,
          emergencyContactPhone: data.emergencyContactPhone ?? null,
          // License & Compliance
          cdlNumber: data.cdlNumber ?? null,
          cdlExpiry: data.cdlExpiry ?? null,
          medicalCertExpiry: data.medicalCertExpiry ?? null,
          // Assignment
          homePlantId: data.homePlantId,
          defaultStartTime: data.defaultStartTime ?? "05:00",
          // HOS — meaningful only for drivers; force null for other worker
          // types regardless of what the client submitted (the form keeps
          // default values for its hidden fields).
          hoursDailyLimit: isDriver ? (data.hoursDailyLimit ?? 14) : null,
          hoursWeeklyLimit: isDriver ? (data.hoursWeeklyLimit ?? 70) : null,
          hoursUsedToday: isDriver ? (data.hoursUsedToday ?? null) : null,
          hoursUsedThisWeek: isDriver ? (data.hoursUsedThisWeek ?? null) : null,
          // Pay & Payroll
          payRateType: data.payRateType ?? "hourly",
          payRate: data.payRate ?? 0,
          payrollId: data.payrollId ?? null,
          payrollSystem: data.payrollSystem ?? null,
          // Employment
          hireDate: data.hireDate ?? null,
          certifications: data.certifications ?? [],
        })
        .returning();
      return mapWorker(row);
    },

    async update(workerId, tenantId, data) {
      const db = requireDatabase(clients);
      const updateData = { ...data, updatedAt: new Date() };

      // Fetch the existing row when we need the other half of the name (to
      // re-derive initials) or the current worker type (to enforce the
      // drivers-only HOS rule below).
      const needsExisting =
        data.firstName !== undefined ||
        data.lastName !== undefined ||
        data.workerType !== undefined ||
        data.hoursDailyLimit !== undefined ||
        data.hoursWeeklyLimit !== undefined;
      if (needsExisting) {
        const [existing] = await db
          .select({ firstName: workers.firstName, lastName: workers.lastName, workerType: workers.workerType })
          .from(workers)
          .where(and(eq(workers.id, workerId), eq(workers.tenantId, tenantId), isNull(workers.deletedAt)))
          .limit(1);
        if (existing) {
          if (data.firstName !== undefined || data.lastName !== undefined) {
            const fn = data.firstName ?? existing.firstName;
            const ln = data.lastName ?? existing.lastName;
            (updateData as Record<string, unknown>).initials = deriveInitials(fn, ln);
          }
          // HOS limits are meaningful only for drivers. If the effective type
          // is not a driver, force the HOS fields to null regardless of input.
          const effectiveType = data.workerType ?? existing.workerType;
          if (effectiveType !== "driver") {
            const u = updateData as Record<string, unknown>;
            u.hoursDailyLimit = null;
            u.hoursWeeklyLimit = null;
            u.hoursUsedToday = null;
            u.hoursUsedThisWeek = null;
          }
        }
      }
      const [row] = await db
        .update(workers)
        .set(updateData)
        .where(and(eq(workers.id, workerId), eq(workers.tenantId, tenantId), isNull(workers.deletedAt)))
        .returning();
      return row ? mapWorker(row) : null;
    },

    async softDelete(workerId, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .update(workers)
        .set({ deletedAt: new Date(), updatedAt: new Date() })
        .where(and(eq(workers.id, workerId), eq(workers.tenantId, tenantId), isNull(workers.deletedAt)))
        .returning();
      return !!row;
    },
  };
}
