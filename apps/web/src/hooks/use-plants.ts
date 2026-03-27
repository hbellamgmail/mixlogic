import type { Area, Plant, PlantCatalogQueryInput, PlantConfigViewModel, PlantCreateInput, PlantUpdateInput } from "@dcop/types";

import { trpc } from "@/lib/trpc";
import { formatLastUpdate } from "@/lib/format";

const statusToneMap = {
  online: "success",
  offline: "danger",
  maintenance: "warning",
} as const;

function formatAddress(address: Plant["address"]): string | null {
  if (!address) return null;
  const { street, city, state, zip } = address;
  return `${street}, ${city}, ${state} ${zip}`;
}

function formatHours(start: string | null, end: string | null): string | null {
  if (!start || !end) return null;
  const fmt = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    const period = h >= 12 ? "PM" : "AM";
    const hr = h % 12 || 12;
    return m === 0 ? `${hr}:00 ${period}` : `${hr}:${String(m).padStart(2, "0")} ${period}`;
  };
  return `${fmt(start)} - ${fmt(end)}`;
}

function formatBatchPanel(plant: Plant): string | null {
  if (!plant.batchPanelEnabled || !plant.batchPanelIp) return null;
  const portStr = plant.batchPanelPort ? `:${plant.batchPanelPort}` : "";
  const protoStr = plant.batchPanelProtocol
    ? ` (${plant.batchPanelProtocol.charAt(0).toUpperCase() + plant.batchPanelProtocol.slice(1)})`
    : "";
  return `${plant.batchPanelIp}${portStr}${protoStr}`;
}

function mapPlantToViewModel(plant: Plant, areaLookup: Map<string, Area>): PlantConfigViewModel {
  const area = areaLookup.get(plant.areaId);
  return {
    id: plant.id,
    name: plant.name,
    externalId: plant.externalId,
    areaId: plant.areaId,
    areaName: area?.name ?? "Unknown",
    status: plant.status,
    statusTone: statusToneMap[plant.status],
    lat: plant.lat,
    lng: plant.lng,
    locationLabel: `${plant.lat.toFixed(4)}, ${plant.lng.toFixed(4)}`,
    address: plant.address,
    addressLabel: formatAddress(plant.address),
    phone: plant.phone,
    operatingHoursStart: plant.operatingHoursStart,
    operatingHoursEnd: plant.operatingHoursEnd,
    operatingHoursLabel: formatHours(plant.operatingHoursStart, plant.operatingHoursEnd),
    batchLaneCount: plant.batchLaneCount,
    maxDailyCapacityYd: plant.maxDailyCapacityYd,
    timezone: plant.timezone,
    plantManagerName: null,
    plantManagerUserId: plant.plantManagerUserId,
    batchPanelIp: plant.batchPanelIp,
    batchPanelPort: plant.batchPanelPort,
    batchPanelProtocol: plant.batchPanelProtocol,
    batchPanelVendor: plant.batchPanelVendor,
    batchPanelEnabled: plant.batchPanelEnabled,
    batchPanelLabel: formatBatchPanel(plant),
    lastUpdateLabel: formatLastUpdate(plant.updatedAt),
  };
}

export function usePlants(catalogInput?: PlantCatalogQueryInput) {
  const utils = trpc.useUtils();

  // Server-side paginated catalog query (used when catalogInput is provided)
  const catalogQuery = trpc.plant.listCatalog.useQuery(
    catalogInput ?? { page: 1, pageSize: 50 },
    {
      placeholderData: (previousData) => previousData,
      enabled: !!catalogInput,
    },
  );

  // Full list for summary metrics (lightweight — no filters)
  const allPlantsQuery = trpc.plant.list.useQuery(undefined, {
    staleTime: 5 * 60 * 1000,
  });

  const areasQuery = trpc.area.list.useQuery();

  const createPlant = trpc.plant.create.useMutation({
    onSuccess: () => {
      utils.plant.list.invalidate();
      utils.plant.listCatalog.invalidate();
      utils.area.list.invalidate();
    },
  });
  const updatePlantMut = trpc.plant.update.useMutation({
    onSuccess: () => {
      utils.plant.list.invalidate();
      utils.plant.listCatalog.invalidate();
    },
  });
  const deletePlantMut = trpc.plant.delete.useMutation({
    onSuccess: () => {
      utils.plant.list.invalidate();
      utils.plant.listCatalog.invalidate();
      utils.area.list.invalidate();
    },
  });

  // Build area lookup
  const areaLookup = new Map<string, Area>();
  for (const area of areasQuery.data ?? []) {
    areaLookup.set(area.id, area);
  }

  // Paginated items from server
  const catalogItems: PlantConfigViewModel[] = (catalogQuery.data?.items ?? []).map((plant) =>
    mapPlantToViewModel(plant, areaLookup),
  );

  // All items for summary metrics
  const allPlants: PlantConfigViewModel[] = (allPlantsQuery.data ?? []).map((plant) =>
    mapPlantToViewModel(plant, areaLookup),
  );

  return {
    // Catalog (paginated, filtered by server)
    plants: catalogInput ? catalogItems : allPlants,
    // Unfiltered list for summary metrics
    allPlants,
    // Pagination metadata from server
    page: catalogQuery.data?.page ?? 1,
    pageSize: catalogQuery.data?.pageSize ?? 50,
    totalItems: catalogQuery.data?.totalItems ?? 0,
    totalPages: catalogQuery.data?.totalPages ?? 1,
    hasPrevious: catalogQuery.data?.hasPrevious ?? false,
    hasNext: catalogQuery.data?.hasNext ?? false,
    isFetching: catalogQuery.isFetching,
    // Loading / error
    isLoading: catalogInput ? catalogQuery.isLoading : allPlantsQuery.isLoading,
    error: catalogQuery.error ?? allPlantsQuery.error,
    // Mutations
    addPlant: (input: PlantCreateInput) => createPlant.mutateAsync(input),
    updatePlant: (plantId: string, input: PlantUpdateInput) =>
      updatePlantMut.mutateAsync({ plantId, ...input }),
    deletePlant: (plantId: string) => deletePlantMut.mutateAsync({ plantId }),
  };
}
