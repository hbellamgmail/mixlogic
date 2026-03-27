import type {
  DotComplianceStatus, FleetConfigViewModel, TruckCatalogQueryInput,
  TruckCatalogRow, TruckCatalogSummary, TruckCreateInput, TruckUpdateInput, UiTone,
} from "@dcop/types";
import { useMemo } from "react";

import { trpc } from "@/lib/trpc";
import { formatLastUpdate } from "@/lib/format";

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

function mapCatalogRowToViewModel(row: TruckCatalogRow): FleetConfigViewModel {
  const currentPlantName = null; // Not joined in catalog query — config-only field
  const pm = computePmStatus(row.odometer, row.nextPreventiveMaintenanceMiles);

  return {
    id: row.id,
    truckNumber: row.truckNumber,
    name: row.name,
    externalId: row.externalId,
    truckType: row.truckType,
    truckTypeLabel: truckTypeLabels[row.truckType] ?? row.truckType,
    drumCapacityYd: row.drumCapacityYd,
    chassisLabel: computeChassisLabel(row.chassisMake, row.chassisModel, row.chassisYear),
    axleCount: row.axleCount,
    gvwrLbs: row.gvwrLbs,
    tareLbs: row.tareLbs,
    transmissionType: row.transmissionType,
    fuelType: row.fuelType,
    status: row.status,
    statusTone: statusToneMap[row.status] ?? "neutral",
    homePlantId: row.homePlantId,
    homePlantName: row.homePlantName,
    currentPlantId: row.currentPlantId,
    currentPlantName,
    assignmentType: row.assignmentType,
    ownershipType: row.ownershipType,
    driverId: row.driverId,
    driverName: row.driverName,
    vin: row.vin,
    licensePlate: row.licensePlate,
    licensePlateState: row.licensePlateState,
    registrationExpiry: row.registrationExpiry,
    dotInspectionExpiry: row.dotInspectionExpiry,
    dotComplianceStatus: computeComplianceStatus(row.dotInspectionExpiry),
    registrationComplianceStatus: computeComplianceStatus(row.registrationExpiry),
    insuranceExpiry: row.insuranceExpiry,
    insuranceComplianceStatus: computeComplianceStatus(row.insuranceExpiry),
    insuranceCarrier: row.insuranceCarrier,
    gpsDeviceId: row.gpsDeviceId,
    gpsProvider: row.gpsProvider,
    eldDeviceId: row.eldDeviceId,
    odometer: row.odometer,
    engineHours: row.engineHours,
    lastPreventiveMaintenanceDate: row.lastPreventiveMaintenanceDate,
    nextPreventiveMaintenanceMiles: row.nextPreventiveMaintenanceMiles,
    pmStatus: pm.status,
    pmRemainingMiles: pm.remaining,
    hourlyOperatingCost: row.hourlyOperatingCost,
    chassisMake: row.chassisMake,
    chassisModel: row.chassisModel,
    chassisYear: row.chassisYear,
    lastUpdateLabel: formatLastUpdate(row.updatedAt),
  };
}

const REF_STALE_TIME = 5 * 60 * 1000; // 5 min for reference data

const EMPTY_SUMMARY: TruckCatalogSummary = {
  total: 0, active: 0, down: 0,
  dotWarnings: 0, regWarnings: 0, insWarnings: 0, pmWarnings: 0,
};

export function useFleet(catalogInput: TruckCatalogQueryInput) {
  const utils = trpc.useUtils();

  // Server-side paginated catalog query
  const catalogQuery = trpc.truck.listCatalog.useQuery(catalogInput, {
    placeholderData: (previousData) => previousData,
  });

  // Server-side summary for metric cards
  const summaryQuery = trpc.truck.summary.useQuery();

  // Reference data for form dropdowns
  const plantsQuery = trpc.plant.list.useQuery(undefined, { staleTime: REF_STALE_TIME });
  const workersQuery = trpc.worker.list.useQuery(undefined, { staleTime: REF_STALE_TIME });

  const createTruck = trpc.truck.create.useMutation({
    onSuccess: () => {
      utils.truck.list.invalidate();
      utils.truck.listCatalog.invalidate();
      utils.truck.summary.invalidate();
    },
  });
  const updateTruckMut = trpc.truck.update.useMutation({
    onSuccess: () => {
      utils.truck.list.invalidate();
      utils.truck.listCatalog.invalidate();
      utils.truck.summary.invalidate();
    },
  });
  const deleteTruckMut = trpc.truck.delete.useMutation({
    onSuccess: () => {
      utils.truck.list.invalidate();
      utils.truck.listCatalog.invalidate();
      utils.truck.summary.invalidate();
    },
  });

  // Paginated items from server
  const trucks: FleetConfigViewModel[] = useMemo(
    () => (catalogQuery.data?.items ?? []).map(mapCatalogRowToViewModel),
    [catalogQuery.data?.items],
  );

  // Active drivers for assignment dropdown
  const drivers = useMemo(
    () => (workersQuery.data ?? [])
      .filter((w) => w.workerType === "driver" && w.status === "active")
      .map((w) => ({ id: w.id, name: `${w.firstName} ${w.lastName}` })),
    [workersQuery.data],
  );

  return {
    // Paginated trucks
    trucks,
    // Summary for metric cards
    summary: summaryQuery.data ?? EMPTY_SUMMARY,
    // Pagination metadata
    page: catalogQuery.data?.page ?? catalogInput.page,
    pageSize: catalogQuery.data?.pageSize ?? catalogInput.pageSize,
    totalItems: catalogQuery.data?.totalItems ?? 0,
    totalPages: catalogQuery.data?.totalPages ?? 1,
    hasPrevious: catalogQuery.data?.hasPrevious ?? false,
    hasNext: catalogQuery.data?.hasNext ?? false,
    isFetching: catalogQuery.isFetching,
    // Reference data for forms
    plants: plantsQuery.data ?? [],
    drivers,
    // Loading / error
    isLoading: catalogQuery.isLoading || summaryQuery.isLoading,
    error: catalogQuery.error ?? summaryQuery.error,
    // Mutations
    addTruck: (input: TruckCreateInput) => createTruck.mutateAsync(input),
    updateTruck: (truckId: string, input: TruckUpdateInput) =>
      updateTruckMut.mutateAsync({ truckId, ...input }),
    deleteTruck: (truckId: string) => deleteTruckMut.mutateAsync({ truckId }),
  };
}
