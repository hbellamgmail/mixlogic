import { createHash } from "node:crypto";

import type {
  CopilotSuggestion,
  Customer,
  Project,
  Order,
  Plant,
  PlantStaffingDemand,
  ScheduleAssignment,
  Truck,
  Worker,
} from "@dcop/types";
import { z } from "zod";

/* ------------------------------------------------------------------ */
/*  Zod schemas                                                        */
/* ------------------------------------------------------------------ */

export const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const timeSchema = z.string().regex(/^\d{2}:\d{2}$/);

export const generatedActionSchema = z.object({
  type: z.enum([
    "reassign_driver",
    "change_driver_start_time",
    "move_order_to_plant",
    "flag_capacity_gap",
  ]),
  summary: z.string().min(1).max(240),
  planningDate: isoDateSchema,
  workerId: z.string().optional(),
  orderId: z.string().optional(),
  plantId: z.string().optional(),
  fromPlantId: z.string().optional(),
  toPlantId: z.string().optional(),
  fromStartTime: timeSchema.optional(),
  toStartTime: timeSchema.optional(),
  impactedOrderIds: z.array(z.string()).max(12).optional(),
  evidence: z.array(z.string().min(1).max(200)).max(8).optional(),
});

export const generatedSuggestionSchema = z.object({
  title: z.string().min(1).max(140),
  severity: z.enum(["critical", "warning", "info"]),
  description: z.string().min(1).max(320),
  reasoning: z.string().min(1).max(1200),
  confidence: z.number().min(0).max(1),
  action: generatedActionSchema,
  relatedEntities: z.object({
    truckIds: z.array(z.string()).max(12).optional(),
    ticketIds: z.array(z.string()).max(12).optional(),
    orderIds: z.array(z.string()).max(12).optional(),
    plantIds: z.array(z.string()).max(12).optional(),
    customerIds: z.array(z.string()).max(12).optional(),
  }).default({}),
});

export const generatedResponseSchema = z.object({
  suggestions: z.array(generatedSuggestionSchema).max(6),
});

export type GeneratedSuggestion = z.infer<typeof generatedSuggestionSchema>;

export const RESPONSE_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    suggestions: {
      type: "array",
      maxItems: 6,
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          title: { type: "string", minLength: 1, maxLength: 140 },
          severity: { type: "string", enum: ["critical", "warning", "info"] },
          description: { type: "string", minLength: 1, maxLength: 320 },
          reasoning: { type: "string", minLength: 1, maxLength: 1200 },
          confidence: { type: "number", minimum: 0, maximum: 1 },
          action: {
            type: "object",
            additionalProperties: false,
            properties: {
              type: {
                type: "string",
                enum: [
                  "reassign_driver",
                  "change_driver_start_time",
                  "move_order_to_plant",
                  "flag_capacity_gap",
                ],
              },
              summary: { type: "string", minLength: 1, maxLength: 240 },
              planningDate: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
              workerId: { type: "string" },
              orderId: { type: "string" },
              plantId: { type: "string" },
              fromPlantId: { type: "string" },
              toPlantId: { type: "string" },
              fromStartTime: { type: "string", pattern: "^\\d{2}:\\d{2}$" },
              toStartTime: { type: "string", pattern: "^\\d{2}:\\d{2}$" },
              impactedOrderIds: {
                type: "array",
                maxItems: 12,
                items: { type: "string" },
              },
              evidence: {
                type: "array",
                maxItems: 8,
                items: { type: "string", minLength: 1, maxLength: 200 },
              },
            },
            required: ["type", "summary", "planningDate"],
          },
          relatedEntities: {
            type: "object",
            additionalProperties: false,
            properties: {
              truckIds: { type: "array", maxItems: 12, items: { type: "string" } },
              ticketIds: { type: "array", maxItems: 12, items: { type: "string" } },
              orderIds: { type: "array", maxItems: 12, items: { type: "string" } },
              plantIds: { type: "array", maxItems: 12, items: { type: "string" } },
              customerIds: { type: "array", maxItems: 12, items: { type: "string" } },
            },
          },
        },
        required: ["title", "severity", "description", "reasoning", "confidence", "action", "relatedEntities"],
      },
    },
  },
  required: ["suggestions"],
} as const;

/* ------------------------------------------------------------------ */
/*  Planning snapshot                                                  */
/* ------------------------------------------------------------------ */

