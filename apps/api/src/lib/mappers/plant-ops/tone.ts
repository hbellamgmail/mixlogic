import {
  LANE_CYCLE_SLOW_MIN,
  PLANT_OPS_UTILIZATION_DANGER_PCT,
  PLANT_OPS_UTILIZATION_WARNING_PCT,
  SILO_RUNWAY_DANGER_HOURS,
  SILO_RUNWAY_WARNING_HOURS,
  TURN_TIME_DANGER_MIN,
  TURN_TIME_WARNING_MIN,
} from "@dcop/copilot";
import type { LaneStatus, UiTone } from "@dcop/types";

/** Map a utilization percentage to a tone. */
export function utilizationTone(pct: number): UiTone {
  if (pct >= PLANT_OPS_UTILIZATION_DANGER_PCT) return "danger";
  if (pct >= PLANT_OPS_UTILIZATION_WARNING_PCT) return "warning";
  if (pct <= 0) return "neutral";
  return "success";
}

/** Map a turn-time (minutes) to a tone. */
export function turnTimeTone(minutes: number): UiTone {
  if (minutes >= TURN_TIME_DANGER_MIN) return "danger";
  if (minutes >= TURN_TIME_WARNING_MIN) return "warning";
  if (minutes <= 0) return "neutral";
  return "success";
}

/** Map a silo runway (hours) + fill % to a tone. */
export function siloTone(runwayHours: number, fillPct: number): UiTone {
  if (runwayHours <= SILO_RUNWAY_DANGER_HOURS || fillPct <= 10) return "danger";
  if (runwayHours <= SILO_RUNWAY_WARNING_HOURS || fillPct <= 25) return "warning";
  if (fillPct >= 70) return "success";
  return "info";
}

/** Map a lane status + cycle time to a tone. */
export function laneTone(status: LaneStatus, cycleMin: number | null): UiTone {
  if (status === "down") return "danger";
  if (status === "slow") return "warning";
  if (cycleMin != null && cycleMin >= LANE_CYCLE_SLOW_MIN) return "warning";
  return "success";
}

/** Map capacity bucket loadCount vs capacity to a level + tone. */
export function capacityTone(loadCount: number, capacity: number): {
  level: "available" | "near_capacity" | "over_committed";
  tone: UiTone;
} {
  if (capacity <= 0) return { level: "available", tone: "neutral" };
  const ratio = loadCount / capacity;
  if (ratio >= 1) return { level: "over_committed", tone: "danger" };
  if (ratio >= 0.8) return { level: "near_capacity", tone: "warning" };
  return { level: "available", tone: "success" };
}

/** Tone for the plant header pill, derived from status + utilization. */
export function plantHeaderTone(
  status: "online" | "offline" | "maintenance",
  utilizationPct: number,
): UiTone {
  if (status === "offline") return "danger";
  if (status === "maintenance") return "warning";
  return utilizationTone(utilizationPct);
}
