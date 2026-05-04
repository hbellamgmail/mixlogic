import { generateText, streamText, stepCountIs, tool } from "ai";
import { z } from "zod";

import type { CopilotStreamEvent } from "@dcop/types";
import { createLogger } from "@dcop/shared";

import type { Context } from "../../../context";

const logger = createLogger("copilot:scheduler-helper");
import { createCopilotProvider, getCopilotModelId } from "../ai-provider";
import {
  type GeneratedSuggestion,
  type PlanningSnapshot,
  RESPONSE_JSON_SCHEMA,
  buildDeterministicCoverageFallback,
  buildDeterministicSuggestionId,
  generatedResponseSchema,
  mapPlanningSnapshot,
  validateSuggestionAgainstSnapshot,
} from "../shared";

/* ------------------------------------------------------------------ */
/*  Tool definitions                                                   */
/* ------------------------------------------------------------------ */

function defineTools(ctx: Context, planningDate: string) {
  return {
    getOrders: tool({
      description: "Load all orders for the planning date with per-plant breakdown, priority, and status.",
      inputSchema: z.object({ planningDate: z.string().describe("YYYY-MM-DD") }),
      execute: async ({ planningDate: date }: { planningDate: string }) => {
        const [orders, projects, customers] = await Promise.all([
          ctx.repositories.order.listByDate(ctx.tenantId, date),
          ctx.repositories.project.listByTenant(ctx.tenantId),
          ctx.repositories.customer.listByTenant(ctx.tenantId),
        ]);
        const projectMap = new Map(projects.map((p) => [p.id, p]));
        const custMap = new Map(customers.map((c) => [c.id, c]));

        const byPlant = new Map<string, { plantId: string; plantName: string; count: number }>();
        const statusCounts: Record<string, number> = {};
        const priorityCounts: Record<string, number> = {};

        for (const o of orders) {
          const entry = byPlant.get(o.plantId) ?? { plantId: o.plantId, plantName: o.plantId, count: 0 };
          entry.count++;
          byPlant.set(o.plantId, entry);
          statusCounts[o.status] = (statusCounts[o.status] ?? 0) + 1;
          priorityCounts[o.priority] = (priorityCounts[o.priority] ?? 0) + 1;
        }

        return {
          totalOrders: orders.length,
          byPlant: Array.from(byPlant.values()),
          byPriority: priorityCounts,
          byStatus: statusCounts,
          orders: orders.map((o) => ({
            id: o.id,
            orderNumber: o.orderNumber,
            plantId: o.plantId,
            customerName: custMap.get(o.customerId)?.name ?? o.customerId,
            projectCode: projectMap.get(o.projectId)?.code ?? o.projectId,
            requestedTime: o.requestedTime.toISOString(),
            quantityOrdered: o.quantityOrdered,
            remainingQuantity: Math.max(0, o.quantityOrdered - o.quantityDelivered),
            priority: o.priority,
            status: o.status,
          })),
        };
      },
    }),

    getDriverCoverage: tool({
      description: "Check per-plant driver staffing demand vs assigned drivers, showing gaps.",
      inputSchema: z.object({ planningDate: z.string().describe("YYYY-MM-DD") }),
      execute: async ({ planningDate: date }: { planningDate: string }) => {
        const [demands, assignments, workers, plants] = await Promise.all([
          ctx.repositories.plantStaffingDemand.listByDate(ctx.tenantId, date),
          ctx.repositories.scheduleAssignment.listByDate(ctx.tenantId, date),
          ctx.repositories.worker.listByTenant(ctx.tenantId),
          ctx.repositories.plant.listByTenant(ctx.tenantId),
        ]);
        const plantMap = new Map(plants.map((p) => [p.id, p]));
        const workerMap = new Map(workers.map((w) => [w.id, w]));

        const coverage = demands
          .filter((d) => d.workerType === "driver")
          .map((d) => {
            const assigned = assignments.filter(
              (a) =>
                !a.isOff &&
                a.assignedPlantId === d.plantId &&
                workerMap.get(a.workerId)?.workerType === "driver",
            ).length;
            return {
              plantId: d.plantId,
              plantName: plantMap.get(d.plantId)?.name ?? d.plantId,
              workersNeeded: d.workersNeeded,
              workersAssigned: assigned,
              gap: assigned - d.workersNeeded,
            };
          });

        return {
          plants: coverage,
          totalNeeded: coverage.reduce((sum, c) => sum + c.workersNeeded, 0),
          totalAssigned: coverage.reduce((sum, c) => sum + c.workersAssigned, 0),
          plantsWithGaps: coverage.filter((c) => c.gap < 0).length,
        };
      },
    }),

    getAvailableDrivers: tool({
      description: "List active drivers with their assignment status, home plant, and hours remaining.",
      inputSchema: z.object({ planningDate: z.string().describe("YYYY-MM-DD") }),
      execute: async ({ planningDate: date }: { planningDate: string }) => {
        const [workers, assignments, plants] = await Promise.all([
          ctx.repositories.worker.listByTenant(ctx.tenantId),
          ctx.repositories.scheduleAssignment.listByDate(ctx.tenantId, date),
          ctx.repositories.plant.listByTenant(ctx.tenantId),
        ]);
        const plantMap = new Map(plants.map((p) => [p.id, p]));
        const assignmentByWorker = new Map(assignments.map((a) => [a.workerId, a]));

        const drivers = workers
          .filter((w) => w.workerType === "driver" && w.status === "active")
          .map((w) => {
            const a = assignmentByWorker.get(w.id);
            const hoursRemaining =
              w.hoursDailyLimit != null && w.hoursUsedToday != null
                ? Math.max(0, w.hoursDailyLimit - w.hoursUsedToday)
                : null;

            return {
              id: w.id,
              name: `${w.firstName} ${w.lastName}`,
              homePlantId: w.homePlantId,
              homePlantName: plantMap.get(w.homePlantId)?.name ?? w.homePlantId,
              defaultStartTime: w.defaultStartTime,
              hoursRemaining,
              isAssigned: !!a && !a.isOff,
              isOff: a?.isOff ?? false,
              assignedPlantId: a?.assignedPlantId ?? null,
              assignedPlantName: a?.assignedPlantId ? (plantMap.get(a.assignedPlantId)?.name ?? a.assignedPlantId) : null,
              startTime: a?.startTime ?? null,
            };
          });

        return {
          totalDrivers: drivers.length,
          assigned: drivers.filter((d) => d.isAssigned).length,
          off: drivers.filter((d) => d.isOff).length,
          unassigned: drivers.filter((d) => !d.isAssigned && !d.isOff).length,
          drivers,
        };
      },
    }),

    getTruckAvailability: tool({
      description: "Get fleet status: how many trucks are idle, down, at plant, or en route.",
      inputSchema: z.object({}),
      execute: async () => {
        const [trucks, plants] = await Promise.all([
          ctx.repositories.truck.listByTenant(ctx.tenantId),
          ctx.repositories.plant.listByTenant(ctx.tenantId),
        ]);
        const plantMap = new Map(plants.map((p) => [p.id, p]));
        const statusCounts: Record<string, number> = {};
        for (const t of trucks) {
          statusCounts[t.status] = (statusCounts[t.status] ?? 0) + 1;
        }

        return {
          totalTrucks: trucks.length,
          byStatus: statusCounts,
          withDriver: trucks.filter((t) => t.driverId).length,
          trucks: trucks.map((t) => ({
            id: t.id,
            name: t.name,
            homePlantId: t.homePlantId,
            homePlantName: plantMap.get(t.homePlantId)?.name ?? t.homePlantId,
            status: t.status,
            driverId: t.driverId,
            drumCapacityYd: t.drumCapacityYd,
          })),
        };
      },
    }),

    getPlantStatus: tool({
      description: "Check plant operational status, batch queue counts, and cement silo levels.",
      inputSchema: z.object({}),
      execute: async () => {
        const plants = await ctx.repositories.plant.listByTenant(ctx.tenantId);
        return {
          totalPlants: plants.length,
          plants: plants.map((p) => ({
            id: p.id,
            name: p.name,
            status: p.status,
            queueCount: p.batchQueueCount,
            cementSiloPct: p.cementSiloPct,
          })),
        };
      },
    }),
  };
}

