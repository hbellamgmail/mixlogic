import { and, asc, count, eq, gt, inArray, isNull, like, or, sql } from "drizzle-orm";

import type { Customer, CustomerCatalogPage, CustomerCatalogQueryInput, CustomerCreateInput, CustomerUpdateInput } from "@dcop/types";

import { requireDatabase, type DatabaseClients } from "../client";
import { customers } from "../schema";
import type { ListOptions } from "./mappers";
import { retireUnifiedPricesByScope } from "./price-sync";
import { createLogger } from "@dcop/shared";

const logger = createLogger("customer-config");

function mapCustomer(row: typeof customers.$inferSelect): Customer {
  return {
    id: row.id,
    tenantId: row.tenantId,
    externalId: row.externalId,
    code: row.code,
    name: row.name,
    dba: row.dba,
    status: row.status as Customer["status"],
    customerType: row.customerType as Customer["customerType"],
    parentCustomerId: row.parentCustomerId,
    creditStatus: row.creditStatus as Customer["creditStatus"],
    creditLimit: Number(row.creditLimit),
    creditUsed: Number(row.creditUsed),
    paymentTerms: row.paymentTerms as Customer["paymentTerms"],
    overdueAmount: Number(row.overdueAmount),
    taxExempt: row.taxExempt,
    taxExemptCertNo: row.taxExemptCertNo,
    taxExemptExpiry: row.taxExemptExpiry,
    poRequired: row.poRequired,
    billingAddress: row.billingAddress ?? null,
    mailingAddress: row.mailingAddress ?? null,
    phone: row.phone,
    email: row.email,
    website: row.website,
    priorityTier: row.priorityTier as Customer["priorityTier"],
    defaultPlantId: row.defaultPlantId,
    salesRepId: row.salesRepId,
    ytdVolumeYd: Number(row.ytdVolumeYd),
    lifetimeVolumeYd: Number(row.lifetimeVolumeYd),
    avgMarginPct: row.avgMarginPct ? Number(row.avgMarginPct) : null,
    avgSiteWaitMin: row.avgSiteWaitMin ? Number(row.avgSiteWaitMin) : null,
    notes: row.notes,
    metadata: row.metadata ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
  };
}

export interface CustomerConfigRepository {
  getById(customerId: string, tenantId: string): Promise<Customer | null>;
  listByTenant(tenantId: string, options?: ListOptions): Promise<Customer[]>;
  listCatalogPage(tenantId: string, input: CustomerCatalogQueryInput): Promise<CustomerCatalogPage>;
  listByStatus(tenantId: string, status: string): Promise<Customer[]>;
  create(id: string, tenantId: string, code: string, data: CustomerCreateInput): Promise<Customer>;
  update(customerId: string, tenantId: string, data: CustomerUpdateInput): Promise<Customer | null>;
  softDelete(customerId: string, tenantId: string): Promise<boolean>;
  listByCodePrefix(tenantId: string, prefix: string): Promise<{ code: string }[]>;
}