export interface PlanningSnapshot {
  planningDate: string;
  timezone: string;
  summary: {
    totalOrders: number;
    totalDrivers: number;
    scheduledDrivers: number;
    offDrivers: number;
    unassignedDrivers: number;
    plantsWithCoverageGap: number;
  };
  plants: Array<{
    id: string;
    name: string;
    status: Plant["status"];
    queueCount: number;
    cementSiloPct: number;
  }>;
  coverage: Array<{
    plantId: string;
    plantName: string;
    workersNeeded: number;
    workersAssigned: number;
    gap: number;
  }>;
  drivers: Array<{
    id: string;
    name: string;
    homePlantId: string;
    homePlantName: string;
    defaultStartTime: string;
    hoursRemaining: number | null;
    status: Worker["status"];
    assignment: null | {
      assignmentId: string;
      assignedPlantId: string | null;
      startTime: string | null;
      isOff: boolean;
      truckId: string | null;
    };
  }>;
  trucks: Array<{
    id: string;
    name: string;
    homePlantId: string;
    homePlantName: string;
    status: Truck["status"];
    driverId: string | null;
    currentTicketId: string | null;
    drumCapacityYd: number;
  }>;
  orders: Array<{
    id: string;
    orderNumber: string;
    customerId: string;
    customerName: string;
    projectId: string;
    projectCode: string;
    plantId: string;
    plantName: string;
    requestedTime: string;
    quantityOrdered: number;
    quantityDelivered: number;
    remainingQuantity: number;
    loadSize: number | null;
    loadSpacingMin: number | null;
    priority: Order["priority"];
    status: Order["status"];
    ticketCount: number;
    holdReason: string | null;
    specialInstructions: string | null;
  }>;
}

function formatIsoTime(value: Date) {
  return value.toISOString();
}

function computeHoursRemaining(worker: Worker) {
  if (worker.hoursDailyLimit == null || worker.hoursUsedToday == null) {
    return null;
  }
  return Math.max(0, worker.hoursDailyLimit - worker.hoursUsedToday);
}

