// SYNTHESIZED — replace with plant_silos query when Phase 2 lands.
// Real plant identity (id, name, status) flows through; only silo metric numbers
// are derived from existing plants.cementSiloPct + plants.aggBinLevels JSONB plus
// heuristic per-material constants. When the plant_silos child table ships, only
// this file changes — the router signature and view-model contract stay identical.

import type { Plant, SiloViewModel } from "@dcop/types";

import { siloTone } from "./tone";

/** Heuristic per-material defaults used to synthesize tonsRemaining/burnRate. */
interface MaterialDefaults {
  displayName: string;
  capacityTons: number;
  burnRateTonsPerHr: number;
}

const CEMENT_DEFAULTS: MaterialDefaults = {
  displayName: "Cement",
  capacityTons: 200,
  burnRateTonsPerHr: 12,
};

/** Lookup table for known agg bin keys; falls back to titleized key for unknowns. */
const AGG_DEFAULTS: Record<string, MaterialDefaults> = {
  coarse: { displayName: "Coarse Aggregate", capacityTons: 350, burnRateTonsPerHr: 22 },
  fine: { displayName: "Fine Aggregate", capacityTons: 300, burnRateTonsPerHr: 18 },
  sand: { displayName: "Sand", capacityTons: 300, burnRateTonsPerHr: 18 },
  rock: { displayName: "Rock", capacityTons: 350, burnRateTonsPerHr: 22 },
  gravel: { displayName: "Gravel", capacityTons: 350, burnRateTonsPerHr: 22 },
  flyash: { displayName: "Fly Ash", capacityTons: 150, burnRateTonsPerHr: 6 },
  slag: { displayName: "Slag", capacityTons: 150, burnRateTonsPerHr: 6 },
};

function titleize(key: string): string {
  return key
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function defaultsForKey(key: string): MaterialDefaults {
  const normalized = key.toLowerCase().replace(/[^a-z]+/g, "");
  return (
    AGG_DEFAULTS[normalized] ?? {
      displayName: titleize(key),
      capacityTons: 250,
      burnRateTonsPerHr: 15,
    }
  );
}

function buildSilo(
  plantId: string,
  slotId: string,
  defaults: MaterialDefaults,
  fillPct: number,
): SiloViewModel {
  const safeFill = Math.max(0, Math.min(100, fillPct));
  const tonsRemaining = Math.round((safeFill / 100) * defaults.capacityTons * 10) / 10;
  const burnRateTonsPerHr = defaults.burnRateTonsPerHr;
  const runwayHours =
    burnRateTonsPerHr > 0
      ? Math.round((tonsRemaining / burnRateTonsPerHr) * 10) / 10
      : 0;
  return {
    id: `${plantId}-silo-${slotId}`,
    materialName: defaults.displayName,
    fillPct: Math.round(safeFill),
    tonsRemaining,
    burnRateTonsPerHr,
    runwayHours,
    tone: siloTone(runwayHours, safeFill),
    deliveryEta: null,
  };
}

export function mapPlantToSiloViewModels(plant: Plant): SiloViewModel[] {
  const silos: SiloViewModel[] = [];

  // Always render a cement silo (real fillPct from plant row).
  silos.push(buildSilo(plant.id, "cement", CEMENT_DEFAULTS, plant.cementSiloPct ?? 0));

  // One silo per agg bin key (real fillPct values from JSONB).
  const aggEntries = Object.entries(plant.aggBinLevels ?? {});
  for (const [key, fillPct] of aggEntries) {
    silos.push(buildSilo(plant.id, key, defaultsForKey(key), Number(fillPct) || 0));
  }

  return silos;
}
