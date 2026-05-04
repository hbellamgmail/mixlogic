import type { CopilotSuggestion } from "@dcop/types";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

import type { Context } from "../../context";
import {
  type GeneratedSuggestion,
  type PlanningSnapshot,
  RESPONSE_JSON_SCHEMA,
  buildDeterministicCoverageFallback,
  buildSnapshotPrompt,
  generatedActionSchema,
  generatedResponseSchema,
  generatedSuggestionSchema,
  mapGeneratedToCopilotSuggestion,
  mapPlanningSnapshot,
  validateSuggestionAgainstSnapshot,
} from "./shared";

/* ------------------------------------------------------------------ */
/*  Minimax / loose-format normalization                               */
/* ------------------------------------------------------------------ */

const minimaxSuggestionSchema = z.object({
  id: z.string().optional(),
  actionType: z.enum([
    "reassign_driver",
    "change_driver_start_time",
    "move_order_to_plant",
    "flag_capacity_gap",
  ]),
  targetId: z.string().optional(),
  targetEntityId: z.string().optional(),
  targetName: z.string().optional(),
  targetEntityName: z.string().optional(),
  targetPlantId: z.string().optional(),
  targetPlantName: z.string().optional(),
  currentStartTime: z.string().optional(),
  newStartTime: z.string().optional(),
  reason: z.string().optional(),
  details: z.record(z.unknown()).optional(),
  priority: z.enum(["high", "medium", "low"]).optional(),
});

const minimaxResponseSchema = z.object({
  suggestions: z.array(minimaxSuggestionSchema).max(8),
});

function mapPriorityToSeverity(priority?: "high" | "medium" | "low"): CopilotSuggestion["severity"] {
  if (priority === "high") return "warning";
  if (priority === "medium") return "warning";
  return "info";
}

function mapPriorityToConfidence(priority?: "high" | "medium" | "low") {
  if (priority === "high") return 0.84;
  if (priority === "medium") return 0.72;
  return 0.58;
}

function titleFromAction(actionType: GeneratedSuggestion["action"]["type"], targetName?: string) {
  const base = actionType.replace(/_/g, " ");
  return targetName ? `${base}: ${targetName}` : base;
}

function normalizeGeneratedResponse(parsed: unknown, planningDate: string) {
  const valid = generatedResponseSchema.safeParse(parsed);
  if (valid.success) {
    return valid.data;
  }

  const minimax = minimaxResponseSchema.safeParse(parsed);
  if (!minimax.success) {
    throw valid.error;
  }

  return generatedResponseSchema.parse({
    suggestions: minimax.data.suggestions.map((suggestion) => {
      const details = suggestion.details ?? {};
      const targetId = suggestion.targetId ?? suggestion.targetEntityId;
      const targetName = suggestion.targetName ?? suggestion.targetEntityName;
      const reason =
        suggestion.reason ??
        (typeof details.reason === "string"
          ? details.reason
          : `Suggested ${suggestion.actionType.replace(/_/g, " ")} for ${targetName ?? targetId ?? "the target"}.`);

      const action: z.infer<typeof generatedActionSchema> = {
        type: suggestion.actionType,
        summary: reason,
        planningDate,
      };

      const relatedEntities: z.infer<typeof generatedSuggestionSchema>["relatedEntities"] = {};

      if (suggestion.actionType === "reassign_driver") {
        action.workerId = targetId;
        action.toPlantId = suggestion.targetPlantId ?? (typeof details.toPlant === "string" ? details.toPlant : undefined);
        action.toStartTime = suggestion.newStartTime ?? (typeof details.startTime === "string" ? details.startTime : undefined);
        action.fromPlantId = typeof details.fromPlant === "string" ? details.fromPlant : undefined;
        relatedEntities.plantIds = [
          action.fromPlantId,
          action.toPlantId,
        ].filter((value): value is string => !!value);
      } else if (suggestion.actionType === "change_driver_start_time") {
        action.workerId = targetId;
        action.fromStartTime = suggestion.currentStartTime ?? (typeof details.currentStartTime === "string" ? details.currentStartTime : undefined);
        action.toStartTime = suggestion.newStartTime ?? (typeof details.proposedStartTime === "string" ? details.proposedStartTime : undefined);
      } else if (suggestion.actionType === "move_order_to_plant") {
        action.orderId = targetId;
        action.fromPlantId = typeof details.fromPlant === "string" ? details.fromPlant : undefined;
        action.toPlantId = suggestion.targetPlantId ?? (typeof details.toPlant === "string" ? details.toPlant : undefined);
        relatedEntities.orderIds = targetId ? [targetId] : undefined;
        relatedEntities.plantIds = [
          action.fromPlantId,
          action.toPlantId,
        ].filter((value): value is string => !!value);
      } else if (suggestion.actionType === "flag_capacity_gap") {
        action.plantId = targetId;
        relatedEntities.plantIds = targetId ? [targetId] : undefined;
      }

      return {
        title: titleFromAction(suggestion.actionType, targetName),
        severity: mapPriorityToSeverity(suggestion.priority),
        description: reason,
        reasoning: reason,
        confidence: mapPriorityToConfidence(suggestion.priority),
        action,
        relatedEntities,
      };
    }),
  });
}

