import { and, asc, count, eq, gt, inArray, isNull, or, sql } from "drizzle-orm";

import type {
  Project,
  ProjectCatalogPage,
  ProjectCatalogQueryInput,
  ProjectCreateInput,
  ProjectLineCreateInput,
  ProjectUpdateInput,
} from "@dcop/types";

import { requireDatabase, type DatabaseClients } from "../client";
import { projects } from "../schema";
import type { ListOptions } from "./mappers";
import { retireUnifiedPricesByScope } from "./price-sync";
import { insertProjectLineInTx, syncLineToPricesInTx } from "./project-line-config";
import { createLogger } from "@dcop/shared";

const logger = createLogger("project-config");

/** Pre-generated IDs paired with each line input for the create-with-lines flow. */
export type ProjectLineEntry = {
  id: string;
  priceId: string;
  input: ProjectLineCreateInput;
};

function mapProject(row: typeof projects.$inferSelect): Project {
  return {
    id: row.id,
    tenantId: row.tenantId,
    externalId: row.externalId,
    customerId: row.customerId,
    code: row.code,
    name: row.name,
    status: row.status as Project["status"],
    siteAddress: row.siteAddress,
    lat: row.lat,
    lng: row.lng,
    county: row.county,
    accessNotes: row.accessNotes,
    maxTruckSize: row.maxTruckSize as Project["maxTruckSize"],
    pourType: row.pourType as Project["pourType"],
    placementMethod: row.placementMethod as Project["placementMethod"],
    segment: row.segment as Project["segment"],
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
    isDefaultSpotSales: row.isDefaultSpotSales,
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

export interface ProjectConfigRepository {
  getById(projectId: string, tenantId: string): Promise<Project | null>;
  listByTenant(tenantId: string, options?: ListOptions): Promise<Project[]>;
  listCatalogPage(tenantId: string, input: ProjectCatalogQueryInput): Promise<ProjectCatalogPage>;
  listByCustomer(customerId: string, tenantId: string): Promise<Project[]>;
  create(
    id: string,
    tenantId: string,
    code: string,
    data: ProjectCreateInput,
    lineEntries: ProjectLineEntry[],
    createdBy: string | null,
  ): Promise<Project>;
  update(projectId: string, tenantId: string, data: ProjectUpdateInput): Promise<Project | null>;
  softDelete(projectId: string, tenantId: string): Promise<boolean>;
  countByTenant(tenantId: string): Promise<number>;
  /** Lookup the (tenant, customer) Spot Sales project; null if none exists yet. */
  findDefaultSpotSales(tenantId: string, customerId: string): Promise<Project | null>;
  /**
   * Create a Spot Sales project for a customer. Idempotent: if a default
   * already exists for (tenant, customer), returns it instead of inserting.
   */
  createSpotSales(
    id: string,
    args: { tenantId: string; customerId: string; code: string; name?: string },
  ): Promise<Project>;
}

function escapeLikeQuery(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

export function createProjectConfigRepository(clients: DatabaseClients): ProjectConfigRepository {
  return {
    async getById(projectId, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .select()
        .from(projects)
        .where(and(eq(projects.id, projectId), eq(projects.tenantId, tenantId), isNull(projects.deletedAt)))
        .limit(1);
      return row ? mapProject(row) : null;
    },

    async listByTenant(tenantId, options) {
      const db = requireDatabase(clients);
      const conditions = [eq(projects.tenantId, tenantId), isNull(projects.deletedAt)];
      if (options?.cursor) conditions.push(gt(projects.id, options.cursor));
      let query = db
        .select()
        .from(projects)
        .where(and(...conditions))
        .orderBy(asc(projects.name));
      if (options?.limit) query = query.limit(options.limit + 1) as typeof query;
      const rows = await query;
      return rows.map(mapProject);
    },

    async listCatalogPage(tenantId, input) {
      const db = requireDatabase(clients);
      const page = Math.max(input.page, 1);
      const pageSize = input.pageSize;

      const conditions = [eq(projects.tenantId, tenantId), isNull(projects.deletedAt)];
      if (input.statuses?.length) {
        conditions.push(inArray(projects.status, input.statuses));
      }
      if (input.segments?.length) {
        conditions.push(inArray(projects.segment, input.segments));
      }
      if (input.search) {
        const pattern = `%${escapeLikeQuery(input.search.toLowerCase())}%`;
        conditions.push(
          or(
            sql`lower(${projects.name}) like ${pattern} escape '\\'`,
            sql`lower(coalesce(${projects.code}, '')) like ${pattern} escape '\\'`,
            sql`lower(coalesce(${projects.externalId}, '')) like ${pattern} escape '\\'`,
          )!,
        );
      }

      const [countRow] = await db
        .select({ value: count() })
        .from(projects)
        .where(and(...conditions));
      const totalItems = Number(countRow?.value ?? 0);
      const totalPages = Math.max(Math.ceil(totalItems / pageSize), 1);
      const currentPage = Math.min(page, totalPages);
      const offset = (currentPage - 1) * pageSize;

      const rows = await db
        .select()
        .from(projects)
        .where(and(...conditions))
        .orderBy(asc(projects.code), asc(projects.name), asc(projects.id))
        .limit(pageSize)
        .offset(offset);

      return {
        items: rows.map(mapProject),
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
        .from(projects)
        .where(and(eq(projects.customerId, customerId), eq(projects.tenantId, tenantId), isNull(projects.deletedAt)))
        .orderBy(asc(projects.name));
      return rows.map(mapProject);
    },

    async countByTenant(tenantId) {
      const db = requireDatabase(clients);
      const [result] = await db
        .select({ cnt: count() })
        .from(projects)
        .where(and(eq(projects.tenantId, tenantId)));
      return result?.cnt ?? 0;
    },

    async create(id, tenantId, code, data, lineEntries, createdBy) {
      const db = requireDatabase(clients);
      return db.transaction(async (tx) => {
        const [row] = await tx
          .insert(projects)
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

        // Atomically write each project_line and its matching prices row
        const effectiveFrom = data.startDate ? new Date(data.startDate) : new Date();
        for (let i = 0; i < lineEntries.length; i++) {
          const entry = lineEntries[i];
          await insertProjectLineInTx(tx, {
            id: entry.id,
            tenantId,
            projectId: id,
            lineNo: i + 1,
            input: entry.input,
            createdBy,
          });
          await syncLineToPricesInTx(tx, {
            priceId: entry.priceId,
            tenantId,
            projectId: id,
            lineType: entry.input.lineType,
            productId: entry.input.productId,
            pricePerUnit: entry.input.committedUnitPrice,
            effectiveFrom,
          });
        }

        return mapProject(row);
      });
    },

    async update(projectId, tenantId, data) {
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
        .update(projects)
        .set(setData)
        .where(and(eq(projects.id, projectId), eq(projects.tenantId, tenantId), isNull(projects.deletedAt)))
        .returning();
      return row ? mapProject(row) : null;
    },

    async softDelete(projectId, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .update(projects)
        .set({ deletedAt: new Date(), updatedAt: new Date() })
        .where(and(eq(projects.id, projectId), eq(projects.tenantId, tenantId), isNull(projects.deletedAt)))
        .returning();
      if (row) {
        try {
          await retireUnifiedPricesByScope(db, tenantId, "project", projectId);
        } catch (err) {
          logger.warn("Price cleanup failed for project delete:", err);
        }
      }
      return !!row;
    },

    async findDefaultSpotSales(tenantId, customerId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .select()
        .from(projects)
        .where(and(
          eq(projects.tenantId, tenantId),
          eq(projects.customerId, customerId),
          eq(projects.isDefaultSpotSales, true),
          isNull(projects.deletedAt),
        ))
        .limit(1);
      return row ? mapProject(row) : null;
    },

    async createSpotSales(id, args) {
      const db = requireDatabase(clients);
      const existing = await db
        .select()
        .from(projects)
        .where(and(
          eq(projects.tenantId, args.tenantId),
          eq(projects.customerId, args.customerId),
          eq(projects.isDefaultSpotSales, true),
          isNull(projects.deletedAt),
        ))
        .limit(1);
      if (existing[0]) return mapProject(existing[0]);

      const [row] = await db
        .insert(projects)
        .values({
          id,
          tenantId: args.tenantId,
          customerId: args.customerId,
          code: args.code,
          name: args.name ?? "Spot Sales",
          status: "active",
          siteAddress: { street: "N/A", city: "N/A", state: "N/A", zip: "00000", country: "US" },
          deliveredVolumeYd: "0",
          isDotJob: false,
          isPrevailingWage: false,
          isDefaultSpotSales: true,
        })
        .returning();
      return mapProject(row);
    },
  };
}
