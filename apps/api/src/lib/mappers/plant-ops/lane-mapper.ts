// SYNTHESIZED — replace with plant_lanes query when Phase 2 lands.
// Lane count is real (plant.batchLaneCount); status is assumed "active" and
// cycle time is mirrored from plant.avgBatchCycleMin until per-lane telemetry
// exists. When the plant_lanes child table ships, only this file changes.

import type { LaneViewModel, Plant } from "@dcop/types";

import { laneTone } from "./tone";

export function mapPlantToLaneViewModels(plant: Plant): LaneViewModel[] {
  const count = Math.max(0, plant.batchLaneCount ?? 0);
  if (count === 0) return [];
  const cycleMin = plant.avgBatchCycleMin > 0 ? Math.round(plant.avgBatchCycleMin) : null;
  const lanes: LaneViewModel[] = [];
  for (let i = 1; i <= count; i++) {
    lanes.push({
      laneNumber: i,
      status: "active",
      currentCycleTimeMin: cycleMin,
      tone: laneTone("active", cycleMin),
    });
  }
  return lanes;
}

/** Number of lanes currently up. SYNTHESIZED — all lanes are active in Phase 1. */
export function countLanesUp(lanes: LaneViewModel[]): number {
  return lanes.filter((l) => l.status === "active").length;
}
