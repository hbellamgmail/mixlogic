import { and, asc, count, eq, gt, inArray, isNull, or, sql } from "drizzle-orm";

import type { Truck, TruckCatalogQueryInput, TruckCatalogPage, TruckCatalogSummary, TruckCreateInput, TruckUpdateInput } from "@dcop/types";
import { FLEET_PM_DUE_SOON_MILES } from "@dcop/types";

import { requireDatabase, type DatabaseClients } from "../client";
import { plants, trucks, workers } from "../schema";
import { mapTruck, type ListOptions } from "./mappers";

export interface TruckLiveStatusUpdate {
  status?: string;
  currentTicketId?: string | null;
  drumLoadedYd?: number;
  drumTimeMin?: number;
  driverId?: string | null;
  driverHoursRemaining?: number;
  lastDispatchUpdate?: Date;
}

export interface FleetConfigRepository {
  getById(truckId: string, tenantId: string): Promise<Truck | null>;
  listByTenant(tenantId: string, options?: ListOptions): Promise<Truck[]>;
  listByPlant(plantId: string): Promise<Truck[]>;
  create(id: string, tenantId: string, data: TruckCreateInput): Promise<Truck>;
  update(truckId: string, tenantId: string, data: TruckUpdateInput): Promise<Truck | null>;
  updateLiveStatus(truckId: string, tenantId: string, data: TruckLiveStatusUpdate): Promise<Truck | null>;
  softDelete(truckId: string, tenantId: string): Promise<boolean>;
  listCatalogPage(tenantId: string, input: TruckCatalogQueryInput): Promise<TruckCatalogPage>;
  getCatalogSummary(tenantId: string): Promise<TruckCatalogSummary>;
}

