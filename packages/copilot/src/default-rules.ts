import type { CopilotSuggestion, Mix, Plant, Ticket, Truck } from "@dcop/types";

import { createRulesEngine, type CopilotRule, type RulesEvaluationInput } from "./rules-engine";

const LOW_TRUCK_SPEED_MPH = 14;
const ETA_SLIP_MIN_PREDICTED_MINUTES = 12;
const DRUM_TIME_WARNING_BUFFER_MINUTES = 8;
const DRUM_TIME_WARNING_RATIO = 0.85;
const LOW_MATERIAL_THRESHOLD_PCT = 20;
const IDLE_ALERT_AFTER_MINUTES = 20;

/* ------------------------------------------------------------------ */
/*  Plant ops view-model tone thresholds                               */
/* ------------------------------------------------------------------ */
/* Used by the plant ops mappers (apps/api/src/lib/mappers/plant-ops). */
/* Lives here so all operational thresholds stay in one file per      */
/* CLAUDE.md harness-first guidance.                                   */

export const PLANT_OPS_UTILIZATION_WARNING_PCT = 80;
export const PLANT_OPS_UTILIZATION_DANGER_PCT = 95;
export const TURN_TIME_WARNING_MIN = 25;
export const TURN_TIME_DANGER_MIN = 40;
export const SILO_RUNWAY_WARNING_HOURS = 4;
export const SILO_RUNWAY_DANGER_HOURS = 2;
export const LANE_CYCLE_SLOW_MIN = 12;

function getNow(input: RulesEvaluationInput) {
  return input.now ?? new Date();
}

function buildSuggestionId(type: CopilotSuggestion["type"], scope: string) {
  return `${type}:${scope}`.replace(/[^a-z0-9:-]+/gi, "-").toLowerCase();
}

function createSuggestion(
  input: RulesEvaluationInput,
  seed: string,
  suggestion: Omit<CopilotSuggestion, "id" | "tenantId" | "timestamp" | "dispatcherResponse" | "dispatcherModification" | "respondedAt">,
): CopilotSuggestion {
  return {
    id: buildSuggestionId(suggestion.type, seed),
    tenantId: input.tenantId,
    timestamp: getNow(input),
    dispatcherResponse: "pending",
    dispatcherModification: null,
    respondedAt: null,
    ...suggestion,
  };
}

function getTicketById(tickets: Ticket[], ticketId: string | null) {
  if (!ticketId) {
    return null;
  }

  return tickets.find((ticket) => ticket.id === ticketId) ?? null;
}

function getMixById(mixes: Mix[] | undefined, mixId: string) {
  return mixes?.find((mix) => mix.id === mixId) ?? null;
}

function getMinutesSince(from: Date, now: Date) {
  return Math.max(0, Math.round((now.getTime() - from.getTime()) / 60_000));
}

const etaSlippingRule: CopilotRule = (input) => {
  const suggestions: CopilotSuggestion[] = [];

  for (const truck of input.trucks) {
    const ticket = getTicketById(input.tickets, truck.currentTicketId);

    if (!ticket || ticket.status !== "in_transit") {
      continue;
    }

    const predictedEta = ticket.predictedEtaToSite;
    if (predictedEta === null || predictedEta < ETA_SLIP_MIN_PREDICTED_MINUTES) {
      continue;
    }

    if (truck.speed > LOW_TRUCK_SPEED_MPH) {
      continue;
    }

    suggestions.push(
      createSuggestion(input, `${truck.id}:${ticket.id}`, {
        type: "eta_slipping",
        severity: predictedEta >= 18 ? "warning" : "info",
        title: `ETA drifting on ${ticket.externalId}`,
        description: `${truck.name} is moving below the expected route profile to ${ticket.externalId}.`,
        reasoning: `Truck speed is ${truck.speed} mph with ${predictedEta} predicted minutes remaining, which is outside the healthy delivery envelope.`,
        confidence: 0.8,
        suggestedAction: {
          type: "notify_dispatcher",
          ticketId: ticket.id,
          truckId: truck.id,
          predictedEtaMinutes: predictedEta,
        },
        relatedEntities: {
          truckIds: [truck.id],
          ticketIds: [ticket.id],
          plantIds: [ticket.plantId],
        },
      }),
    );
  }

  return suggestions;
};

