import type { DotComplianceStatus, FleetConfigViewModel, Plant, Truck, TruckCreateInput, TruckUpdateInput, UiTone } from "@dcop/types";

import { trpc } from "@/lib/trpc";

const truckTypeLabels: Record<string, string> = {
  rear_discharge: "Rear Discharge",
  front_discharge: "Front Discharge",
  volumetric: "Volumetric",
  mini_batch: "Mini Batch",
  pump: "Pump",
  dump: "Dump",
};

const statusToneMap: Record<string, UiTone> = {
  at_plant: "success",
  loading: "warning",
  en_route: "info",
  at_site: "info",
  returning: "info",
  idle: "neutral",
  down: "danger",
};

function computeChassisLabel(make: string | null, model: string | null, year: number | null): string | null {
  if (!make) return null;
  const parts = [year, make, model].filter(Boolean);
  return parts.length > 0 ? parts.join(" ") : null;
}

function computeDotComplianceStatus(expiry: Date | null): DotComplianceStatus {
  if (!expiry) return "expired";
  const now = new Date();
  const daysUntilExpiry = (new Date(expiry).getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
  if (daysUntilExpiry < 0) return "expired";
  if (daysUntilExpiry < 30) return "expiring_soon";
  return "current";
}

function formatLastUpdate(updatedAt: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - new Date(updatedAt).getTime();
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hr ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

function mapTruckToViewModel(truck: Truck, plantLookup: Map<string, Plant>): FleetConfigViewModel {
  const homePlant = plantLookup.get(truck.homePlantId);
  const currentPlant = truck.currentPlantId ? plantLookup.get(truck.currentPlantId) : null;

  return {
    id: truck.id,
    truckNumber: truck.truckNumber,
    name: truck.name,
    externalId: truck.externalId,
    truckType: truck.truckType,
    truckTypeLabel: truckTypeLabels[truck.truckType] ?? truck.truckType,
    drumCapacityYd: truck.drumCapacityYd,
    chassisLabel: computeChassisLabel(truck.chassisMake, truck.chassisModel, truck.chassisYear),
    axleCount: truck.axleCount,
    gvwrLbs: truck.gvwrLbs,
    tareLbs: truck.tareLbs,
    transmissionType: truck.transmissionType,
    fuelType: truck.fuelType,
    status: truck.status,
    statusTone: statusToneMap[truck.status] ?? "neutral",
    homePlantId: truck.homePlantId,
    homePlantName: homePlant?.name ?? "Unknown",
    currentPlantId: truck.currentPlantId,
    currentPlantName: currentPlant?.name ?? null,
    assignmentType: truck.assignmentType,
    ownershipType: truck.ownershipType,
    driverId: truck.driverId,
    driverName: null,
    vin: truck.vin,
    licensePlate: truck.licensePlate,
    licensePlateState: truck.licensePlateState,
    registrationExpiry: truck.registrationExpiry,
    dotInspectionExpiry: truck.dotInspectionExpiry,
    dotComplianceStatus: computeDotComplianceStatus(truck.dotInspectionExpiry),
    insuranceExpiry: truck.insuranceExpiry,
    insuranceCarrier: truck.insuranceCarrier,
    gpsDeviceId: truck.gpsDeviceId,
    gpsProvider: truck.gpsProvider,
    eldDeviceId: truck.eldDeviceId,
    odometer: truck.odometer,
    engineHours: truck.engineHours,
    lastPreventiveMaintenanceDate: truck.lastPreventiveMaintenanceDate,
    nextPreventiveMaintenanceMiles: truck.nextPreventiveMaintenanceMiles,
    hourlyOperatingCost: truck.hourlyOperatingCost,
    chassisMake: truck.chassisMake,
    chassisModel: truck.chassisModel,
    chassisYear: truck.chassisYear,
    lastUpdateLabel: formatLastUpdate(truck.updatedAt),
  };
}

export function useFleet() {
  const utils = trpc.useUtils();

  const trucksQuery = trpc.fleetConfig.list.useQuery();
  const plantsQuery = trpc.plantConfig.list.useQuery();

  const createTruck = trpc.fleetConfig.create.useMutation({
    onSuccess: () => utils.fleetConfig.list.invalidate(),
  });
  const updateTruckMut = trpc.fleetConfig.update.useMutation({
    onSuccess: () => utils.fleetConfig.list.invalidate(),
  });
  const deleteTruckMut = trpc.fleetConfig.delete.useMutation({
    onSuccess: () => utils.fleetConfig.list.invalidate(),
  });

  // Build plant lookup for homePlantName / currentPlantName
  const plantLookup = new Map<string, Plant>();
  for (const plant of plantsQuery.data ?? []) {
    plantLookup.set(plant.id, plant);
  }

  const trucks: FleetConfigViewModel[] = (trucksQuery.data ?? []).map((truck) =>
    mapTruckToViewModel(truck, plantLookup),
  );

  return {
    trucks,
    isLoading: trucksQuery.isLoading,
    error: trucksQuery.error,
    addTruck: (input: TruckCreateInput) => createTruck.mutateAsync(input),
    updateTruck: (truckId: string, input: TruckUpdateInput) =>
      updateTruckMut.mutateAsync({ truckId, ...input }),
    deleteTruck: (truckId: string) => deleteTruckMut.mutateAsync({ truckId }),
  };
}
