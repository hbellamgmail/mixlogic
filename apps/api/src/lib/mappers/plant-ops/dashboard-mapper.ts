// Top-level orchestrator: takes a real Plant row + filtered raw
// CopilotSuggestion[] + now and returns a fully-formed
// PlantDashboardViewModel. All sub-mapper synthesis is documented as
// SYNTHESIZED in their respective files.

import type {
  CopilotSuggestion,
  Plant,
  PlantDashboardViewModel,
} from "@dcop/types";

import { mapPlantToCapacitySlots } from "./capacity-mapper";
import { countLanesUp, mapPlantToLaneViewModels } from "./lane-mapper";
import {
  deriveBatchesToday,
  deriveThroughputYdHr,
  deriveUtilizationPct,
  deriveYardsBatchedToday,
} from "./metric-derivations";
import { mapPlantToPlantViewModel } from "./plant-view-model";
import { mapPlantToSiloViewModels } from "./silo-mapper";
import { mapSuggestionToViewModel } from "./suggestion-mapper";
import {
  computeAvgTurnTimeMin,
  findWorstTurnTime,
  mapPlantToTurnTimeEntries,
} from "./turn-time-mapper";

export function buildPlantDashboardViewModel(
  plant: Plant,
  rawSuggestions: CopilotSuggestion[],
  now: Date,
): PlantDashboardViewModel {
  const utilizationPct = deriveUtilizationPct(plant);
  const throughputYdHr = deriveThroughputYdHr(plant);

  const lanes = mapPlantToLaneViewModels(plant);
  const silos = mapPlantToSiloViewModels(plant);
  const capacity = mapPlantToCapacitySlots(plant, now);
  const turnTimeEntries = mapPlantToTurnTimeEntries(plant, now);

  const avgTurnTimeMin = computeAvgTurnTimeMin(plant, turnTimeEntries);
  const worstTurnTimeEntry = findWorstTurnTime(turnTimeEntries);

  const plantVm = mapPlantToPlantViewModel(
    plant,
    utilizationPct,
    throughputYdHr,
    plant.batchQueueCount ?? 0,
  );

  const suggestions = rawSuggestions.map(mapSuggestionToViewModel);

  return {
    plant: plantVm,
    lanesUp: countLanesUp(lanes),
    lanesTotal: lanes.length,
    batchesToday: deriveBatchesToday(plant),
    avgCycleTimeMin: Math.round(plant.avgBatchCycleMin ?? 0),
    utilizationPct,
    yardsBatchedToday: deriveYardsBatchedToday(plant),
    avgTurnTimeMin,
    worstTurnTimeEntry,
    lanes,
    silos,
    turnTimeEntries,
    suggestions,
    capacity,
  };
}
