import { and, asc, eq, isNull } from "drizzle-orm";

import type { Truck, TruckCreateInput, TruckUpdateInput } from "@dcop/types";

import { requireDatabase, type DatabaseClients } from "../client";
import { trucks } from "../schema";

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

export interface FleetConfigRepository {
  getById(truckId: string): Promise<Truck | null>;
  listByTenant(tenantId: string): Promise<Truck[]>;
  listByPlant(plantId: string): Promise<Truck[]>;
  create(id: string, tenantId: string, data: TruckCreateInput): Promise<Truck>;
  update(truckId: string, data: TruckUpdateInput): Promise<Truck | null>;
  softDelete(truckId: string): Promise<boolean>;
}

export function createFleetConfigRepository(clients: DatabaseClients): FleetConfigRepository {
  return {
    async getById(truckId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .select()
        .from(trucks)
        .where(and(eq(trucks.id, truckId), isNull(trucks.deletedAt)))
        .limit(1);
      return row ? mapTruck(row) : null;
    },

    async listByTenant(tenantId) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(trucks)
        .where(and(eq(trucks.tenantId, tenantId), isNull(trucks.deletedAt)))
        .orderBy(asc(trucks.truckNumber), asc(trucks.name));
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
          externalId: data.externalId,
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
          driverId: null,
          driverHoursRemaining: 0,
          currentTicketId: null,
          lastGpsUpdate: new Date(),
          lastDispatchUpdate: new Date(),
        })
        .returning();
      return mapTruck(row);
    },

    async update(truckId, data) {
      const db = requireDatabase(clients);
      // Only include config fields in the update, skip operational fields
      const updateData: Record<string, unknown> = { updatedAt: new Date() };
      if (data.name !== undefined) updateData.name = data.name;
      if (data.externalId !== undefined) updateData.externalId = data.externalId;
      if (data.truckNumber !== undefined) updateData.truckNumber = data.truckNumber;
      if (data.status !== undefined) updateData.status = data.status;
      if (data.truckType !== undefined) updateData.truckType = data.truckType;
      if (data.drumCapacityYd !== undefined) updateData.drumCapacityYd = data.drumCapacityYd;
      if (data.chassisMake !== undefined) updateData.chassisMake = data.chassisMake;
      if (data.chassisModel !== undefined) updateData.chassisModel = data.chassisModel;
      if (data.chassisYear !== undefined) updateData.chassisYear = data.chassisYear;
      if (data.axleCount !== undefined) updateData.axleCount = data.axleCount;
      if (data.gvwrLbs !== undefined) updateData.gvwrLbs = data.gvwrLbs;
      if (data.tareLbs !== undefined) updateData.tareLbs = data.tareLbs;
      if (data.transmissionType !== undefined) updateData.transmissionType = data.transmissionType;
      if (data.fuelType !== undefined) updateData.fuelType = data.fuelType;
      if (data.vin !== undefined) updateData.vin = data.vin;
      if (data.licensePlate !== undefined) updateData.licensePlate = data.licensePlate;
      if (data.licensePlateState !== undefined) updateData.licensePlateState = data.licensePlateState;
      if (data.registrationExpiry !== undefined) updateData.registrationExpiry = data.registrationExpiry;
      if (data.homePlantId !== undefined) updateData.homePlantId = data.homePlantId;
      if (data.assignmentType !== undefined) updateData.assignmentType = data.assignmentType;
      if (data.currentPlantId !== undefined) updateData.currentPlantId = data.currentPlantId;
      if (data.ownershipType !== undefined) updateData.ownershipType = data.ownershipType;
      if (data.gpsDeviceId !== undefined) updateData.gpsDeviceId = data.gpsDeviceId;
      if (data.gpsProvider !== undefined) updateData.gpsProvider = data.gpsProvider;
      if (data.eldDeviceId !== undefined) updateData.eldDeviceId = data.eldDeviceId;
      if (data.dotInspectionExpiry !== undefined) updateData.dotInspectionExpiry = data.dotInspectionExpiry;
      if (data.insuranceExpiry !== undefined) updateData.insuranceExpiry = data.insuranceExpiry;
      if (data.insuranceCarrier !== undefined) updateData.insuranceCarrier = data.insuranceCarrier;
      if (data.lastPreventiveMaintenanceDate !== undefined) updateData.lastPreventiveMaintenanceDate = data.lastPreventiveMaintenanceDate;
      if (data.nextPreventiveMaintenanceMiles !== undefined) updateData.nextPreventiveMaintenanceMiles = data.nextPreventiveMaintenanceMiles;
      if (data.odometer !== undefined) updateData.odometer = data.odometer;
      if (data.engineHours !== undefined) updateData.engineHours = data.engineHours;
      if (data.hourlyOperatingCost !== undefined) updateData.hourlyOperatingCost = data.hourlyOperatingCost;

      const [row] = await db
        .update(trucks)
        .set(updateData)
        .where(and(eq(trucks.id, truckId), isNull(trucks.deletedAt)))
        .returning();
      return row ? mapTruck(row) : null;
    },

    async softDelete(truckId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .update(trucks)
        .set({ deletedAt: new Date(), updatedAt: new Date() })
        .where(and(eq(trucks.id, truckId), isNull(trucks.deletedAt)))
        .returning();
      return !!row;
    },
  };
}
