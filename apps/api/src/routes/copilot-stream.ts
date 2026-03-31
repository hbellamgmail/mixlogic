import { Hono } from "hono";
import { streamSSE } from "hono/streaming";

import type { CopilotSuggestion } from "@dcop/types";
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

      try {
        for await (const event of runSchedulerHelper(ctx, planningDate)) {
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

      // Persist suggestions after streaming completes
      if (collected.length > 0) {
        try {
          await ctx.repositories.dispatcher.replaceScheduleSuggestionsForDate(
            ctx.tenantId,
            planningDate,
            collected,
          );
        } catch {
          // Suggestions already streamed to client; persistence failure is non-fatal
        }
      }
    });
  });

  return app;
}
