import { and, asc, count, desc, eq, gt, gte, inArray, isNull, lt, sql } from "drizzle-orm";

import type {
  Ticket,
  TicketAdditive,
  TicketAdditiveCreateInput,
  TicketCreateInput,
  TicketExtra,
  TicketExtraCreateInput,
  TicketLine,
  TicketLineCreateInput,
  TicketUpdateInput,
} from "@dcop/types";

import { requireDatabase, type DatabaseClients } from "../client";
import { ticketAdditives, ticketExtras, ticketLines, tickets } from "../schema";
import { mapTicket, mapTicketAdditive, mapTicketExtra, type ListOptions } from "./mappers";
import { insertTicketLineInTx } from "./ticket-line-config";

export interface TicketLineEntry {
  id: string;
  input: TicketLineCreateInput;
}

export interface TicketConfigRepository {
  getById(ticketId: string, tenantId: string): Promise<Ticket | null>;
  listByTenant(tenantId: string, options?: ListOptions): Promise<Ticket[]>;
  listByOrder(orderId: string, tenantId: string): Promise<Ticket[]>;
  listByDriver(driverId: string, tenantId: string): Promise<Ticket[]>;
  listByStatus(tenantId: string, status: string): Promise<Ticket[]>;
  create(id: string, tenantId: string, ticketNumber: string, data: TicketCreateInput): Promise<Ticket>;
  createWithLines(
    id: string,
    tenantId: string,
    ticketNumber: string,
    data: TicketCreateInput,
    lineEntries: TicketLineEntry[],
  ): Promise<{ ticket: Ticket; lines: TicketLine[] }>;
  update(ticketId: string, tenantId: string, data: TicketUpdateInput): Promise<Ticket | null>;
  softDelete(ticketId: string, tenantId: string): Promise<boolean>;

  listScheduledByTruck(truckId: string, tenantId: string): Promise<Ticket[]>;
  listByDriverAndDate(tenantId: string, driverId: string, startOfDay: Date, endOfDay: Date): Promise<Ticket[]>;
  ticketCountsByOrderIds(tenantId: string, orderIds: string[]): Promise<Record<string, number>>;

  // Join table operations
  listExtras(ticketId: string): Promise<TicketExtra[]>;
  addExtra(id: string, data: TicketExtraCreateInput): Promise<TicketExtra>;
  removeExtra(ticketExtraId: string): Promise<boolean>;
  listAdditives(ticketId: string): Promise<TicketAdditive[]>;
  addAdditive(id: string, data: TicketAdditiveCreateInput): Promise<TicketAdditive>;
  removeAdditive(ticketAdditiveId: string): Promise<boolean>;
}