/* ------------------------------------------------------------------ */
/*  System prompt                                                      */
/* ------------------------------------------------------------------ */

const SYSTEM_PROMPT = `You are the ReadyMix Copilot Scheduler Helper — an AI planning assistant for a ready-mix concrete dispatcher.

Your job is to analyze tomorrow's schedule and recommend actionable changes. You have tools to inspect orders, driver assignments, plant coverage, truck availability, and plant status.

## Workflow
1. Start by checking driver coverage to identify any staffing gaps.
2. Load orders to understand demand distribution across plants.
3. Check available drivers to find candidates for reassignment.
4. If needed, check truck availability and plant status for additional context.
5. Based on your analysis, reason about which optimizations to recommend.

## Rules
- Only reference real entity IDs from tool results — never invent IDs.
- Each suggestion must have clear, concise reasoning a dispatcher can scan in seconds.
- Favor high-impact, low-risk changes (e.g., reassigning an unassigned driver to cover a gap).
- Do not recommend automatic execution — all suggestions are advisory.
- If the schedule looks well-balanced, say so rather than forcing suggestions.

## Allowed recommendation types
- reassign_driver: move a driver to another plant for the day
- change_driver_start_time: shift a driver's start time
- move_order_to_plant: recommend moving an order to a different plant
- flag_capacity_gap: call out an uncovered capacity problem`;

