// SYNTHESIZED — replace with plant_metrics repo aggregation over `tickets`
// when ticket-based metrics land. Inputs use REAL plant columns
// (batchLaneCount, avgBatchCycleMin, batchQueueCount, trucksOnYard,
// maxDailyCapacityYd) plus heuristic constants. Mapper signatures stay
// stable across the swap.

import type { Plant } from "@dcop/types";

/** Heuristic average yards per batch when batchLaneCount > 0. */
const ASSUMED_YARDS_PER_BATCH = 9;

/** Theoretical batches/hr = lanes × (60 / cycleMin). */
function theoreticalBatchesPerHour(plant: Plant): number {
  const lanes = Math.max(0, plant.batchLaneCount ?? 0);
  const cycle = plant.avgBatchCycleMin > 0 ? plant.avgBatchCycleMin : 0;
  if (lanes === 0 || cycle === 0) return 0;
  return lanes * (60 / cycle);
}

/** Synthesized throughput in cubic yards per hour. */
export function deriveThroughputYdHr(plant: Plant): number {
  if (plant.status !== "online") return 0;
  return Math.round(theoreticalBatchesPerHour(plant) * ASSUMED_YARDS_PER_BATCH);
}

/** Synthesized utilization %. Uses queue depth + truck pressure as a proxy. */
export function deriveUtilizationPct(plant: Plant): number {
  if (plant.status !== "online") return 0;
  const lanes = Math.max(1, plant.batchLaneCount ?? 1);
  const queue = Math.max(0, plant.batchQueueCount ?? 0);
  // Simple linear model: each lane comfortably handles ~2 queued trucks at 80%.
  const queueLoadPct = (queue / (lanes * 2)) * 80;
  // Trucks on yard adds modest extra pressure.
  const yardPressurePct = Math.min(20, (plant.trucksOnYard ?? 0) * 3);
  const total = queueLoadPct + yardPressurePct;
  return Math.max(0, Math.min(100, Math.round(total)));
}

/** Synthesized batches completed today, estimated from throughput. */
export function deriveBatchesToday(plant: Plant): number {
  // Assume ~6 productive hours so far on average across the day.
  const batchesPerHour = theoreticalBatchesPerHour(plant);
  return Math.round(batchesPerHour * 6 * 0.7);
}

/** Synthesized yards batched today. */
export function deriveYardsBatchedToday(plant: Plant): number {
  return deriveBatchesToday(plant) * ASSUMED_YARDS_PER_BATCH;
}

/** Synthesized average truck turn time. */
export function deriveAvgTurnTimeMin(plant: Plant): number {
  // Cycle + load wait + unload wait + small buffer.
  const cycle = plant.avgBatchCycleMin > 0 ? plant.avgBatchCycleMin : 6;
  const queue = Math.max(0, plant.batchQueueCount ?? 0);
  return Math.round(cycle + queue * 2 + 5);
}
