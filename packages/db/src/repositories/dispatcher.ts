import { and, asc, desc, eq, gte, lt } from "drizzle-orm";
import { DateTime } from "luxon";

import type { CopilotSuggestion, Plant, Ticket, Truck } from "@dcop/types";

import { copilotSuggestions, plants, tenants, tickets, trucks } from "../schema";
import { requireDatabase, type DatabaseClients } from "../client";

function getTenantTimezoneBounds(now: Date, timezone: string) {
  const zonedNow = DateTime.fromJSDate(now, { zone: timezone });
  const start = zonedNow.startOf("day").toUTC().toJSDate();
  const end = zonedNow.plus({ days: 1 }).startOf("day").toUTC().toJSDate();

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

function mapTruck(row: typeof trucks.$inferSelect): Truck {
  return {
    id: row.id,
    tenantId: row.tenantId,
    externalId: row.externalId,
    name: row.name,
    truckNumber: row.truckNumber,
    lat: row.lat,
    lng: row.lng,
    speed: row.speed,
    heading: row.heading,
    status: row.status as Truck["status"],
    currentTicketId: row.currentTicketId,
    drumLoadedYd: row.drumLoadedYd,
    drumTimeMin: row.drumTimeMin,
    driverId: row.driverId,
    driverHoursRemaining: row.driverHoursRemaining,
    lastGpsUpdate: row.lastGpsUpdate,
    lastDispatchUpdate: row.lastDispatchUpdate,
    vin: row.vin,
    licensePlate: row.licensePlate,
    licensePlateState: row.licensePlateState,
    registrationExpiry: row.registrationExpiry,
    truckType: row.truckType as Truck["truckType"],
    chassisMake: row.chassisMake,
    chassisModel: row.chassisModel,
    chassisYear: row.chassisYear,
    drumCapacityYd: row.drumCapacityYd,
    axleCount: row.axleCount,
    gvwrLbs: row.gvwrLbs,
    tareLbs: row.tareLbs,
    transmissionType: row.transmissionType as Truck["transmissionType"],
    fuelType: row.fuelType as Truck["fuelType"],
    homePlantId: row.homePlantId,
    assignmentType: row.assignmentType as Truck["assignmentType"],
    currentPlantId: row.currentPlantId,
    ownershipType: row.ownershipType as Truck["ownershipType"],
    gpsDeviceId: row.gpsDeviceId,
    gpsProvider: row.gpsProvider,
    eldDeviceId: row.eldDeviceId,
    dotInspectionExpiry: row.dotInspectionExpiry,
    insuranceExpiry: row.insuranceExpiry,
    insuranceCarrier: row.insuranceCarrier,
    lastPreventiveMaintenanceDate: row.lastPreventiveMaintenanceDate,
    nextPreventiveMaintenanceMiles: row.nextPreventiveMaintenanceMiles,
    odometer: row.odometer,
    engineHours: row.engineHours,
    hourlyOperatingCost: row.hourlyOperatingCost,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
  };
}

function mapPlant(row: typeof plants.$inferSelect): Plant {
  return {
    id: row.id,
    tenantId: row.tenantId,
    externalId: row.externalId,
    name: row.name,
    lat: row.lat,
    lng: row.lng,
    status: row.status as Plant["status"],
    cementSiloPct: row.cementSiloPct,
    aggBinLevels: row.aggBinLevels,
    batchQueueCount: row.batchQueueCount,
    currentBatchTicketId: row.currentBatchTicketId,
    avgBatchCycleMin: row.avgBatchCycleMin,
    trucksOnYard: row.trucksOnYard,
    lastUpdate: row.lastUpdate,
    areaId: row.areaId,
    address: row.address,
    phone: row.phone,
    operatingHoursStart: row.operatingHoursStart,
    operatingHoursEnd: row.operatingHoursEnd,
    batchLaneCount: row.batchLaneCount,
    maxDailyCapacityYd: row.maxDailyCapacityYd,
    timezone: row.timezone,
    plantManagerUserId: row.plantManagerUserId,
    batchPanelIp: row.batchPanelIp,
    batchPanelPort: row.batchPanelPort,
    batchPanelProtocol: row.batchPanelProtocol as Plant["batchPanelProtocol"],
    batchPanelVendor: row.batchPanelVendor,
    batchPanelEnabled: row.batchPanelEnabled,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
  };
}

function mapTicket(row: typeof tickets.$inferSelect): Ticket {
  return {
    id: row.id,
    tenantId: row.tenantId,
    externalId: row.externalId,
    orderId: row.orderId,
    customerId: row.customerId,
    plantId: row.plantId,
    truckId: row.truckId,
    mixId: row.mixId,
    quantityYd: row.quantityYd,
    status: row.status as Ticket["status"],
    scheduledTime: row.scheduledTime,
    batchStartTime: row.batchStartTime,
    batchEndTime: row.batchEndTime,
    departPlantTime: row.departPlantTime,
    arriveAtSiteTime: row.arriveAtSiteTime,
    startPourTime: row.startPourTime,
    endPourTime: row.endPourTime,
    departSiteTime: row.departSiteTime,
    returnPlantTime: row.returnPlantTime,
    actualWeights: row.actualWeights,
    waterAdded: row.waterAdded,
    slump: row.slump,
    createdBy: row.createdBy as Ticket["createdBy"],
    copilotReasoning: row.copilotReasoning,
    copilotConfidence: row.copilotConfidence,
    dispatcherOverride: row.dispatcherOverride,
    overrideDetails: row.overrideDetails,
    predictedEtaToSite: row.predictedEtaToSite,
    predictedDrumTime: row.predictedDrumTime,
    predictedWaitAtSite: row.predictedWaitAtSite,
    predictedRoundTrip: row.predictedRoundTrip,
  };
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

export interface DispatcherRepository {
  listTodayTickets(tenantId: string, now?: Date): Promise<Ticket[]>;
  getTicketById(tenantId: string, ticketId: string): Promise<Ticket | null>;
  listLiveTrucks(tenantId: string): Promise<Truck[]>;
  listPlantStatus(tenantId: string): Promise<Plant[]>;
  listPendingSuggestions(tenantId: string): Promise<CopilotSuggestion[]>;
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
        .where(eq(trucks.tenantId, tenantId))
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
