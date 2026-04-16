import { createGateway } from "ai";

import type { ApiEnv } from "../../config";

export function createCopilotProvider(env: ApiEnv): ReturnType<typeof createGateway> {
  if (!env.AI_GATEWAY_API_KEY) {
    throw new Error("AI_GATEWAY_API_KEY is not configured.");
  }
  return createGateway({
    apiKey: env.AI_GATEWAY_API_KEY,
  });
}

export function getCopilotModelId(env: ApiEnv): string {
  if (!env.AI_GATEWAY_MODEL) {
    throw new Error("AI_GATEWAY_MODEL is not configured.");
  }
  return env.AI_GATEWAY_MODEL;
}