function escapeLikeQuery(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

export function createCustomerConfigRepository(clients: DatabaseClients): CustomerConfigRepository {
  return {
    async getById(customerId, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .select()
        .from(customers)
        .where(and(eq(customers.id, customerId), eq(customers.tenantId, tenantId), isNull(customers.deletedAt)))
        .limit(1);
      return row ? mapCustomer(row) : null;
    },

    async listByTenant(tenantId, options) {
      const db = requireDatabase(clients);
      const conditions = [eq(customers.tenantId, tenantId), isNull(customers.deletedAt)];
      if (options?.cursor) conditions.push(gt(customers.id, options.cursor));
      let query = db
        .select()
        .from(customers)
        .where(and(...conditions))
        .orderBy(asc(customers.name));
      if (options?.limit) query = query.limit(options.limit + 1) as typeof query;
      const rows = await query;
      return rows.map(mapCustomer);
    },

    async listCatalogPage(tenantId, input) {
      const db = requireDatabase(clients);
      const page = Math.max(input.page, 1);
      const pageSize = input.pageSize;

      const conditions = [eq(customers.tenantId, tenantId), isNull(customers.deletedAt)];
      if (input.statuses?.length) {
        conditions.push(inArray(customers.status, input.statuses));
      }
      if (input.creditStatuses?.length) {
        conditions.push(inArray(customers.creditStatus, input.creditStatuses));
      }
      if (input.search) {
        const pattern = `%${escapeLikeQuery(input.search.toLowerCase())}%`;
        conditions.push(
          or(
            sql`lower(${customers.name}) like ${pattern} escape '\\'`,
            sql`lower(coalesce(${customers.code}, '')) like ${pattern} escape '\\'`,
            sql`lower(coalesce(${customers.externalId}, '')) like ${pattern} escape '\\'`,
            sql`lower(coalesce(${customers.email}, '')) like ${pattern} escape '\\'`,
          )!,
        );
      }

      const [countRow] = await db
        .select({ value: count() })
        .from(customers)
        .where(and(...conditions));
      const totalItems = Number(countRow?.value ?? 0);
      const totalPages = Math.max(Math.ceil(totalItems / pageSize), 1);
      const currentPage = Math.min(page, totalPages);
      const offset = (currentPage - 1) * pageSize;

      const rows = await db
        .select()
        .from(customers)
        .where(and(...conditions))
        .orderBy(asc(customers.name), asc(customers.id))
        .limit(pageSize)
        .offset(offset);

      return {
        items: rows.map(mapCustomer),
        page: currentPage,
        pageSize,
        totalItems,
        totalPages,
        hasPrevious: currentPage > 1,
        hasNext: currentPage < totalPages,
      };
    },

    async listByStatus(tenantId, status) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(customers)
        .where(and(eq(customers.tenantId, tenantId), eq(customers.status, status), isNull(customers.deletedAt)))
        .orderBy(asc(customers.name));
      return rows.map(mapCustomer);
    },

    async listByCodePrefix(tenantId, prefix) {
      const db = requireDatabase(clients);
      return db
        .select({ code: customers.code })
        .from(customers)
        .where(and(
          eq(customers.tenantId, tenantId),
          like(customers.code, `${prefix}%`),
          isNull(customers.deletedAt),
        ));
    },

    async create(id, tenantId, code, data) {
      const db = requireDatabase(clients);
      const [row] = await db
        .insert(customers)
        .values({
          id,
          tenantId,
          externalId: data.externalId ?? null,
          code,
          name: data.name,
          dba: data.dba ?? null,
          status: data.status ?? "active",
          customerType: data.customerType,
          parentCustomerId: data.parentCustomerId ?? null,
          creditStatus: data.creditStatus ?? "cod_only",
          creditLimit: String(data.creditLimit ?? 0),
          creditUsed: String(data.creditUsed ?? 0),
          paymentTerms: data.paymentTerms ?? "cod",
          overdueAmount: String(data.overdueAmount ?? 0),
          taxExempt: data.taxExempt ?? false,
          taxExemptCertNo: data.taxExemptCertNo ?? null,
          taxExemptExpiry: data.taxExemptExpiry ?? null,
          poRequired: data.poRequired ?? false,
          billingAddress: data.billingAddress ?? null,
          mailingAddress: data.mailingAddress ?? null,
          phone: data.phone ?? null,
          email: data.email ?? null,
          website: data.website ?? null,
          priorityTier: data.priorityTier ?? "standard",
          defaultPlantId: data.defaultPlantId ?? null,
          salesRepId: data.salesRepId ?? null,
          ytdVolumeYd: String(data.ytdVolumeYd ?? 0),
          lifetimeVolumeYd: String(data.lifetimeVolumeYd ?? 0),
          avgMarginPct: data.avgMarginPct != null ? String(data.avgMarginPct) : null,
          avgSiteWaitMin: data.avgSiteWaitMin != null ? String(data.avgSiteWaitMin) : null,
          notes: data.notes ?? null,
          metadata: data.metadata ?? null,
        })
        .returning();
      return mapCustomer(row);
    },

    async update(customerId, tenantId, data) {
      const db = requireDatabase(clients);
      const setData: Record<string, unknown> = { updatedAt: new Date() };
      if (data.externalId !== undefined) setData.externalId = data.externalId;
      if (data.code !== undefined) setData.code = data.code;
      if (data.name !== undefined) setData.name = data.name;
      if (data.dba !== undefined) setData.dba = data.dba ?? null;
      if (data.status !== undefined) setData.status = data.status;
      if (data.customerType !== undefined) setData.customerType = data.customerType;
      if (data.parentCustomerId !== undefined) setData.parentCustomerId = data.parentCustomerId ?? null;
      if (data.creditStatus !== undefined) setData.creditStatus = data.creditStatus;
      if (data.creditLimit !== undefined) setData.creditLimit = String(data.creditLimit);
      if (data.creditUsed !== undefined) setData.creditUsed = String(data.creditUsed);
      if (data.paymentTerms !== undefined) setData.paymentTerms = data.paymentTerms;
      if (data.overdueAmount !== undefined) setData.overdueAmount = String(data.overdueAmount);
      if (data.taxExempt !== undefined) setData.taxExempt = data.taxExempt;
      if (data.taxExemptCertNo !== undefined) setData.taxExemptCertNo = data.taxExemptCertNo ?? null;
      if (data.taxExemptExpiry !== undefined) setData.taxExemptExpiry = data.taxExemptExpiry ?? null;
      if (data.poRequired !== undefined) setData.poRequired = data.poRequired;
      if (data.billingAddress !== undefined) setData.billingAddress = data.billingAddress ?? null;
      if (data.mailingAddress !== undefined) setData.mailingAddress = data.mailingAddress ?? null;
      if (data.phone !== undefined) setData.phone = data.phone ?? null;
      if (data.email !== undefined) setData.email = data.email ?? null;
      if (data.website !== undefined) setData.website = data.website ?? null;
      if (data.priorityTier !== undefined) setData.priorityTier = data.priorityTier;
      if (data.defaultPlantId !== undefined) setData.defaultPlantId = data.defaultPlantId ?? null;
      if (data.salesRepId !== undefined) setData.salesRepId = data.salesRepId ?? null;
      if (data.ytdVolumeYd !== undefined) setData.ytdVolumeYd = String(data.ytdVolumeYd);
      if (data.lifetimeVolumeYd !== undefined) setData.lifetimeVolumeYd = String(data.lifetimeVolumeYd);
      if (data.avgMarginPct !== undefined) setData.avgMarginPct = data.avgMarginPct != null ? String(data.avgMarginPct) : null;
      if (data.avgSiteWaitMin !== undefined) setData.avgSiteWaitMin = data.avgSiteWaitMin != null ? String(data.avgSiteWaitMin) : null;
      if (data.notes !== undefined) setData.notes = data.notes ?? null;
      if (data.metadata !== undefined) setData.metadata = data.metadata ?? null;
      const [row] = await db
        .update(customers)
        .set(setData)
        .where(and(eq(customers.id, customerId), eq(customers.tenantId, tenantId), isNull(customers.deletedAt)))
        .returning();
      return row ? mapCustomer(row) : null;
    },

    async softDelete(customerId, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .update(customers)
        .set({ deletedAt: new Date(), updatedAt: new Date() })
        .where(and(eq(customers.id, customerId), eq(customers.tenantId, tenantId), isNull(customers.deletedAt)))
        .returning();
      if (row) {
        try {
          await retireUnifiedPricesByScope(db, tenantId, "customer", customerId);
        } catch (err) {
          logger.warn("Price cleanup failed for customer delete:", err);
        }
      }
      return !!row;
    },
  };
}
