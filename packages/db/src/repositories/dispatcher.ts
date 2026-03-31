import { and, asc, desc, eq, gte, isNull, lt, sql } from "drizzle-orm";
import { DateTime } from "luxon";

import type { CopilotSuggestion, Plant, Ticket, Truck } from "@dcop/types";

import { copilotSuggestions, plants, tenants, tickets, trucks } from "../schema";
import { requireDatabase, type DatabaseClients } from "../client";
import { mapPlant, mapTicket, mapTruck } from "./mappers";

function getTenantTimezoneBounds(now: Date, timezone: string) {
  const day = DateTime.fromJSDate(now, { zone: timezone }).toFormat("yyyy-MM-dd");
  return getTenantTimezoneBoundsForRange(day, day, timezone);
}

export function getTenantTimezoneBoundsForRange(startDate: string, endDate: string, timezone: string) {
  const start = DateTime.fromISO(startDate, { zone: timezone }).startOf("day").toUTC().toJSDate();
  const end = DateTime.fromISO(endDate, { zone: timezone })
    .plus({ days: 1 })
    .startOf("day")
    .toUTC()
    .toJSDate();

  return { start, end };
}

async function getTenantTimezone(clients: DatabaseClients, tenantId: string) {
  const db = requireDatabase(clients);
  const [tenant] = await db
    .select({
      timezone: tenants.timezone,
    })
    .from(tenants)
    .where(eq(tenants.id, tenantId))
    .limit(1);

  return tenant?.timezone ?? "UTC";
}

function mapSuggestion(row: typeof copilotSuggestions.$inferSelect): CopilotSuggestion {
  return {
    id: row.id,
    tenantId: row.tenantId,
    timestamp: row.timestamp,
    type: row.type as CopilotSuggestion["type"],
    severity: row.severity as CopilotSuggestion["severity"],
    title: row.title,
    description: row.description,
    reasoning: row.reasoning,
    confidence: row.confidence,
    suggestedAction: row.suggestedAction,
    relatedEntities: row.relatedEntities,
    dispatcherResponse: row.dispatcherResponse as CopilotSuggestion["dispatcherResponse"],
    dispatcherModification: row.dispatcherModification,
    respondedAt: row.respondedAt,
  };
}

function toSuggestionInsert(row: CopilotSuggestion): typeof copilotSuggestions.$inferInsert {
  return {
    id: row.id,
    tenantId: row.tenantId,
    timestamp: row.timestamp,
    type: row.type,
    severity: row.severity,
    title: row.title,
    description: row.description,
    reasoning: row.reasoning,
    confidence: row.confidence,
    suggestedAction: row.suggestedAction,
    relatedEntities: row.relatedEntities,
    dispatcherResponse: row.dispatcherResponse,
    dispatcherModification: row.dispatcherModification,
    respondedAt: row.respondedAt,
  };
}

export interface DispatcherRepository {
  listTodayTickets(tenantId: string, now?: Date): Promise<Ticket[]>;
  listTicketsByDateRange(tenantId: string, startDate: string, endDate: string): Promise<Ticket[]>;
  getTicketById(tenantId: string, ticketId: string): Promise<Ticket | null>;
  listLiveTrucks(tenantId: string): Promise<Truck[]>;
  listPlantStatus(tenantId: string): Promise<Plant[]>;
  listPendingSuggestions(tenantId: string): Promise<CopilotSuggestion[]>;
  listRecentSuggestions(tenantId: string, limit?: number): Promise<CopilotSuggestion[]>;
  replaceScheduleSuggestionsForDate(
    tenantId: string,
    planningDate: string,
    suggestions: CopilotSuggestion[],
  ): Promise<CopilotSuggestion[]>;
  respondToSuggestion(args: {
    tenantId: string;
    suggestionId: string;
    response: "accepted" | "modified" | "ignored";
    modification?: string;
  }): Promise<CopilotSuggestion | null>;
}