export function mapPlanningSnapshot(args: {
  planningDate: string;
  timezone: string;
  plants: Plant[];
  demands: PlantStaffingDemand[];
  assignments: ScheduleAssignment[];
  workers: Worker[];
  trucks: Truck[];
  orders: Order[];
  projects: Project[];
  customers: Customer[];
  ticketCounts: Record<string, number>;
}): PlanningSnapshot {
  const plantMap = new Map(args.plants.map((plant) => [plant.id, plant]));
  const workerMap = new Map(args.workers.map((worker) => [worker.id, worker]));
  const projectMap = new Map(args.projects.map((project) => [project.id, project]));
  const customerMap = new Map(args.customers.map((customer) => [customer.id, customer]));
  const assignmentByWorkerId = new Map(args.assignments.map((assignment) => [assignment.workerId, assignment]));

  const coverage = args.demands
    .filter((demand) => demand.workerType === "driver")
    .map((demand) => {
      const assignedDrivers = args.assignments.filter(
        (assignment) =>
          !assignment.isOff &&
          assignment.assignedPlantId === demand.plantId &&
          workerMap.get(assignment.workerId)?.workerType === "driver",
      ).length;
      const plant = plantMap.get(demand.plantId);
      return {
        plantId: demand.plantId,
        plantName: plant?.name ?? demand.plantId,
        workersNeeded: demand.workersNeeded,
        workersAssigned: assignedDrivers,
        gap: assignedDrivers - demand.workersNeeded,
      };
    });

  const drivers = args.workers
    .filter((worker) => worker.workerType === "driver" && worker.status === "active")
    .map((worker) => {
      const assignment = assignmentByWorkerId.get(worker.id) ?? null;
      const homePlant = plantMap.get(worker.homePlantId);
      return {
        id: worker.id,
        name: `${worker.firstName} ${worker.lastName}`,
        homePlantId: worker.homePlantId,
        homePlantName: homePlant?.name ?? worker.homePlantId,
        defaultStartTime: worker.defaultStartTime,
        hoursRemaining: computeHoursRemaining(worker),
        status: worker.status,
        assignment: assignment
          ? {
              assignmentId: assignment.id,
              assignedPlantId: assignment.assignedPlantId,
              startTime: assignment.startTime,
              isOff: assignment.isOff,
              truckId: assignment.truckId,
            }
          : null,
      };
    });

  const trucks = args.trucks.map((truck) => {
    const homePlant = plantMap.get(truck.homePlantId);
    return {
      id: truck.id,
      name: truck.name,
      homePlantId: truck.homePlantId,
      homePlantName: homePlant?.name ?? truck.homePlantId,
      status: truck.status,
      driverId: truck.driverId,
      currentTicketId: truck.currentTicketId,
      drumCapacityYd: truck.drumCapacityYd,
    };
  });

  const orders = args.orders.map((order) => {
    const plant = plantMap.get(order.plantId);
    const project = projectMap.get(order.projectId);
    const customer = customerMap.get(order.customerId);
    return {
      id: order.id,
      orderNumber: order.orderNumber,
      customerId: order.customerId,
      customerName: customer?.name ?? order.customerId,
      projectId: order.projectId,
      projectCode: project?.code ?? order.projectId,
      plantId: order.plantId,
      plantName: plant?.name ?? order.plantId,
      requestedTime: formatIsoTime(order.requestedTime),
      quantityOrdered: order.quantityOrdered,
      quantityDelivered: order.quantityDelivered,
      remainingQuantity: Math.max(0, order.quantityOrdered - order.quantityDelivered),
      loadSize: order.loadSize,
      loadSpacingMin: order.loadSpacingMin,
      priority: order.priority,
      status: order.status,
      ticketCount: args.ticketCounts[order.id] ?? 0,
      holdReason: order.holdReason,
      specialInstructions: order.specialInstructions,
    };
  });

  return {
    planningDate: args.planningDate,
    timezone: args.timezone,
    summary: {
      totalOrders: orders.length,
      totalDrivers: drivers.length,
      scheduledDrivers: drivers.filter((driver) => driver.assignment && !driver.assignment.isOff).length,
      offDrivers: drivers.filter((driver) => driver.assignment?.isOff).length,
      unassignedDrivers: drivers.filter((driver) => !driver.assignment).length,
      plantsWithCoverageGap: coverage.filter((item) => item.gap < 0).length,
    },
    plants: args.plants.map((plant) => ({
      id: plant.id,
      name: plant.name,
      status: plant.status,
      queueCount: plant.batchQueueCount,
      cementSiloPct: plant.cementSiloPct,
    })),
    coverage,
    drivers,
    trucks,
    orders,
  };
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

export function normalizeIdList(values: string[] | undefined, allowed: Set<string>) {
  if (!values || values.length === 0) return undefined;
  const unique = Array.from(new Set(values.filter((value) => allowed.has(value))));
  return unique.length > 0 ? unique : undefined;
}

export function buildDeterministicSuggestionId(planningDate: string, suggestion: GeneratedSuggestion) {
  const seed = JSON.stringify({
    planningDate,
    title: suggestion.title,
    action: suggestion.action,
    relatedEntities: suggestion.relatedEntities,
  });
  const hash = createHash("sha256").update(seed).digest("hex").slice(0, 16);
  return `cop-sched-${planningDate}-${hash}`;
}

export function validateSuggestionAgainstSnapshot(
  suggestion: GeneratedSuggestion,
  snapshot: PlanningSnapshot,
) {
  if (suggestion.action.planningDate !== snapshot.planningDate) {
    return false;
  }

  const workerIds = new Set(snapshot.drivers.map((driver) => driver.id));
  const orderIds = new Set(snapshot.orders.map((order) => order.id));
  const plantIds = new Set(snapshot.plants.map((plant) => plant.id));
  const truckIds = new Set(snapshot.trucks.map((truck) => truck.id));
  const customerIds = new Set(snapshot.orders.map((order) => order.customerId));

  switch (suggestion.action.type) {
    case "reassign_driver":
      if (!suggestion.action.workerId || !workerIds.has(suggestion.action.workerId)) return false;
      if (!suggestion.action.toPlantId || !plantIds.has(suggestion.action.toPlantId)) return false;
      break;
    case "change_driver_start_time":
      if (!suggestion.action.workerId || !workerIds.has(suggestion.action.workerId)) return false;
      if (!suggestion.action.toStartTime) return false;
      break;
    case "move_order_to_plant":
      if (!suggestion.action.orderId || !orderIds.has(suggestion.action.orderId)) return false;
      if (!suggestion.action.toPlantId || !plantIds.has(suggestion.action.toPlantId)) return false;
      break;
    case "flag_capacity_gap":
      if (!suggestion.action.plantId || !plantIds.has(suggestion.action.plantId)) return false;
      break;
  }

  suggestion.relatedEntities = {
    truckIds: normalizeIdList(suggestion.relatedEntities.truckIds, truckIds),
    ticketIds: undefined,
    orderIds: normalizeIdList(
      suggestion.relatedEntities.orderIds ?? suggestion.action.impactedOrderIds,
      orderIds,
    ),
    plantIds: normalizeIdList(
      suggestion.relatedEntities.plantIds ?? [
        suggestion.action.plantId,
        suggestion.action.fromPlantId,
        suggestion.action.toPlantId,
      ].filter((value): value is string => !!value),
      plantIds,
    ),
    customerIds: normalizeIdList(suggestion.relatedEntities.customerIds, customerIds),
  };

  return true;
}

export function buildSnapshotPrompt(snapshot: PlanningSnapshot) {
  return [
    "You are the ReadyMix Copilot planning assistant for a ready-mix concrete dispatcher.",
    "Generate at most 6 actionable schedule suggestions for a live demo.",
    "Use only IDs that appear in the planning snapshot.",
    "Favor suggestions that are easy for a dispatcher to understand quickly.",
    "Allowed action types:",
    "- reassign_driver: move a driver to another plant for the day",
    "- change_driver_start_time: shift one driver's start time",
    "- move_order_to_plant: recommend moving an order to another plant",
    "- flag_capacity_gap: call out an uncovered capacity problem",
    "Do not invent new trucks, drivers, plants, orders, or tickets.",
    "Do not recommend automatic execution.",
    "If there is no meaningful action, return an empty suggestions array.",
    "Reasoning must be concise, operational, and human-readable.",
    "",
    JSON.stringify(snapshot, null, 2),
  ].join("\n");
}

export function buildDeterministicCoverageFallback(
  snapshot: PlanningSnapshot,
  tenantId: string,
  model: string | undefined,
): CopilotSuggestion[] {
  const suggestions: CopilotSuggestion[] = [];
  const modelLabel = model ?? "deterministic-fallback";

  // --- Scenario 1: Coverage gap exists ---
  const gap = snapshot.coverage.find((item) => item.gap < 0);
  if (gap) {
    const availableDriver = snapshot.drivers.find((driver) => {
      if (driver.assignment?.isOff) return false;
      return !driver.assignment || driver.assignment.assignedPlantId !== gap.plantId;
    });

    if (availableDriver) {
      suggestions.push(mapGeneratedToCopilotSuggestion({
        title: `Reassign driver: ${availableDriver.name}`,
        severity: "warning",
        description: `${gap.plantName} is short ${Math.abs(gap.gap)} driver(s). Reassign ${availableDriver.name} to cover the gap.`,
        reasoning: `${gap.plantName} needs ${gap.workersNeeded} drivers and only has ${gap.workersAssigned}. ${availableDriver.name} is available for reassignment.`,
        confidence: 0.88,
        action: {
          type: "reassign_driver",
          summary: `Assign ${availableDriver.name} to ${gap.plantName} for ${snapshot.planningDate}.`,
          planningDate: snapshot.planningDate,
          workerId: availableDriver.id,
          toPlantId: gap.plantId,
          toStartTime: availableDriver.assignment?.startTime ?? availableDriver.defaultStartTime,
        },
        relatedEntities: { plantIds: [gap.plantId] },
      }, snapshot.planningDate, tenantId, modelLabel));
    }

    suggestions.push(mapGeneratedToCopilotSuggestion({
      title: `Flag capacity gap: ${gap.plantName}`,
      severity: "warning",
      description: `${gap.plantName} is short ${Math.abs(gap.gap)} driver(s) for ${snapshot.planningDate}.`,
      reasoning: `${gap.plantName} needs ${gap.workersNeeded} drivers and only has ${gap.workersAssigned} assigned. This should stay visible even if the dispatcher rejects the reassignment suggestion.`,
      confidence: 0.9,
      action: {
        type: "flag_capacity_gap",
        summary: `Review capacity gap at ${gap.plantName}.`,
        planningDate: snapshot.planningDate,
        plantId: gap.plantId,
      },
      relatedEntities: { plantIds: [gap.plantId] },
    }, snapshot.planningDate, tenantId, modelLabel));
  }

  // --- Scenario 2: Unassigned drivers available (even if coverage is met) ---
  if (suggestions.length === 0) {
    const unassignedDrivers = snapshot.drivers.filter(
      (d) => !d.assignment && d.status === "active",
    );
    const coveredPlants = snapshot.coverage.filter((c) => c.gap >= 0 && c.workersNeeded > 0);

    if (unassignedDrivers.length > 0 && coveredPlants.length > 0) {
      const driver = unassignedDrivers[0];
      // Suggest assigning to the plant with the tightest margin (gap closest to 0)
      const tightestPlant = coveredPlants.sort((a, b) => a.gap - b.gap)[0];

      suggestions.push(mapGeneratedToCopilotSuggestion({
        title: `Assign idle driver: ${driver.name}`,
        severity: "info",
        description: `${driver.name} is unassigned. Consider assigning to ${tightestPlant.plantName} for additional coverage.`,
        reasoning: `Coverage is met, but ${driver.name} has no assignment. ${tightestPlant.plantName} has the tightest driver margin (${tightestPlant.workersAssigned}/${tightestPlant.workersNeeded}). Adding a flex driver improves resilience.`,
        confidence: 0.7,
        action: {
          type: "reassign_driver",
          summary: `Assign ${driver.name} to ${tightestPlant.plantName} as flex coverage for ${snapshot.planningDate}.`,
          planningDate: snapshot.planningDate,
          workerId: driver.id,
          toPlantId: tightestPlant.plantId,
          toStartTime: driver.defaultStartTime,
        },
        relatedEntities: { plantIds: [tightestPlant.plantId] },
      }, snapshot.planningDate, tenantId, modelLabel));
    }
  }

  // --- Scenario 3: Low truck-to-demand ratio ---
  if (snapshot.orders.length > 0) {
    const totalRemainingYards = snapshot.orders.reduce((sum, o) => sum + o.remainingQuantity, 0);
    const activeTrucks = snapshot.trucks.filter((t) => t.status !== "down");
    const totalCapacity = activeTrucks.reduce((sum, t) => sum + t.drumCapacityYd, 0);

    // Flag if active truck fleet requires 5+ trips per truck to fulfill demand
    if (totalCapacity > 0 && totalRemainingYards / totalCapacity >= 5) {
      const tripsNeeded = Math.ceil(totalRemainingYards / totalCapacity);
      const plantId = snapshot.orders[0]?.plantId ?? snapshot.plants[0]?.id;
      if (plantId) {
        suggestions.push(mapGeneratedToCopilotSuggestion({
          title: "Fleet capacity constraint",
          severity: activeTrucks.length <= 1 ? "warning" : "info",
          description: `${totalRemainingYards} yards remaining across ${snapshot.orders.length} order(s) with ${activeTrucks.length} active truck(s). Estimated ${tripsNeeded}+ trips needed.`,
          reasoning: `Active fleet has ${totalCapacity} yards capacity per trip. Fulfilling ${totalRemainingYards} yards requires ~${tripsNeeded} trips. ${activeTrucks.length <= 1 ? "Single-truck fleet creates a delivery bottleneck with no backup." : "Consider whether delivery timeline is achievable."}`,
          confidence: 0.75,
          action: {
            type: "flag_capacity_gap",
            summary: `Review truck capacity for ${snapshot.planningDate} — ${tripsNeeded}+ trips needed.`,
            planningDate: snapshot.planningDate,
            plantId,
          },
          relatedEntities: {
            plantIds: [plantId],
            truckIds: activeTrucks.map((t) => t.id),
            orderIds: snapshot.orders.map((o) => o.id),
          },
        }, snapshot.planningDate, tenantId, modelLabel));
      }
    }
  }

  return suggestions;
}

export function mapGeneratedToCopilotSuggestion(
  suggestion: GeneratedSuggestion,
  planningDate: string,
  tenantId: string,
  model: string,
): CopilotSuggestion {
  return {
    id: buildDeterministicSuggestionId(planningDate, suggestion),
    tenantId,
    timestamp: new Date(),
    type: "schedule_optimization",
    severity: suggestion.severity,
    title: suggestion.title,
    description: suggestion.description,
    reasoning: suggestion.reasoning,
    confidence: suggestion.confidence,
    suggestedAction: {
      ...suggestion.action,
      model,
      generatedAt: new Date().toISOString(),
    },
    relatedEntities: suggestion.relatedEntities,
    dispatcherResponse: "pending",
    dispatcherModification: null,
    respondedAt: null,
  };
}
