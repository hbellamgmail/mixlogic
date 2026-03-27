import { and, asc, count, eq, gt, inArray, isNull, or, sql } from "drizzle-orm";

import type { Job, JobCatalogPage, JobCatalogQueryInput, JobCreateInput, JobUpdateInput } from "@dcop/types";

import { requireDatabase, type DatabaseClients } from "../client";
import { jobs } from "../schema";
import type { ListOptions } from "./mappers";
import { retireUnifiedPricesByScope } from "./price-sync";

function mapJob(row: typeof jobs.$inferSelect): Job {
  return {
    id: row.id,
    tenantId: row.tenantId,
    externalId: row.externalId,
    customerId: row.customerId,
    code: row.code,
    name: row.name,
    status: row.status as Job["status"],
    siteAddress: row.siteAddress,
    lat: row.lat,
    lng: row.lng,
    county: row.county,
    accessNotes: row.accessNotes,
    maxTruckSize: row.maxTruckSize as Job["maxTruckSize"],
    pourType: row.pourType as Job["pourType"],
    placementMethod: row.placementMethod as Job["placementMethod"],
    segment: row.segment as Job["segment"],
    defaultMixId: row.defaultMixId,
    estimatedVolumeYd: row.estimatedVolumeYd ? Number(row.estimatedVolumeYd) : null,
    deliveredVolumeYd: Number(row.deliveredVolumeYd),
    startDate: row.startDate,
    estimatedEndDate: row.estimatedEndDate,
    preferredDeliveryWindow: row.preferredDeliveryWindow,
    loadSpacingMin: row.loadSpacingMin,
    poNumber: row.poNumber,
    contractId: row.contractId,
    isDotJob: row.isDotJob,
    isPrevailingWage: row.isPrevailingWage,
    defaultPlantId: row.defaultPlantId,
    travelTimeMin: row.travelTimeMin,
    siteContactName: row.siteContactName,
    siteContactPhone: row.siteContactPhone,
    salesRepId: row.salesRepId,
    notes: row.notes,
    metadata: row.metadata ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
  };
}

export interface JobConfigRepository {
  getById(jobId: string, tenantId: string): Promise<Job | null>;
  listByTenant(tenantId: string, options?: ListOptions): Promise<Job[]>;
  listCatalogPage(tenantId: string, input: JobCatalogQueryInput): Promise<JobCatalogPage>;
  listByCustomer(customerId: string, tenantId: string): Promise<Job[]>;
  create(id: string, tenantId: string, code: string, data: JobCreateInput): Promise<Job>;
  update(jobId: string, tenantId: string, data: JobUpdateInput): Promise<Job | null>;
  softDelete(jobId: string, tenantId: string): Promise<boolean>;
  countByTenant(tenantId: string): Promise<number>;
}

