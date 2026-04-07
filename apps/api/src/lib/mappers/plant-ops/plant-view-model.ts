// Maps a real Plant row + derived metrics into the small PlantViewModel
// used by both the listing and dashboard pages. Real id/name/status; tone
// derived from status + utilization (synthesized).

import type { Plant, PlantViewModel } from "@dcop/types";

import { plantHeaderTone } from "./tone";

export function mapPlantToPlantViewModel(
  plant: Plant,
  utilizationPct: number,
  throughputYdHr: number,
  queueCount: number,
): PlantViewModel {
  const throughputLabel = throughputYdHr > 0 ? `${throughputYdHr} yd/hr` : "Idle";
  const queueLabel =
    queueCount === 1 ? "1 truck queued" : `${queueCount} trucks queued`;

  let note = "";
  if (plant.status === "offline") {
    note = "Plant offline";
  } else if (plant.status === "maintenance") {
    note = "Maintenance window";
  } else if (utilizationPct >= 95) {
    note = "Over committed — divert trucks";
  } else if (utilizationPct >= 80) {
    note = "Near capacity — monitor queue";
  } else {
    note = "Operating normally";
  }

  return {
    id: plant.id,
    name: plant.name,
    status: plant.status,
    tone: plantHeaderTone(plant.status, utilizationPct),
    throughputLabel,
    queueLabel,
    note,
  };
}
