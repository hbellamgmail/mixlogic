import type { UiTone } from "@dcop/types";
import type { CopilotSuggestion } from "@dcop/types";

export function severityToTone(severity: CopilotSuggestion["severity"]): UiTone {
  if (severity === "critical") return "danger";
  if (severity === "warning") return "warning";
  return "info";
}

export function truckStatusToTone(status: string): UiTone {
  if (status === "down") return "danger";
  if (status === "idle") return "warning";
  if (status === "en_route" || status === "loading") return "info";
  if (status === "at_plant" || status === "at_site") return "success";
  return "neutral";
}

export function plantStatusToTone(status: string, queueCount: number): UiTone {
  if (status === "offline" || status === "maintenance") return "danger";
  if (queueCount > 5) return "warning";
  if (queueCount <= 2) return "info";
  return "success";
}