function escapeLikeQuery(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

export function createJobConfigRepository(clients: DatabaseClients): JobConfigRepository {
  return {
    async getById(jobId, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .select()
        .from(jobs)
        .where(and(eq(jobs.id, jobId), eq(jobs.tenantId, tenantId), isNull(jobs.deletedAt)))
        .limit(1);
      return row ? mapJob(row) : null;
    },

    async listByTenant(tenantId, options) {
      const db = requireDatabase(clients);
      const conditions = [eq(jobs.tenantId, tenantId), isNull(jobs.deletedAt)];
      if (options?.cursor) conditions.push(gt(jobs.id, options.cursor));
      let query = db
        .select()
        .from(jobs)
        .where(and(...conditions))
        .orderBy(asc(jobs.name));
      if (options?.limit) query = query.limit(options.limit + 1) as typeof query;
      const rows = await query;
      return rows.map(mapJob);
    },

    async listCatalogPage(tenantId, input) {
      const db = requireDatabase(clients);
      const page = Math.max(input.page, 1);
      const pageSize = input.pageSize;

      const conditions = [eq(jobs.tenantId, tenantId), isNull(jobs.deletedAt)];
      if (input.statuses?.length) {
        conditions.push(inArray(jobs.status, input.statuses));
      }
      if (input.segments?.length) {
        conditions.push(inArray(jobs.segment, input.segments));
      }
      if (input.search) {
        const pattern = `%${escapeLikeQuery(input.search.toLowerCase())}%`;
        conditions.push(
          or(
            sql`lower(${jobs.name}) like ${pattern} escape '\\'`,
            sql`lower(coalesce(${jobs.code}, '')) like ${pattern} escape '\\'`,
            sql`lower(coalesce(${jobs.externalId}, '')) like ${pattern} escape '\\'`,
          )!,
        );
      }

      const [countRow] = await db
        .select({ value: count() })
        .from(jobs)
        .where(and(...conditions));
      const totalItems = Number(countRow?.value ?? 0);
      const totalPages = Math.max(Math.ceil(totalItems / pageSize), 1);
      const currentPage = Math.min(page, totalPages);
      const offset = (currentPage - 1) * pageSize;

      const rows = await db
        .select()
        .from(jobs)
        .where(and(...conditions))
        .orderBy(asc(jobs.code), asc(jobs.name), asc(jobs.id))
        .limit(pageSize)
        .offset(offset);

      return {
        items: rows.map(mapJob),
        page: currentPage,
        pageSize,
        totalItems,
        totalPages,
        hasPrevious: currentPage > 1,
        hasNext: currentPage < totalPages,
      };
    },

    async listByCustomer(customerId, tenantId) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(jobs)
        .where(and(eq(jobs.customerId, customerId), eq(jobs.tenantId, tenantId), isNull(jobs.deletedAt)))
        .orderBy(asc(jobs.name));
      return rows.map(mapJob);
    },

    async countByTenant(tenantId) {
      const db = requireDatabase(clients);
      const [result] = await db
        .select({ cnt: count() })
        .from(jobs)
        .where(and(eq(jobs.tenantId, tenantId)));
      return result?.cnt ?? 0;
    },

    async create(id, tenantId, code, data) {
      const db = requireDatabase(clients);
      const [row] = await db
        .insert(jobs)
        .values({
          id,
          tenantId,
          externalId: data.externalId ?? null,
          customerId: data.customerId,
          code,
          name: data.name,
          status: data.status ?? "active",
          siteAddress: data.siteAddress,
          lat: data.lat ?? null,
          lng: data.lng ?? null,
          county: data.county ?? null,
          accessNotes: data.accessNotes ?? null,
          maxTruckSize: data.maxTruckSize ?? null,
          pourType: data.pourType ?? null,
          placementMethod: data.placementMethod ?? null,
          segment: data.segment ?? null,
          defaultMixId: data.defaultMixId ?? null,
          estimatedVolumeYd: data.estimatedVolumeYd != null ? String(data.estimatedVolumeYd) : null,
          deliveredVolumeYd: String(data.deliveredVolumeYd ?? 0),
          startDate: data.startDate ?? null,
          estimatedEndDate: data.estimatedEndDate ?? null,
          preferredDeliveryWindow: data.preferredDeliveryWindow ?? null,
          loadSpacingMin: data.loadSpacingMin ?? null,
          poNumber: data.poNumber ?? null,
          contractId: data.contractId ?? null,
          isDotJob: data.isDotJob ?? false,
          isPrevailingWage: data.isPrevailingWage ?? false,
          defaultPlantId: data.defaultPlantId ?? null,
          travelTimeMin: data.travelTimeMin ?? null,
          siteContactName: data.siteContactName ?? null,
          siteContactPhone: data.siteContactPhone ?? null,
          salesRepId: data.salesRepId ?? null,
          notes: data.notes ?? null,
          metadata: data.metadata ?? null,
        })
        .returning();
      return mapJob(row);
    },

    async update(jobId, tenantId, data) {
      const db = requireDatabase(clients);
      const setData: Record<string, unknown> = { updatedAt: new Date() };
      if (data.externalId !== undefined) setData.externalId = data.externalId;
      if (data.customerId !== undefined) setData.customerId = data.customerId;
      if (data.code !== undefined) setData.code = data.code;
      if (data.name !== undefined) setData.name = data.name;
      if (data.status !== undefined) setData.status = data.status;
      if (data.siteAddress !== undefined) setData.siteAddress = data.siteAddress;
      if (data.lat !== undefined) setData.lat = data.lat ?? null;
      if (data.lng !== undefined) setData.lng = data.lng ?? null;
      if (data.county !== undefined) setData.county = data.county ?? null;
      if (data.accessNotes !== undefined) setData.accessNotes = data.accessNotes ?? null;
      if (data.maxTruckSize !== undefined) setData.maxTruckSize = data.maxTruckSize ?? null;
      if (data.pourType !== undefined) setData.pourType = data.pourType ?? null;
      if (data.placementMethod !== undefined) setData.placementMethod = data.placementMethod ?? null;
      if (data.segment !== undefined) setData.segment = data.segment ?? null;
      if (data.defaultMixId !== undefined) setData.defaultMixId = data.defaultMixId ?? null;
      if (data.estimatedVolumeYd !== undefined) setData.estimatedVolumeYd = data.estimatedVolumeYd != null ? String(data.estimatedVolumeYd) : null;
      if (data.deliveredVolumeYd !== undefined) setData.deliveredVolumeYd = String(data.deliveredVolumeYd);
      if (data.startDate !== undefined) setData.startDate = data.startDate ?? null;
      if (data.estimatedEndDate !== undefined) setData.estimatedEndDate = data.estimatedEndDate ?? null;
      if (data.preferredDeliveryWindow !== undefined) setData.preferredDeliveryWindow = data.preferredDeliveryWindow ?? null;
      if (data.loadSpacingMin !== undefined) setData.loadSpacingMin = data.loadSpacingMin ?? null;
      if (data.poNumber !== undefined) setData.poNumber = data.poNumber ?? null;
      if (data.contractId !== undefined) setData.contractId = data.contractId ?? null;
      if (data.isDotJob !== undefined) setData.isDotJob = data.isDotJob;
      if (data.isPrevailingWage !== undefined) setData.isPrevailingWage = data.isPrevailingWage;
      if (data.defaultPlantId !== undefined) setData.defaultPlantId = data.defaultPlantId ?? null;
      if (data.travelTimeMin !== undefined) setData.travelTimeMin = data.travelTimeMin ?? null;
      if (data.siteContactName !== undefined) setData.siteContactName = data.siteContactName ?? null;
      if (data.siteContactPhone !== undefined) setData.siteContactPhone = data.siteContactPhone ?? null;
      if (data.salesRepId !== undefined) setData.salesRepId = data.salesRepId ?? null;
      if (data.notes !== undefined) setData.notes = data.notes ?? null;
      if (data.metadata !== undefined) setData.metadata = data.metadata ?? null;
      const [row] = await db
        .update(jobs)
        .set(setData)
        .where(and(eq(jobs.id, jobId), eq(jobs.tenantId, tenantId), isNull(jobs.deletedAt)))
        .returning();
      return row ? mapJob(row) : null;
    },

    async softDelete(jobId, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .update(jobs)
        .set({ deletedAt: new Date(), updatedAt: new Date() })
        .where(and(eq(jobs.id, jobId), eq(jobs.tenantId, tenantId), isNull(jobs.deletedAt)))
        .returning();
      if (row) {
        try {
          await retireUnifiedPricesByScope(db, tenantId, "job", jobId);
        } catch (err) {
          console.warn("Price cleanup failed for job delete:", err);
        }
      }
      return !!row;
    },
  };
}
