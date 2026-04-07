// Top-level orchestrator for the /plant-ops listing page card.
// Same input shape as dashboard-mapper but produces the smaller
// PlantOpsCardViewModel.

import type {
  CopilotSuggestion,
  Plant,
  PlantOpsCardViewModel,
} from "@dcop/types";

import { mapPlantToCapacitySlots } from "./capacity-mapper";
import { countLanesUp, mapPlantToLaneViewModels } from "./lane-mapper";
import {
  deriveThroughputYdHr,
  deriveUtilizationPct,
} from "./metric-derivations";
import { mapPlantToPlantViewModel } from "./plant-view-model";
import { mapPlantToSiloViewModels } from "./silo-mapper";
import { mapSuggestionToViewModel } from "./suggestion-mapper";
import {
  computeAvgTurnTimeMin,
  mapPlantToTurnTimeEntries,
} from "./turn-time-mapper";

export function buildPlantOpsCardViewModel(
  plant: Plant,
  rawSuggestions: CopilotSuggestion[],
  now: Date,
): PlantOpsCardViewModel {
  const utilizationPct = deriveUtilizationPct(plant);
  const throughputYdHr = deriveThroughputYdHr(plant);

  const lanes = mapPlantToLaneViewModels(plant);
  const silos = mapPlantToSiloViewModels(plant);
  const capacity = mapPlantToCapacitySlots(plant, now);
  // Build entries even though the listing card doesn't render them — we need
  // them so the avg turn time matches the dashboard for the same plant.
  const turnTimeEntries = mapPlantToTurnTimeEntries(plant, now);

  const plantVm = mapPlantToPlantViewModel(
    plant,
    utilizationPct,
    throughputYdHr,
    plant.batchQueueCount ?? 0,
  );

  return {
    plant: plantVm,
    lanesUp: countLanesUp(lanes),
    lanesTotal: lanes.length,
    utilizationPct,
    throughputYdHr,
    avgTurnTimeMin: computeAvgTurnTimeMin(plant, turnTimeEntries),
    trucksOnYard: plant.trucksOnYard ?? 0,
    silos,
    capacity,
    suggestions: rawSuggestions.map(mapSuggestionToViewModel),
  };
}
