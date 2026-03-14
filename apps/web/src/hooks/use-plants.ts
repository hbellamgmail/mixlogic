import type { PlantConfigViewModel, PlantCreateInput, PlantUpdateInput } from "@dcop/types";
import { useState, useCallback } from "react";
import { mockPlantsConfig } from "@/mocks/data";

const statusToneMap = {
  online: "success",
  offline: "danger",
  maintenance: "warning",
} as const;

export function usePlants() {
  const [plants, setPlants] = useState<PlantConfigViewModel[]>(mockPlantsConfig);

  const addPlant = useCallback((input: PlantCreateInput) => {
    const newPlant: PlantConfigViewModel = {
      id: `plant-${Date.now()}`,
      name: input.name,
      externalId: input.externalId,
      status: input.status,
      statusTone: statusToneMap[input.status],
      lat: input.lat,
      lng: input.lng,
      locationLabel: `${input.lat.toFixed(4)}, ${input.lng.toFixed(4)}`,
      lastUpdateLabel: "Just now",
    };
    setPlants((prev) => [...prev, newPlant]);
  }, []);

  const updatePlant = useCallback((plantId: string, input: PlantUpdateInput) => {
    setPlants((prev) =>
      prev.map((p) => {
        if (p.id !== plantId) return p;
        const status = input.status ?? p.status;
        const lat = input.lat ?? p.lat;
        const lng = input.lng ?? p.lng;
        return {
          ...p,
          name: input.name ?? p.name,
          externalId: input.externalId ?? p.externalId,
          status,
          statusTone: statusToneMap[status],
          lat,
          lng,
          locationLabel: `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
          lastUpdateLabel: "Just now",
        };
      }),
    );
  }, []);

  return { plants, addPlant, updatePlant };
}