/* ------------------------------------------------------------------ */
/*  Snapshot builder (for validation pass)                             */
/* ------------------------------------------------------------------ */

async function loadPlanningSnapshot(ctx: Context, planningDate: string): Promise<PlanningSnapshot> {
  const timezone = (await ctx.repositories.tenant.getById(ctx.tenantId))?.timezone ?? "UTC";
  const [orders, assignments, demands, workers, plants, trucks, projects, customers] = await Promise.all([
    ctx.repositories.order.listByDate(ctx.tenantId, planningDate),
    ctx.repositories.scheduleAssignment.listByDate(ctx.tenantId, planningDate),
    ctx.repositories.plantStaffingDemand.listByDate(ctx.tenantId, planningDate),
    ctx.repositories.worker.listByTenant(ctx.tenantId),
    ctx.repositories.plant.listByTenant(ctx.tenantId),
    ctx.repositories.truck.listByTenant(ctx.tenantId),
    ctx.repositories.project.listByTenant(ctx.tenantId),
    ctx.repositories.customer.listByTenant(ctx.tenantId),
  ]);

  const ticketCounts = await ctx.repositories.ticket.ticketCountsByOrderIds(
    ctx.tenantId,
    orders.map((o) => o.id),
  );

  return mapPlanningSnapshot({
    planningDate,
    timezone,
    plants,
    demands,
    assignments,
    workers,
    trucks,
    orders,
    projects,
    customers,
    ticketCounts,
  });
}

/* ------------------------------------------------------------------ */
/*  Entity reference table for Pass 2                                  */
/* ------------------------------------------------------------------ */

function buildEntityReferenceTable(snapshot: PlanningSnapshot): string {
  const lines: string[] = [];

  lines.push("### Plants");
  for (const p of snapshot.plants) {
    lines.push(`- ID: ${p.id} | Name: ${p.name} | Status: ${p.status}`);
  }

  lines.push("");
  lines.push("### Drivers");
  for (const d of snapshot.drivers) {
    const assignedTo = d.assignment?.isOff
      ? "OFF"
      : d.assignment?.assignedPlantId
        ? `assigned to ${d.assignment.assignedPlantId}`
        : "UNASSIGNED";
    lines.push(`- ID: ${d.id} | Name: ${d.name} | Home: ${d.homePlantName} | Status: ${assignedTo}`);
  }

  lines.push("");
  lines.push("### Trucks");
  for (const t of snapshot.trucks) {
    lines.push(`- ID: ${t.id} | Name: ${t.name} | Status: ${t.status} | Capacity: ${t.drumCapacityYd}yd`);
  }

  if (snapshot.orders.length > 0) {
    lines.push("");
    lines.push("### Orders");
    for (const o of snapshot.orders.slice(0, 20)) {
      lines.push(`- ID: ${o.id} | #${o.orderNumber} | Plant: ${o.plantId} | Qty: ${o.quantityOrdered}yd | Status: ${o.status}`);
    }
    if (snapshot.orders.length > 20) {
      lines.push(`  ... and ${snapshot.orders.length - 20} more`);
    }
  }

  lines.push("");
  lines.push("### Coverage");
  for (const c of snapshot.coverage) {
    lines.push(`- Plant ${c.plantId} (${c.plantName}): ${c.workersAssigned}/${c.workersNeeded} drivers (gap: ${c.gap})`);
  }

  return lines.join("\n");
}

