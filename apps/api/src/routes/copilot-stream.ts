import { Hono } from "hono";
import { streamSSE } from "hono/streaming";

import type { CopilotStreamEvent, CopilotSuggestion } from "@dcop/types";
import { canAccess } from "@dcop/shared";

import type { ApiEnv } from "../config";
import { createContext } from "../context";
import type { DatabaseClients } from "@dcop/db";
import type { ApiRuntimeState } from "../state";
import { runSchedulerHelper } from "../lib/copilot/agents/scheduler-helper";
import { mapGeneratedToCopilotSuggestion, type GeneratedSuggestion } from "../lib/copilot/shared";

export function createCopilotStreamRoutes(deps: {
  env: ApiEnv;
  clients: DatabaseClients;
  state: ApiRuntimeState;
}) {
  const app = new Hono();

  app.post("/api/copilot/stream-generate", async (c) => {
    const ctx = await createContext({
      env: deps.env,
      clients: deps.clients,
      request: c.req.raw,
      state: deps.state,
    });

    if (!ctx.session) {
      return c.json({ error: "Authentication required" }, 401);
    }
    if (!canAccess(ctx.session, "copilot", "write")) {
      return c.json({ error: "Missing permission: copilot:write" }, 403);
    }

    const body: Record<string, unknown> = await c.req.json().catch(() => ({}));
    const planningDate = typeof body.planningDate === "string" ? body.planningDate : "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(planningDate)) {
      return c.json({ error: "Invalid planningDate (expected YYYY-MM-DD)" }, 400);
    }

    return streamSSE(c, async (stream) => {
      const collected: CopilotSuggestion[] = [];
      let eventId = 0;

      let completeEvent: CopilotStreamEvent | null = null;

      try {
        for await (const event of runSchedulerHelper(ctx, planningDate)) {
          // Hold back the "complete" event until after persistence
          if (event.type === "complete") {
            completeEvent = event;
            continue;
          }

          await stream.writeSSE({
            id: String(eventId++),
            event: event.type,
            data: JSON.stringify(event),
          });

          if (event.type === "suggestion") {
            const s = event.suggestion;
            collected.push(
              mapGeneratedToCopilotSuggestion(
                {
                  title: s.title,
                  severity: s.severity,
                  description: s.description,
                  reasoning: s.reasoning,
                  confidence: s.confidence,
                  action: s.action as GeneratedSuggestion["action"],
                  relatedEntities: s.relatedEntities,
                } as GeneratedSuggestion,
                planningDate,
                ctx.tenantId,
                ctx.env.AI_GATEWAY_MODEL ?? "unknown",
              ),
            );
          }
        }
      } catch (err) {
        await stream.writeSSE({
          id: String(eventId++),
          event: "error",
          data: JSON.stringify({
            type: "error",
            message: err instanceof Error ? err.message : "Internal server error",
          }),
        });
      }

      // Persist suggestions BEFORE sending the "complete" event so the
      // page refresh (triggered by "complete") finds them in the DB.
      if (collected.length > 0) {
        try {
          await ctx.repositories.dispatcher.replaceScheduleSuggestionsForDate(
            ctx.tenantId,
            planningDate,
            collected,
          );
        } catch {
          await stream.writeSSE({
            id: String(eventId++),
            event: "error",
            data: JSON.stringify({
              type: "error",
              message: "Suggestions generated but failed to save. Please try again.",
            }),
          });
        }
      }

      // Now send the "complete" event so the client can safely refresh
      if (completeEvent) {
        await stream.writeSSE({
          id: String(eventId++),
          event: completeEvent.type,
          data: JSON.stringify(completeEvent),
        });
      }
    });
  });

  return app;
}
