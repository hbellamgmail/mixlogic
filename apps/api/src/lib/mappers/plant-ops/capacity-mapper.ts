// SYNTHESIZED — replace with hourly ticket-bucket aggregation when
// ticket-based metrics land. Capacity per slot uses real plant.batchLaneCount
// + plant.avgBatchCycleMin; load count is derived from plant.batchQueueCount
// with a simple decay so the next 8 hours of the strip aren't all identical.

import type { Plant, PlantCapacitySlotViewModel } from "@dcop/types";

import { capacityTone } from "./tone";

const HOURS_AHEAD = 8;

function formatHourLabel(date: Date): string {
  const h = date.getHours();
  const period = h >= 12 ? "PM" : "AM";
  const hr = h % 12 || 12;
  return `${hr}${period}`;
}

export function mapPlantToCapacitySlots(
  plant: Plant,
  now: Date,
): PlantCapacitySlotViewModel[] {
  const lanes = Math.max(0, plant.batchLaneCount ?? 0);
  const cycle = plant.avgBatchCycleMin > 0 ? plant.avgBatchCycleMin : 0;
  const capacityPerHour =
    lanes > 0 && cycle > 0 ? Math.round(lanes * (60 / cycle)) : 0;

  const baseLoad = Math.max(0, plant.batchQueueCount ?? 0);
  const slots: PlantCapacitySlotViewModel[] = [];

  for (let i = 0; i < HOURS_AHEAD; i++) {
    const slotTime = new Date(now);
    slotTime.setHours(slotTime.getHours() + i, 0, 0, 0);

    // Simple linear decay so the strip varies across the next 8 hours.
    const decayFactor = Math.max(0, 1 - i * 0.1);
    const baselineLoads = Math.max(0, Math.round(baseLoad * decayFactor));
    // Pad with a synthetic "background" load proportional to capacity.
    const backgroundLoads = Math.round(capacityPerHour * Math.max(0, 0.5 - i * 0.04));
    const loadCount = Math.max(0, baselineLoads + backgroundLoads);

    const { level, tone } = capacityTone(loadCount, capacityPerHour);

    slots.push({
      hourLabel: formatHourLabel(slotTime),
      loadCount,
      capacity: capacityPerHour,
      level,
      tone,
      isCurrent: i === 0,
    });
  }

  return slots;
}