const drumTimeWarningRule: CopilotRule = (input) => {
  const suggestions: CopilotSuggestion[] = [];

  for (const truck of input.trucks) {
    const ticket = getTicketById(input.tickets, truck.currentTicketId);
    if (!ticket || ticket.status !== "in_transit") {
      continue;
    }

    const mix = getMixById(input.mixes, ticket.mixId);
    const mixMaxDrumTime =
      mix && mix.businessLine === "ready_mix"
        ? (mix.specs as import("@dcop/types").ConcreteMixSpecs).maxDrumTimeMin
        : undefined;
    const maximumDrumMinutes = Math.min(
      ticket.predictedDrumTime ?? Number.POSITIVE_INFINITY,
      mixMaxDrumTime ?? Number.POSITIVE_INFINITY,
    );

    if (!Number.isFinite(maximumDrumMinutes)) {
      continue;
    }

    const remainingMinutes = maximumDrumMinutes - truck.drumTimeMin;
    const drumRatio = truck.drumTimeMin / maximumDrumMinutes;

    if (remainingMinutes > DRUM_TIME_WARNING_BUFFER_MINUTES && drumRatio < DRUM_TIME_WARNING_RATIO) {
      continue;
    }

    suggestions.push(
      createSuggestion(input, `${truck.id}:${ticket.id}:drum`, {
        type: "drum_time_warning",
        severity: remainingMinutes <= 4 ? "critical" : "warning",
        title: `Drum-time risk on ${ticket.externalId}`,
        description: `${truck.name} is within ${Math.max(0, remainingMinutes)} minutes of the safe drum-time limit.`,
        reasoning: `The load has already spent ${truck.drumTimeMin} minutes in the drum against a ${maximumDrumMinutes}-minute operational ceiling.`,
        confidence: 0.86,
        suggestedAction: {
          type: "expedite_delivery",
          ticketId: ticket.id,
          truckId: truck.id,
          remainingDrumMinutes: remainingMinutes,
        },
        relatedEntities: {
          truckIds: [truck.id],
          ticketIds: [ticket.id],
          plantIds: [ticket.plantId],
        },
      }),
    );
  }

  return suggestions;
};

const plantMaterialLowRule: CopilotRule = (input) => {
  const suggestions: CopilotSuggestion[] = [];

  for (const plant of input.plants) {
    const lowBins = Object.entries(plant.aggBinLevels)
      .filter(([, level]) => level <= LOW_MATERIAL_THRESHOLD_PCT)
      .map(([material]) => material);
    const cementLow = plant.cementSiloPct <= LOW_MATERIAL_THRESHOLD_PCT;

    if (!cementLow && lowBins.length === 0) {
      continue;
    }

    const depletedMaterials = [
      cementLow ? `cement (${plant.cementSiloPct}%)` : null,
      ...lowBins.map((material) => `${material} (${plant.aggBinLevels[material]}%)`),
    ].filter((value): value is string => value !== null);

    suggestions.push(
      createSuggestion(input, `${plant.id}:material`, {
        type: "plant_material_low",
        severity: cementLow ? "critical" : "warning",
        title: `Material risk at ${plant.name}`,
        description: `${plant.name} is running low on ${depletedMaterials.join(", ")}.`,
        reasoning: `Low plant inventory will increase queue volatility and can strand dispatches if replenishment is not scheduled soon.`,
        confidence: 0.91,
        suggestedAction: {
          type: "schedule_replenishment",
          plantId: plant.id,
          depletedMaterials,
        },
        relatedEntities: {
          plantIds: [plant.id],
        },
      }),
    );
  }

  return suggestions;
};

const truckIdleAlertRule: CopilotRule = (input) => {
  const suggestions: CopilotSuggestion[] = [];
  const now = getNow(input);

  for (const truck of input.trucks) {
    if (truck.status !== "idle" || truck.currentTicketId) {
      continue;
    }

    const idleMinutes = getMinutesSince(truck.lastDispatchUpdate, now);
    if (idleMinutes < IDLE_ALERT_AFTER_MINUTES) {
      continue;
    }

    suggestions.push(
      createSuggestion(input, `${truck.id}:idle`, {
        type: "truck_idle_alert",
        severity: idleMinutes >= 35 ? "warning" : "info",
        title: `${truck.name} has been idle for ${idleMinutes} minutes`,
        description: `${truck.name} has no active ticket and has not received a dispatch update since ${truck.lastDispatchUpdate.toISOString()}.`,
        reasoning: `Idle trucks are lost utilization and often indicate a scheduling gap, stale assignment state, or a missed reassignment opportunity.`,
        confidence: 0.76,
        suggestedAction: {
          type: "review_assignment",
          truckId: truck.id,
          idleMinutes,
        },
        relatedEntities: {
          truckIds: [truck.id],
          plantIds: [truck.homePlantId],
        },
      }),
    );
  }

  return suggestions;
};

export const defaultCopilotRules: CopilotRule[] = [
  etaSlippingRule,
  drumTimeWarningRule,
  plantMaterialLowRule,
  truckIdleAlertRule,
];

export const defaultRulesEngine = createRulesEngine(defaultCopilotRules);

export const copilotRuleThresholds = {
  LOW_TRUCK_SPEED_MPH,
  ETA_SLIP_MIN_PREDICTED_MINUTES,
  DRUM_TIME_WARNING_BUFFER_MINUTES,
  DRUM_TIME_WARNING_RATIO,
  LOW_MATERIAL_THRESHOLD_PCT,
  IDLE_ALERT_AFTER_MINUTES,
};