/* ------------------------------------------------------------------ */
/*  OpenRouter HTTP client                                             */
/* ------------------------------------------------------------------ */

function parseModelText(content: unknown) {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === "string") return part;
        if (part && typeof part === "object" && "text" in part && typeof part.text === "string") {
          return part.text;
        }
        return "";
      })
      .join("\n");
  }
  return "";
}

function extractJsonPayload(text: string) {
  const trimmed = text.trim();
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace < 0 || lastBrace <= firstBrace) {
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Model did not return JSON output.",
    });
  }
  return trimmed.slice(firstBrace, lastBrace + 1);
}

async function postOpenRouterRequest(
  ctx: Context,
  body: Record<string, unknown>,
) {
  const baseUrl = "https://ai-gateway.vercel.sh/v1";
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${ctx.env.AI_GATEWAY_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const text = await response.text();
  if (!response.ok) {
    throw new Error(`OpenRouter request failed (${response.status}): ${text}`);
  }

  return JSON.parse(text) as {
    choices?: Array<{
      message?: {
        content?: unknown;
      };
    }>;
  };
}

async function generateFromModel(ctx: Context, snapshot: PlanningSnapshot) {
  if (!ctx.env.AI_GATEWAY_API_KEY) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: "AI_GATEWAY_API_KEY is not configured.",
    });
  }

  if (!ctx.env.AI_GATEWAY_MODEL) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: "AI_GATEWAY_MODEL is not configured.",
    });
  }

  const messages = [
    {
      role: "system",
      content: "Return only valid JSON that matches the requested schema.",
    },
    {
      role: "user",
      content: buildSnapshotPrompt(snapshot),
    },
  ];

  try {
    const structured = await postOpenRouterRequest(ctx, {
      model: ctx.env.AI_GATEWAY_MODEL,
      temperature: 0.2,
      messages,
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "schedule_suggestions",
          strict: true,
          schema: RESPONSE_JSON_SCHEMA,
        },
      },
    });

    const text = parseModelText(structured.choices?.[0]?.message?.content);
    const parsed = JSON.parse(extractJsonPayload(text));
    try {
      return normalizeGeneratedResponse(parsed, snapshot.planningDate);
    } catch (error) {
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: `Structured model output did not match schema: ${JSON.stringify(parsed).slice(0, 2000)}`,
        cause: error,
      });
    }
  } catch {
    const fallback = await postOpenRouterRequest(ctx, {
      model: ctx.env.AI_GATEWAY_MODEL,
      temperature: 0.2,
      messages,
      response_format: {
        type: "json_object",
      },
    });

    const text = parseModelText(fallback.choices?.[0]?.message?.content);
    const parsed = JSON.parse(extractJsonPayload(text));
    try {
      return normalizeGeneratedResponse(parsed, snapshot.planningDate);
    } catch (error) {
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: `Fallback model output did not match schema: ${JSON.stringify(parsed).slice(0, 2000)}`,
        cause: error,
      });
    }
  }
}

/* ------------------------------------------------------------------ */
/*  Public entry point                                                 */
/* ------------------------------------------------------------------ */

export async function generateScheduleOptimizationSuggestions(
  ctx: Context,
  planningDate: string,
): Promise<CopilotSuggestion[]> {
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
    orders.map((order) => order.id),
  );

  const snapshot = mapPlanningSnapshot({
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

  const generated = await generateFromModel(ctx, snapshot);
  const validSuggestions = generated.suggestions.filter((suggestion) =>
    validateSuggestionAgainstSnapshot(suggestion, snapshot),
  );

  if (validSuggestions.length === 0) {
    return buildDeterministicCoverageFallback(snapshot, ctx.tenantId, ctx.env.AI_GATEWAY_MODEL);
  }

  return validSuggestions.map((suggestion) =>
    mapGeneratedToCopilotSuggestion(suggestion, planningDate, ctx.tenantId, ctx.env.AI_GATEWAY_MODEL!),
  );
}