export function createTicketConfigRepository(clients: DatabaseClients): TicketConfigRepository {
  return {
    async getById(ticketId, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .select()
        .from(tickets)
        .where(and(eq(tickets.id, ticketId), eq(tickets.tenantId, tenantId), isNull(tickets.deletedAt)))
        .limit(1);
      return row ? mapTicket(row) : null;
    },

    async listByTenant(tenantId, options) {
      const db = requireDatabase(clients);
      const conditions = [eq(tickets.tenantId, tenantId), isNull(tickets.deletedAt)];
      if (options?.cursor) conditions.push(gt(tickets.id, options.cursor));
      let query = db
        .select()
        .from(tickets)
        .where(and(...conditions))
        .orderBy(desc(tickets.scheduledTime));
      if (options?.limit) query = query.limit(options.limit + 1) as typeof query;
      const rows = await query;
      return rows.map(mapTicket);
    },

    async listByOrder(orderId, tenantId) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(tickets)
        .where(and(eq(tickets.orderId, orderId), eq(tickets.tenantId, tenantId), isNull(tickets.deletedAt)))
        .orderBy(asc(tickets.scheduledTime));
      return rows.map(mapTicket);
    },

    async listByDriver(driverId, tenantId) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(tickets)
        .where(and(eq(tickets.driverId, driverId), eq(tickets.tenantId, tenantId), isNull(tickets.deletedAt)))
        .orderBy(desc(tickets.scheduledTime));
      return rows.map(mapTicket);
    },

    async listByStatus(tenantId, status) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(tickets)
        .where(and(eq(tickets.tenantId, tenantId), eq(tickets.status, status), isNull(tickets.deletedAt)))
        .orderBy(desc(tickets.scheduledTime));
      return rows.map(mapTicket);
    },

    async create(id, tenantId, ticketNumber, data) {
      if (!data.mixId) {
        throw new Error("ticket.create requires a resolved mixId (router derives it from the order's primary line if not supplied).");
      }
      const db = requireDatabase(clients);
      const [row] = await db
        .insert(tickets)
        .values({
          id,
          tenantId,
          externalId: data.externalId ?? id,
          ticketNumber,
          orderId: data.orderId,
          customerId: data.customerId,
          projectId: data.projectId ?? null,
          plantId: data.plantId,
          truckId: data.truckId ?? null,
          driverId: data.driverId ?? null,
          mixId: data.mixId,
          plantMixId: data.plantMixId ?? null,
          loadNumber: data.loadNumber ?? null,
          totalLoads: data.totalLoads ?? null,
          quantityYd: data.quantityYd,
          quantityOrdered: data.quantityOrdered ?? null,
          quantityUnit: data.quantityUnit ?? "yd",
          status: data.status ?? "scheduled",
          billingStatus: data.billingStatus ?? "unbilled",
          outcomeType: data.outcomeType ?? null,
          responsibility: data.responsibility ?? "none",
          scheduledTime: data.scheduledTime,
          timeLimitForDischarge: data.timeLimitForDischarge ?? null,
          createdBy: data.createdBy ?? "manual",
          copilotReasoning: data.copilotReasoning ?? null,
          copilotConfidence: data.copilotConfidence ?? null,
          dispatcherOverride: data.dispatcherOverride ?? false,
          overrideDetails: data.overrideDetails ?? null,
          predictedEtaToSite: data.predictedEtaToSite ?? null,
          predictedDrumTime: data.predictedDrumTime ?? null,
          predictedWaitAtSite: data.predictedWaitAtSite ?? null,
          predictedRoundTrip: data.predictedRoundTrip ?? null,
          notes: data.notes ?? null,
        })
        .returning();
      return mapTicket(row);
    },

    async createWithLines(id, tenantId, ticketNumber, data, lineEntries) {
      const mixId = data.mixId;
      if (!mixId) {
        throw new Error("ticket.createWithLines requires a resolved mixId.");
      }
      if (lineEntries.length === 0) {
        throw new Error("ticket.createWithLines requires at least one ticket line.");
      }

      const db = requireDatabase(clients);
      return db.transaction(async (tx) => {
        const [ticketRow] = await tx
          .insert(tickets)
          .values({
            id,
            tenantId,
            externalId: data.externalId ?? id,
            ticketNumber,
            orderId: data.orderId,
            customerId: data.customerId,
            projectId: data.projectId ?? null,
            plantId: data.plantId,
            truckId: data.truckId ?? null,
            driverId: data.driverId ?? null,
            mixId,
            plantMixId: data.plantMixId ?? null,
            loadNumber: data.loadNumber ?? null,
            totalLoads: data.totalLoads ?? null,
            quantityYd: data.quantityYd,
            quantityOrdered: data.quantityOrdered ?? null,
            quantityUnit: data.quantityUnit ?? "yd",
            status: data.status ?? "scheduled",
            billingStatus: data.billingStatus ?? "unbilled",
            outcomeType: data.outcomeType ?? null,
            responsibility: data.responsibility ?? "none",
            scheduledTime: data.scheduledTime,
            timeLimitForDischarge: data.timeLimitForDischarge ?? null,
            createdBy: data.createdBy ?? "manual",
            copilotReasoning: data.copilotReasoning ?? null,
            copilotConfidence: data.copilotConfidence ?? null,
            dispatcherOverride: data.dispatcherOverride ?? false,
            overrideDetails: data.overrideDetails ?? null,
            predictedEtaToSite: data.predictedEtaToSite ?? null,
            predictedDrumTime: data.predictedDrumTime ?? null,
            predictedWaitAtSite: data.predictedWaitAtSite ?? null,
            predictedRoundTrip: data.predictedRoundTrip ?? null,
            notes: data.notes ?? null,
          })
          .returning();

        const lines: TicketLine[] = [];
        for (let index = 0; index < lineEntries.length; index++) {
          const entry = lineEntries[index]!;
          lines.push(await insertTicketLineInTx(tx, {
            id: entry.id,
            tenantId,
            ticketId: id,
            lineNo: index + 1,
            input: entry.input,
          }));
        }

        return { ticket: mapTicket(ticketRow), lines };
      });
    },

    async update(ticketId, tenantId, data) {
      const db = requireDatabase(clients);
      const setData: Record<string, unknown> = { updatedAt: new Date() };

      // Map all updateable fields
      const directFields = [
        "externalId", "ticketNumber", "orderId", "customerId", "projectId",
        "plantId", "truckId", "driverId", "mixId", "plantMixId",
        "loadNumber", "totalLoads", "quantityYd", "quantityOrdered",
        "quantityBatched", "quantityDischarged", "quantityReturned",
        "fulfilledQuantityYd",
        "cumulativeDelivered", "quantityUnit", "status", "billingStatus",
        "outcomeType", "responsibility",
        "scheduledTime", "assignedTime", "batchStartTime", "batchEndTime",
        "waterAddedTime", "departPlantTime", "arriveAtSiteTime",
        "startPourTime", "endPourTime", "departSiteTime", "returnPlantTime",
        "waterTotal", "waterWithheld", "maxWaterAllowedAtSite", "waterAddedAtSite",
        "slump", "airContent", "concreteTemperature", "ambientTemperature",
        "unitWeight", "timeLimitForDischarge", "dischargeTimeExceeded",
        "grossWeightLbs", "tareWeightLbs", "netWeightLbs",
        "hmaTemperatureF", "acContentPct",
        "returnReason", "returnNotes", "returnDisposition",
        "voidedAt", "voidedBy", "voidReason",
        "outcomeAt", "outcomeReason", "outcomeNotes", "outcomeBy",
        "customerSignature", "signedByName", "signedAt",
        "waitTimeMin", "isShortLoad", "isOvertime",
        "shortLoadFee", "waitTimeFee", "overtimeSurcharge",
        "createdBy", "copilotReasoning", "copilotConfidence",
        "dispatcherOverride", "overrideDetails",
        "predictedEtaToSite", "predictedDrumTime",
        "predictedWaitAtSite", "predictedRoundTrip", "notes",
      ] as const;

      for (const field of directFields) {
        if ((data as Record<string, unknown>)[field] !== undefined) {
          setData[field] = (data as Record<string, unknown>)[field] ?? null;
        }
      }

      // JSONB fields
      if (data.actualWeights !== undefined) setData.actualWeights = data.actualWeights ?? null;
      if (data.targetWeights !== undefined) setData.targetWeights = data.targetWeights ?? null;

      return db.transaction(async (tx) => {
        const [row] = await tx
          .update(tickets)
          .set(setData)
          .where(and(eq(tickets.id, ticketId), eq(tickets.tenantId, tenantId), isNull(tickets.deletedAt)))
          .returning();

        if (!row) return null;

        const lineSetData: Record<string, unknown> = { updatedAt: new Date() };
        if (data.quantityBatched !== undefined) {
          lineSetData.shippedQty = data.quantityBatched != null ? String(data.quantityBatched) : null;
        }
        if (data.quantityDischarged !== undefined) {
          lineSetData.dischargedQty = data.quantityDischarged != null ? String(data.quantityDischarged) : null;
        }
        if (data.quantityReturned !== undefined) {
          lineSetData.returnedQty = data.quantityReturned != null ? String(data.quantityReturned) : null;
        }
        if (data.fulfilledQuantityYd !== undefined) {
          lineSetData.billableQty = data.fulfilledQuantityYd != null ? String(data.fulfilledQuantityYd) : null;
          lineSetData.amount = data.fulfilledQuantityYd != null
            ? sql`(${ticketLines.unitPrice} * ${String(data.fulfilledQuantityYd)})::numeric(12,2)`
            : null;
        }

        if (Object.keys(lineSetData).length > 1) {
          await tx
            .update(ticketLines)
            .set(lineSetData)
            .where(and(
              eq(ticketLines.ticketId, ticketId),
              eq(ticketLines.tenantId, tenantId),
              eq(ticketLines.lineType, "primary"),
              isNull(ticketLines.deletedAt),
            ));
        }

        return mapTicket(row);
      });
    },

    async softDelete(ticketId, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .update(tickets)
        .set({ deletedAt: new Date(), updatedAt: new Date() })
        .where(and(eq(tickets.id, ticketId), eq(tickets.tenantId, tenantId), isNull(tickets.deletedAt)))
        .returning();
      return !!row;
    },

    async listScheduledByTruck(truckId, tenantId) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(tickets)
        .where(and(
          eq(tickets.truckId, truckId),
          eq(tickets.tenantId, tenantId),
          eq(tickets.status, "scheduled"),
          isNull(tickets.deletedAt),
        ))
        .orderBy(asc(tickets.scheduledTime));
      return rows.map(mapTicket);
    },

    async listByDriverAndDate(tenantId, driverId, startOfDay, endOfDay) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(tickets)
        .where(and(
          eq(tickets.tenantId, tenantId),
          eq(tickets.driverId, driverId),
          gte(tickets.scheduledTime, startOfDay),
          lt(tickets.scheduledTime, endOfDay),
          isNull(tickets.deletedAt),
        ))
        .orderBy(asc(tickets.scheduledTime));
      return rows
        .map(mapTicket)
        .filter((ticket) => ticket.outcomeType !== "cancelled" && !ticket.voidedAt);
    },

    async ticketCountsByOrderIds(tenantId, orderIds) {
      if (orderIds.length === 0) return {};
      const db = requireDatabase(clients);
      const rows = await db
        .select({ orderId: tickets.orderId, count: count() })
        .from(tickets)
        .where(and(
          eq(tickets.tenantId, tenantId),
          inArray(tickets.orderId, orderIds),
          isNull(tickets.deletedAt),
        ))
        .groupBy(tickets.orderId);
      const result: Record<string, number> = {};
      for (const row of rows) result[row.orderId] = row.count;
      return result;
    },

    // -- Join table: Extras --
    async listExtras(ticketId) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(ticketExtras)
        .where(eq(ticketExtras.ticketId, ticketId));
      return rows.map(mapTicketExtra);
    },

    async addExtra(id, data) {
      const db = requireDatabase(clients);
      const [row] = await db
        .insert(ticketExtras)
        .values({
          id,
          ticketId: data.ticketId,
          extraId: data.extraId,
          quantity: data.quantity ?? 1,
          unitPrice: String(data.unitPrice),
          amount: String(data.amount),
          waived: data.waived ?? false,
          waivedBy: data.waivedBy ?? null,
          notes: data.notes ?? null,
        })
        .returning();
      return mapTicketExtra(row);
    },

    async removeExtra(ticketExtraId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .delete(ticketExtras)
        .where(eq(ticketExtras.id, ticketExtraId))
        .returning();
      return !!row;
    },

    // -- Join table: Additives --
    async listAdditives(ticketId) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(ticketAdditives)
        .where(eq(ticketAdditives.ticketId, ticketId));
      return rows.map(mapTicketAdditive);
    },

    async addAdditive(id, data) {
      const db = requireDatabase(clients);
      const [row] = await db
        .insert(ticketAdditives)
        .values({
          id,
          ticketId: data.ticketId,
          additiveId: data.additiveId,
          dosage: data.dosage,
          dosageUom: data.dosageUom,
          notes: data.notes ?? null,
        })
        .returning();
      return mapTicketAdditive(row);
    },

    async removeAdditive(ticketAdditiveId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .delete(ticketAdditives)
        .where(eq(ticketAdditives.id, ticketAdditiveId))
        .returning();
      return !!row;
    },
  };
}