export function createDispatcherRepository(clients: DatabaseClients): DispatcherRepository {
  return {
    async listTodayTickets(tenantId, now = new Date()) {
      const db = requireDatabase(clients);
      const timezone = await getTenantTimezone(clients, tenantId);
      const { start, end } = getTenantTimezoneBounds(now, timezone);

      const rows = await db
        .select()
        .from(tickets)
        .where(
          and(
            eq(tickets.tenantId, tenantId),
            gte(tickets.scheduledTime, start),
            lt(tickets.scheduledTime, end),
            isNull(tickets.deletedAt),
          ),
        )
        .orderBy(asc(tickets.scheduledTime));

      return rows.map(mapTicket);
    },

    async listTicketsByDateRange(tenantId, startDate, endDate) {
      const db = requireDatabase(clients);
      const timezone = await getTenantTimezone(clients, tenantId);
      const { start, end } = getTenantTimezoneBoundsForRange(startDate, endDate, timezone);

      const rows = await db
        .select()
        .from(tickets)
        .where(
          and(
            eq(tickets.tenantId, tenantId),
            gte(tickets.scheduledTime, start),
            lt(tickets.scheduledTime, end),
            isNull(tickets.deletedAt),
          ),
        )
        .orderBy(asc(tickets.scheduledTime));

      return rows.map(mapTicket);
    },

    async getTicketById(tenantId, ticketId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .select()
        .from(tickets)
        .where(and(eq(tickets.tenantId, tenantId), eq(tickets.id, ticketId)))
        .limit(1);

      return row ? mapTicket(row) : null;
    },

    async listLiveTrucks(tenantId) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(trucks)
        .where(and(eq(trucks.tenantId, tenantId), isNull(trucks.deletedAt)))
        .orderBy(asc(trucks.name));

      return rows.map(mapTruck);
    },

    async listPlantStatus(tenantId) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(plants)
        .where(eq(plants.tenantId, tenantId))
        .orderBy(asc(plants.name));

      return rows.map(mapPlant);
    },

    async listPendingSuggestions(tenantId) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(copilotSuggestions)
        .where(and(eq(copilotSuggestions.tenantId, tenantId), eq(copilotSuggestions.dispatcherResponse, "pending")))
        .orderBy(desc(copilotSuggestions.timestamp));

      return rows.map(mapSuggestion);
    },

    async listRecentSuggestions(tenantId, limit = 50) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(copilotSuggestions)
        .where(eq(copilotSuggestions.tenantId, tenantId))
        .orderBy(desc(copilotSuggestions.timestamp))
        .limit(limit);

      return rows.map(mapSuggestion);
    },

    async replaceScheduleSuggestionsForDate(tenantId, planningDate, suggestions) {
      const db = requireDatabase(clients);

      return db.transaction(async (tx) => {
        await tx
          .delete(copilotSuggestions)
          .where(and(
            eq(copilotSuggestions.tenantId, tenantId),
            eq(copilotSuggestions.type, "schedule_optimization"),
            eq(copilotSuggestions.dispatcherResponse, "pending"),
            sql`${copilotSuggestions.suggestedAction} ->> 'planningDate' = ${planningDate}`,
          ));

        if (suggestions.length === 0) {
          return [];
        }

        const rows = await tx
          .insert(copilotSuggestions)
          .values(suggestions.map(toSuggestionInsert))
          .returning();

        return rows.map(mapSuggestion);
      });
    },

    async respondToSuggestion({ tenantId, suggestionId, response, modification }) {
      const db = requireDatabase(clients);
      const [row] = await db
        .update(copilotSuggestions)
        .set({
          dispatcherResponse: response,
          dispatcherModification: modification ?? null,
          respondedAt: new Date(),
        })
        .where(and(eq(copilotSuggestions.tenantId, tenantId), eq(copilotSuggestions.id, suggestionId)))
        .returning();

      return row ? mapSuggestion(row) : null;
    },
  };
}