export function createFleetConfigRepository(clients: DatabaseClients): FleetConfigRepository {
  return {
    async getById(truckId, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .select()
        .from(trucks)
        .where(and(eq(trucks.id, truckId), eq(trucks.tenantId, tenantId), isNull(trucks.deletedAt)))
        .limit(1);
      return row ? mapTruck(row) : null;
    },

    async listByTenant(tenantId, options) {
      const db = requireDatabase(clients);
      const conditions = [eq(trucks.tenantId, tenantId), isNull(trucks.deletedAt)];
      if (options?.cursor) conditions.push(gt(trucks.id, options.cursor));
      let query = db
        .select()
        .from(trucks)
        .where(and(...conditions))
        .orderBy(asc(trucks.truckNumber), asc(trucks.name));
      if (options?.limit) query = query.limit(options.limit + 1) as typeof query;
      const rows = await query;
      return rows.map(mapTruck);
    },

    async listByPlant(plantId) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(trucks)
        .where(and(eq(trucks.homePlantId, plantId), isNull(trucks.deletedAt)))
        .orderBy(asc(trucks.truckNumber));
      return rows.map(mapTruck);
    },

    async create(id, tenantId, data) {
      const db = requireDatabase(clients);
      const [row] = await db
        .insert(trucks)
        .values({
          id,
          tenantId,
          // Identity
          name: data.name,
          externalId: data.externalId ?? null,
          truckNumber: data.truckNumber,
          status: data.status,
          // Vehicle specs
          truckType: data.truckType,
          drumCapacityYd: data.drumCapacityYd,
          chassisMake: data.chassisMake ?? null,
          chassisModel: data.chassisModel ?? null,
          chassisYear: data.chassisYear ?? null,
          axleCount: data.axleCount ?? null,
          gvwrLbs: data.gvwrLbs ?? null,
          tareLbs: data.tareLbs ?? null,
          transmissionType: data.transmissionType ?? null,
          fuelType: data.fuelType ?? null,
          // Registration
          vin: data.vin ?? null,
          licensePlate: data.licensePlate ?? null,
          licensePlateState: data.licensePlateState ?? null,
          registrationExpiry: data.registrationExpiry ?? null,
          // Assignment
          homePlantId: data.homePlantId,
          driverId: data.driverId ?? null,
          assignmentType: data.assignmentType ?? "dedicated",
          currentPlantId: data.currentPlantId ?? null,
          ownershipType: data.ownershipType ?? "owned",
          // Telematics
          gpsDeviceId: data.gpsDeviceId ?? null,
          gpsProvider: data.gpsProvider ?? null,
          eldDeviceId: data.eldDeviceId ?? null,
          // Compliance
          dotInspectionExpiry: data.dotInspectionExpiry ?? null,
          insuranceExpiry: data.insuranceExpiry ?? null,
          insuranceCarrier: data.insuranceCarrier ?? null,
          // Maintenance
          lastPreventiveMaintenanceDate: data.lastPreventiveMaintenanceDate ?? null,
          nextPreventiveMaintenanceMiles: data.nextPreventiveMaintenanceMiles ?? null,
          odometer: data.odometer ?? null,
          engineHours: data.engineHours ?? null,
          // Financial
          hourlyOperatingCost: data.hourlyOperatingCost ?? null,
          // Operational fields default to zero for new config entries
          lat: 0,
          lng: 0,
          speed: 0,
          heading: 0,
          drumLoadedYd: 0,
          drumTimeMin: 0,
          driverHoursRemaining: 0,
          currentTicketId: null,
          lastGpsUpdate: new Date(),
          lastDispatchUpdate: new Date(),
        })
        .returning();
      return mapTruck(row);
    },

    async update(truckId, tenantId, data) {
      const db = requireDatabase(clients);
      const [row] = await db
        .update(trucks)
        .set({ ...data, updatedAt: new Date() })
        .where(and(eq(trucks.id, truckId), eq(trucks.tenantId, tenantId), isNull(trucks.deletedAt)))
        .returning();
      return row ? mapTruck(row) : null;
    },

    async updateLiveStatus(truckId, tenantId, data) {
      const db = requireDatabase(clients);
      const setData: Record<string, unknown> = { updatedAt: new Date() };
      if (data.status !== undefined) setData.status = data.status;
      if (data.currentTicketId !== undefined) setData.currentTicketId = data.currentTicketId;
      if (data.drumLoadedYd !== undefined) setData.drumLoadedYd = data.drumLoadedYd;
      if (data.drumTimeMin !== undefined) setData.drumTimeMin = data.drumTimeMin;
      if (data.driverId !== undefined) setData.driverId = data.driverId;
      if (data.driverHoursRemaining !== undefined) setData.driverHoursRemaining = data.driverHoursRemaining;
      if (data.lastDispatchUpdate !== undefined) setData.lastDispatchUpdate = data.lastDispatchUpdate;
      const [row] = await db
        .update(trucks)
        .set(setData)
        .where(and(eq(trucks.id, truckId), eq(trucks.tenantId, tenantId), isNull(trucks.deletedAt)))
        .returning();
      return row ? mapTruck(row) : null;
    },

    async softDelete(truckId, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .update(trucks)
        .set({ deletedAt: new Date(), updatedAt: new Date() })
        .where(and(eq(trucks.id, truckId), eq(trucks.tenantId, tenantId), isNull(trucks.deletedAt)))
        .returning();
      return !!row;
    },

    async listCatalogPage(tenantId, input) {
      const db = requireDatabase(clients);
      const page = Math.max(input.page, 1);
      const pageSize = input.pageSize;

      // Build conditions
      const conditions = [eq(trucks.tenantId, tenantId), isNull(trucks.deletedAt)];
      if (input.statuses?.length) {
        conditions.push(inArray(trucks.status, input.statuses));
      }
      if (input.truckTypes?.length) {
        conditions.push(inArray(trucks.truckType, input.truckTypes));
      }
      if (input.search) {
        const pattern = `%${escapeLikeQuery(input.search.toLowerCase())}%`;
        conditions.push(
          or(
            sql`lower(${trucks.truckNumber}) like ${pattern} escape '\\'`,
            sql`lower(${trucks.name}) like ${pattern} escape '\\'`,
            sql`lower(coalesce(${trucks.vin}, '')) like ${pattern} escape '\\'`,
            sql`lower(coalesce(${trucks.externalId}, '')) like ${pattern} escape '\\'`,
          )!,
        );
      }

      // Count total
      const [countRow] = await db
        .select({ value: count() })
        .from(trucks)
        .where(and(...conditions));
      const totalItems = Number(countRow?.value ?? 0);
      const totalPages = Math.max(Math.ceil(totalItems / pageSize), 1);
      const currentPage = Math.min(page, totalPages);
      const offset = (currentPage - 1) * pageSize;

      // Fetch page with plant name and driver name joins
      const rows = await db
        .select({
          truck: trucks,
          homePlantName: plants.name,
          driverFirstName: workers.firstName,
          driverLastName: workers.lastName,
        })
        .from(trucks)
        .leftJoin(plants, eq(trucks.homePlantId, plants.id))
        .leftJoin(workers, eq(trucks.driverId, workers.id))
        .where(and(...conditions))
        .orderBy(asc(trucks.truckNumber), asc(trucks.id))
        .limit(pageSize)
        .offset(offset);

      const items = rows.map((row) => ({
        ...mapTruck(row.truck),
        homePlantName: row.homePlantName ?? "Unknown",
        driverName: row.driverFirstName && row.driverLastName
          ? `${row.driverFirstName} ${row.driverLastName}`
          : null,
      }));

      return {
        items,
        page: currentPage,
        pageSize,
        totalItems,
        totalPages,
        hasPrevious: currentPage > 1,
        hasNext: currentPage < totalPages,
      };
    },

    async getCatalogSummary(tenantId) {
      const db = requireDatabase(clients);
      const now = new Date();
      const thirtyDaysFromNow = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
      const pmThreshold = FLEET_PM_DUE_SOON_MILES;

      const [row] = await db
        .select({
          total: count(),
          active: sql<number>`count(*) filter (where ${trucks.status} in ('en_route', 'loading', 'at_site', 'at_plant', 'returning'))`,
          down: sql<number>`count(*) filter (where ${trucks.status} = 'down')`,
          dotWarnings: sql<number>`count(*) filter (where ${trucks.dotInspectionExpiry} is not null and ${trucks.dotInspectionExpiry} < ${thirtyDaysFromNow})`,
          regWarnings: sql<number>`count(*) filter (where ${trucks.registrationExpiry} is not null and ${trucks.registrationExpiry} < ${thirtyDaysFromNow})`,
          insWarnings: sql<number>`count(*) filter (where ${trucks.insuranceExpiry} is not null and ${trucks.insuranceExpiry} < ${thirtyDaysFromNow})`,
          pmWarnings: sql<number>`count(*) filter (where ${trucks.nextPreventiveMaintenanceMiles} is not null and ${trucks.odometer} is not null and ${trucks.nextPreventiveMaintenanceMiles} - ${trucks.odometer} <= ${pmThreshold})`,
        })
        .from(trucks)
        .where(and(eq(trucks.tenantId, tenantId), isNull(trucks.deletedAt)));

      return {
        total: Number(row?.total ?? 0),
        active: Number(row?.active ?? 0),
        down: Number(row?.down ?? 0),
        dotWarnings: Number(row?.dotWarnings ?? 0),
        regWarnings: Number(row?.regWarnings ?? 0),
        insWarnings: Number(row?.insWarnings ?? 0),
        pmWarnings: Number(row?.pmWarnings ?? 0),
      };
    },
  };
}

function escapeLikeQuery(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}
