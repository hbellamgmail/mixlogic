// SYNTHESIZED — replace with real ticket-row aggregation (assignedTime →
// returnPlantTime) when ticket-based metrics land. Each entry below is
// derived from real plant.avgBatchCycleMin + plant.trucksOnYard so the
// dashboard reflects the actual plant's load profile, not arbitrary mocks.

import type { Plant, TurnTimeEntryViewModel } from "@dcop/types";

import { deriveAvgTurnTimeMin } from "./metric-derivations";
import { turnTimeTone } from "./tone";

const MAX_ENTRIES = 5;

/** Format minutes-from-now as a "9:14 AM"-style string. */
function formatArrival(now: Date, minutesAgo: number): string {
  const d = new Date(now.getTime() - minutesAgo * 60_000);
  const h = d.getHours();
  const period = h >= 12 ? "PM" : "AM";
  const hr = h % 12 || 12;
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${hr}:${min} ${period}`;
}

export function mapPlantToTurnTimeEntries(
  plant: Plant,
  now: Date,
): TurnTimeEntryViewModel[] {
  const trucksOnYard = Math.max(0, plant.trucksOnYard ?? 0);
  if (trucksOnYard === 0) return [];

  const cycleMin = plant.avgBatchCycleMin > 0 ? plant.avgBatchCycleMin : 6;
  const queue = Math.max(0, plant.batchQueueCount ?? 0);
  const entryCount = Math.min(MAX_ENTRIES, trucksOnYard);
  const entries: TurnTimeEntryViewModel[] = [];

  for (let i = 0; i < entryCount; i++) {
    const queueWaitMin = Math.max(0, Math.round(queue * 1.5 + i * 1.5));
    const batchMin = Math.round(cycleMin + (i % 2));
    const departLagMin = 2 + (i % 3);
    const totalTurnMin = queueWaitMin + batchMin + departLagMin + 4;
    const minutesAgo = (i + 1) * 9;
    entries.push({
      id: `${plant.id}-turn-${i + 1}`,
      truckCode: `TRK-${(i + 101).toString()}`,
      arrivalTime: formatArrival(now, minutesAgo),
      queueWaitMin,
      batchMin,
      departLagMin,
      totalTurnMin,
      tone: turnTimeTone(totalTurnMin),
    });
  }

  return entries;
}

/** Pick the entry with the largest totalTurnMin, or null if empty. */
export function findWorstTurnTime(
  entries: TurnTimeEntryViewModel[],
): TurnTimeEntryViewModel | null {
  if (entries.length === 0) return null;
  return entries.reduce((worst, e) => (e.totalTurnMin > worst.totalTurnMin ? e : worst));
}

/** Average totalTurnMin across entries; returns 0 for empty arrays. */
export function averageTurnTime(entries: TurnTimeEntryViewModel[]): number {
  if (entries.length === 0) return 0;
  const sum = entries.reduce((acc, e) => acc + e.totalTurnMin, 0);
  return Math.round(sum / entries.length);
}

/**
 * Single source of truth for the "avg turn time" metric shown on both the
 * listing card and the dashboard header tile. Uses the entries-window
 * average when entries exist, else falls back to the plant-wide derivation.
 * Both ops-card-mapper and dashboard-mapper call this so the same plant
 * always shows the same number on both pages.
 */
export function computeAvgTurnTimeMin(
  plant: Plant,
  entries: TurnTimeEntryViewModel[],
): number {
  if (entries.length > 0) return averageTurnTime(entries);
  return deriveAvgTurnTimeMin(plant);
}
