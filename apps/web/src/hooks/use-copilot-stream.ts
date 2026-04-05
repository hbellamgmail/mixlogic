import type { CopilotStreamEvent, CopilotStreamEventSuggestion } from "@dcop/types";
import { useCallback, useRef, useState } from "react";

import { getCurrentActiveTenant } from "@/lib/active-tenant";
import { getDevEmail } from "@/lib/trpc";

export interface StreamPhase {
  phase: string;
  message: string;
  timestamp: number;
}

export interface StreamToolCall {
  toolName: string;
  args: Record<string, unknown>;
  summary?: string;
  durationMs?: number;
  timestamp: number;
}

export interface CopilotStreamState {
  phases: StreamPhase[];
  toolCalls: StreamToolCall[];
  reasoningText: string;
  suggestions: CopilotStreamEventSuggestion["suggestion"][];
  isStreaming: boolean;
  isComplete: boolean;
  completion: { planningDate: string; totalSuggestions: number; durationMs: number } | null;
  error: string | null;
}

const initialState: CopilotStreamState = {
  phases: [],
  toolCalls: [],
  reasoningText: "",
  suggestions: [],
  isStreaming: false,
  isComplete: false,
  completion: null,
  error: null,
};

function getRequestHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  const tenantId = getCurrentActiveTenant();
  if (tenantId) {
    headers["x-tenant-id"] = tenantId;
  }
  // In dev mode, include the dev user email for auth bypass
  if (import.meta.env.DEV) {
    headers["x-dev-user-email"] = getDevEmail();
  }
  return headers;
}

/**
 * Parse SSE frames from a text chunk. SSE format:
 *   event: <type>\n
 *   data: <json>\n
 *   \n
 */
function* parseSSEFrames(buffer: string): Generator<{ rest: string; event: CopilotStreamEvent | null }> {
  const lines = buffer.split("\n");
  let currentEvent: string | null = null;
  let currentData: string | null = null;
  let consumed = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (line.startsWith("event: ")) {
      currentEvent = line.slice(7);
    } else if (line.startsWith("data: ")) {
      currentData = line.slice(6);
    } else if (line.startsWith("id: ")) {
      // Skip event ID
    } else if (line === "") {
      // Empty line = end of frame
      if (currentData !== null) {
        try {
          const parsed = JSON.parse(currentData) as CopilotStreamEvent;
          consumed = lines.slice(0, i + 1).join("\n").length + 1;
          yield { rest: buffer.slice(consumed), event: parsed };
        } catch {
          // Malformed JSON, skip
        }
      }
      currentEvent = null;
      currentData = null;
    }
  }
}

export function useCopilotStream() {
  const [state, setState] = useState<CopilotStreamState>(initialState);
  const abortRef = useRef<AbortController | null>(null);

  const generate = useCallback(async (planningDate: string) => {
    // Cancel any in-progress stream
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setState({
      ...initialState,
      isStreaming: true,
    });

    try {
      const response = await fetch("/api/copilot/stream-generate", {
        method: "POST",
        headers: getRequestHeaders(),
        body: JSON.stringify({ planningDate }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorBody = await response.text().catch(() => "Unknown error");
        setState((prev) => ({
          ...prev,
          isStreaming: false,
          error: `HTTP ${response.status}: ${errorBody}`,
        }));
        return;
      }

      const reader = response.body?.getReader();
      if (!reader) {
        setState((prev) => ({
          ...prev,
          isStreaming: false,
          error: "No response body",
        }));
        return;
      }

      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        // Parse complete SSE frames from buffer
        for (const frame of parseSSEFrames(buffer)) {
          buffer = frame.rest;
          if (!frame.event) continue;

          const event = frame.event;

          setState((prev) => {
            switch (event.type) {
              case "status":
                return {
                  ...prev,
                  phases: [...prev.phases, { phase: event.phase, message: event.message, timestamp: Date.now() }],
                };
              case "tool_call":
                return {
                  ...prev,
                  toolCalls: [...prev.toolCalls, { toolName: event.toolName, args: event.args, timestamp: Date.now() }],
                };
              case "tool_result": {
                const updated = prev.toolCalls.map((tc) =>
                  tc.toolName === event.toolName && tc.summary === undefined
                    ? { ...tc, summary: event.summary, durationMs: event.durationMs }
                    : tc,
                );
                return { ...prev, toolCalls: updated };
              }
              case "reasoning":
                return { ...prev, reasoningText: prev.reasoningText + event.delta };
              case "suggestion":
                return { ...prev, suggestions: [...prev.suggestions, event.suggestion] };
              case "complete":
                return {
                  ...prev,
                  isStreaming: false,
                  isComplete: true,
                  completion: {
                    planningDate: event.planningDate,
                    totalSuggestions: event.totalSuggestions,
                    durationMs: event.durationMs,
                  },
                };
              case "error":
                return { ...prev, isStreaming: false, error: event.message };
              default:
                return prev;
            }
          });
        }
      }

      // If stream ended without a complete event, mark as complete
      setState((prev) => {
        if (prev.isStreaming) {
          return { ...prev, isStreaming: false, isComplete: true };
        }
        return prev;
      });
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
      setState((prev) => ({
        ...prev,
        isStreaming: false,
        error: err instanceof Error ? err.message : "Stream failed",
      }));
    }
  }, []);

  const cancel = useCallback(() => {
    abortRef.current?.abort();
    setState((prev) => ({ ...prev, isStreaming: false }));
  }, []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    setState(initialState);
  }, []);

  return { ...state, generate, cancel, reset };
}
