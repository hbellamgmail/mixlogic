import type { DotComplianceStatus, FleetConfigViewModel, Plant, Truck, TruckCreateInput, TruckUpdateInput, UiTone, Worker } from "@dcop/types";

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

function computeComplianceStatus(expiry: Date | null): DotComplianceStatus {
  if (!expiry) return "unknown";
  const now = new Date();
  const daysUntilExpiry = (new Date(expiry).getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
  if (daysUntilExpiry < 0) return "expired";
  if (daysUntilExpiry < 30) return "expiring_soon";
  return "current";
}

/** PM threshold in miles — TODO: make configurable via tenant operationalDefaults */
const PM_DUE_SOON_MILES = 500;

function computePmStatus(odometer: number | null, nextPmMiles: number | null): { status: "ok" | "due_soon" | "overdue" | "unknown"; remaining: number | null } {
  if (odometer == null || nextPmMiles == null) return { status: "unknown", remaining: null };
  const remaining = nextPmMiles - odometer;
  if (remaining <= 0) return { status: "overdue", remaining };
  if (remaining <= PM_DUE_SOON_MILES) return { status: "due_soon", remaining };
  return { status: "ok", remaining };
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

function mapTruckToViewModel(
  truck: Truck,
  plantLookup: Map<string, Plant>,
  workerLookup: Map<string, Worker>,
): FleetConfigViewModel {
  const homePlant = plantLookup.get(truck.homePlantId);
  const currentPlant = truck.currentPlantId ? plantLookup.get(truck.currentPlantId) : null;
  const driver = truck.driverId ? workerLookup.get(truck.driverId) : null;
  const pm = computePmStatus(truck.odometer, truck.nextPreventiveMaintenanceMiles);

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
    driverName: driver ? `${driver.firstName} ${driver.lastName}` : null,
    vin: truck.vin,
    licensePlate: truck.licensePlate,
    licensePlateState: truck.licensePlateState,
    registrationExpiry: truck.registrationExpiry,
    dotInspectionExpiry: truck.dotInspectionExpiry,
    dotComplianceStatus: computeComplianceStatus(truck.dotInspectionExpiry),
    registrationComplianceStatus: computeComplianceStatus(truck.registrationExpiry),
    insuranceExpiry: truck.insuranceExpiry,
    insuranceComplianceStatus: computeComplianceStatus(truck.insuranceExpiry),
    insuranceCarrier: truck.insuranceCarrier,
    gpsDeviceId: truck.gpsDeviceId,
    gpsProvider: truck.gpsProvider,
    eldDeviceId: truck.eldDeviceId,
    odometer: truck.odometer,
    engineHours: truck.engineHours,
    lastPreventiveMaintenanceDate: truck.lastPreventiveMaintenanceDate,
    nextPreventiveMaintenanceMiles: truck.nextPreventiveMaintenanceMiles,
    pmStatus: pm.status,
    pmRemainingMiles: pm.remaining,
    hourlyOperatingCost: truck.hourlyOperatingCost,
    chassisMake: truck.chassisMake,
    chassisModel: truck.chassisModel,
    chassisYear: truck.chassisYear,
    lastUpdateLabel: formatLastUpdate(truck.updatedAt),
  };
}

export function useFleet() {
  const utils = trpc.useUtils();

  const trucksQuery = trpc.truck.list.useQuery();
  const plantsQuery = trpc.plant.list.useQuery();
  const workersQuery = trpc.worker.list.useQuery();

  const createTruck = trpc.truck.create.useMutation({
    onSuccess: () => utils.truck.list.invalidate(),
  });
  const updateTruckMut = trpc.truck.update.useMutation({
    onSuccess: () => utils.truck.list.invalidate(),
  });
  const deleteTruckMut = trpc.truck.delete.useMutation({
    onSuccess: () => utils.truck.list.invalidate(),
  });

  // Build plant lookup for homePlantName / currentPlantName
  const plantLookup = new Map<string, Plant>();
  for (const plant of plantsQuery.data ?? []) {
    plantLookup.set(plant.id, plant);
  }

  // Build worker lookup for driverName resolution
  const workerLookup = new Map<string, Worker>();
  for (const worker of workersQuery.data ?? []) {
    workerLookup.set(worker.id, worker);
  }

  // Active drivers for assignment dropdown
  const drivers = (workersQuery.data ?? [])
    .filter((w) => w.workerType === "driver" && w.status === "active")
    .map((w) => ({ id: w.id, name: `${w.firstName} ${w.lastName}` }));

  const trucks: FleetConfigViewModel[] = (trucksQuery.data ?? []).map((truck) =>
    mapTruckToViewModel(truck, plantLookup, workerLookup),
  );

  return {
    trucks,
    plants: plantsQuery.data ?? [],
    drivers,
    isLoading: trucksQuery.isLoading || plantsQuery.isLoading || workersQuery.isLoading,
    error: trucksQuery.error || plantsQuery.error || workersQuery.error,
    addTruck: (input: TruckCreateInput) => createTruck.mutateAsync(input),
    updateTruck: (truckId: string, input: TruckUpdateInput) =>
      updateTruckMut.mutateAsync({ truckId, ...input }),
    deleteTruck: (truckId: string) => deleteTruckMut.mutateAsync({ truckId }),
  };
}
