import type { Area, Plant, PlantConfigViewModel, PlantCreateInput, PlantUpdateInput } from "@dcop/types";

import { trpc } from "@/lib/trpc";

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

export function usePlants() {
  const utils = trpc.useUtils();

  const plantsQuery = trpc.plantConfig.list.useQuery();
  const areasQuery = trpc.area.list.useQuery();

  const createPlant = trpc.plantConfig.create.useMutation({
    onSuccess: () => {
      utils.plantConfig.list.invalidate();
      utils.area.list.invalidate();
    },
  });
  const updatePlantMut = trpc.plantConfig.update.useMutation({
    onSuccess: () => utils.plantConfig.list.invalidate(),
  });
  const deletePlantMut = trpc.plantConfig.delete.useMutation({
    onSuccess: () => {
      utils.plantConfig.list.invalidate();
      utils.area.list.invalidate();
    },
  });

  // Build area lookup
  const areaLookup = new Map<string, Area>();
  for (const area of areasQuery.data ?? []) {
    areaLookup.set(area.id, area);
  }

  const plants: PlantConfigViewModel[] = (plantsQuery.data ?? []).map((plant) =>
    mapPlantToViewModel(plant, areaLookup),
  );

  return {
    plants,
    isLoading: plantsQuery.isLoading,
    error: plantsQuery.error,
    addPlant: (input: PlantCreateInput) => createPlant.mutateAsync(input),
    updatePlant: (plantId: string, input: PlantUpdateInput) =>
      updatePlantMut.mutateAsync({ plantId, ...input }),
    deletePlant: (plantId: string) => deletePlantMut.mutateAsync({ plantId }),
  };
}