/* ------------------------------------------------------------------ */
/*  Main generator                                                     */
/* ------------------------------------------------------------------ */

export async function* runSchedulerHelper(
  ctx: Context,
  planningDate: string,
): AsyncGenerator<CopilotStreamEvent> {
  const startTime = Date.now();

  yield { type: "status", phase: "initializing", message: "Initializing Scheduler Helper agent..." };

  const provider = createCopilotProvider(ctx.env);
  const modelId = getCopilotModelId(ctx.env);
  const tools = defineTools(ctx, planningDate);

  // ----- Pass 1: Agentic reasoning with tool calls -----
  yield { type: "status", phase: "reasoning", message: "Analyzing schedule data with AI agent..." };

  const reasoningResult = streamText({
    model: provider(modelId),
    system: SYSTEM_PROMPT,
    prompt: `Analyze the schedule for planning date ${planningDate}. Use the available tools to gather data, then provide your analysis and recommendations. Think step by step.`,
    tools,
    stopWhen: stepCountIs(5),
    temperature: 0.2,
  });

  let accumulatedReasoning = "";

  for await (const part of reasoningResult.fullStream) {
    switch (part.type) {
      case "text-delta":
        accumulatedReasoning += part.text;
        yield { type: "reasoning", delta: part.text };
        break;
      case "tool-call":
        yield {
          type: "tool_call",
          toolName: part.toolName,
          args: part.input as Record<string, unknown>,
        };
        break;
      case "tool-result": {
        const resultStr = JSON.stringify(part.output);
        const summary = resultStr.length > 200 ? resultStr.slice(0, 200) + "..." : resultStr;
        yield {
          type: "tool_result",
          toolName: part.toolName,
          summary,
          durationMs: 0,
        };
        break;
      }
    }
  }

  // ----- Load snapshot for validation -----
  yield { type: "status", phase: "validating", message: "Loading full planning snapshot for validation..." };
  const snapshot = await loadPlanningSnapshot(ctx, planningDate);

  // ----- Pass 2: Structured output -----
  yield { type: "status", phase: "structuring", message: "Generating structured suggestions..." };

  const entityRef = buildEntityReferenceTable(snapshot);

  const structuredPrompt = [
    "Based on the following analysis of a ready-mix concrete schedule, generate structured optimization suggestions.",
    "",
    "IMPORTANT: You MUST use the exact entity IDs from the reference table below. Do NOT invent IDs.",
    "",
    `Planning date: ${planningDate}`,
    "",
    "## Entity reference (use these exact IDs)",
    entityRef,
    "",
    "## Analysis from Pass 1",
    accumulatedReasoning,
    "",
    "## Output schema",
    JSON.stringify(RESPONSE_JSON_SCHEMA, null, 2),
    "",
    "## Rules",
    "- Return ONLY a valid JSON object. No markdown fences, no explanation, no trailing text.",
    `- action.planningDate must be exactly "${planningDate}".`,
    "- For reassign_driver: action must include workerId and toPlantId from the reference table.",
    "- For change_driver_start_time: action must include workerId and toStartTime (HH:MM).",
    "- For move_order_to_plant: action must include orderId and toPlantId.",
    "- For flag_capacity_gap: action must include plantId.",
    "- Prefer generating suggestions when the analysis identified risks, even if coverage is technically met.",
    "- If the schedule is truly well-balanced with no actionable improvements, return: {\"suggestions\":[]}",
  ].join("\n");

  let parsedResponse: { suggestions: GeneratedSuggestion[] } = { suggestions: [] };

  for (let attempt = 0; attempt < 2; attempt++) {
    const structuredResult = await generateText({
      model: provider(modelId),
      system: "You are a JSON generator. Return only valid JSON matching the requested schema. No markdown fences, no explanation, just the raw JSON object.",
      prompt: attempt === 0
        ? structuredPrompt
        : `${structuredPrompt}\n\nIMPORTANT: Your previous response was not valid JSON. Return ONLY a raw JSON object with a "suggestions" array.`,
      temperature: 0.2,
    });

    let rawText = structuredResult.text.trim();
    if (rawText.startsWith("```")) {
      rawText = rawText.replace(/^```(?:json)?\s*/, "").replace(/```\s*$/, "").trim();
    }

    logger.info(`Pass 2 attempt ${attempt + 1}`, { length: rawText.length, preview: rawText.slice(0, 500) });

    try {
      const parsed = JSON.parse(rawText);
      parsedResponse = generatedResponseSchema.parse(parsed);
      logger.info(`Pass 2 attempt ${attempt + 1} parsed OK`, { suggestionCount: parsedResponse.suggestions.length });
      break;
    } catch (err) {
      logger.warn(`Pass 2 attempt ${attempt + 1} parse failed`, { error: String(err), preview: rawText.slice(0, 300) });
    }
  }

  // ----- Validate and yield suggestions -----
  yield { type: "status", phase: "finalizing", message: "Validating suggestions against live data..." };

  logger.info("Pass 2 suggestions to validate", { count: parsedResponse.suggestions.length });

  const validSuggestions: GeneratedSuggestion[] = [];
  for (const suggestion of parsedResponse.suggestions) {
    if (validateSuggestionAgainstSnapshot(suggestion, snapshot)) {
      validSuggestions.push(suggestion);
    } else {
      logger.warn("Suggestion failed snapshot validation", {
        title: suggestion.title,
        actionType: suggestion.action.type,
        planningDate: suggestion.action.planningDate,
        snapshotPlanningDate: snapshot.planningDate,
        workerId: suggestion.action.workerId,
        plantId: suggestion.action.plantId ?? suggestion.action.toPlantId,
      });
    }
  }

  logger.info("Validation result", { total: parsedResponse.suggestions.length, valid: validSuggestions.length });

  let finalSuggestions: Array<{ id: string; suggestion: GeneratedSuggestion }>;

  if (validSuggestions.length === 0) {
    logger.info("No valid suggestions from Pass 2, trying deterministic fallback", {
      coverageGaps: snapshot.coverage.filter((c) => c.gap < 0).length,
      unassignedDrivers: snapshot.drivers.filter((d) => !d.assignment && d.status === "active").length,
    });
    const fallback = buildDeterministicCoverageFallback(snapshot, ctx.tenantId, modelId);
    finalSuggestions = fallback.map((s) => ({
      id: s.id,
      suggestion: {
        title: s.title,
        severity: s.severity,
        description: s.description,
        reasoning: s.reasoning,
        confidence: s.confidence,
        action: (s.suggestedAction ?? {}) as GeneratedSuggestion["action"],
        relatedEntities: s.relatedEntities,
      },
    }));
  } else {
    finalSuggestions = validSuggestions.map((s) => ({
      id: buildDeterministicSuggestionId(planningDate, s),
      suggestion: s,
    }));
  }

  for (const { id, suggestion } of finalSuggestions) {
    yield {
      type: "suggestion",
      suggestion: {
        id,
        title: suggestion.title,
        severity: suggestion.severity,
        description: suggestion.description,
        reasoning: suggestion.reasoning,
        confidence: suggestion.confidence,
        action: suggestion.action,
        relatedEntities: suggestion.relatedEntities,
      },
    };
  }

  yield {
    type: "complete",
    planningDate,
    totalSuggestions: finalSuggestions.length,
    durationMs: Date.now() - startTime,
  };
}
