import type { CopilotDecision, LoadStatus, UiTone } from "@dcop/types";

export function toneToBadgeVariant(tone: UiTone) {
  if (tone === "danger") return "danger";
  if (tone === "warning") return "warning";
  if (tone === "success") return "success";
  if (tone === "info") return "info";
  return "secondary";
}

export function loadStatusTone(status: LoadStatus): UiTone {
  if (status === "watch") return "warning";
  if (status === "en-route" || status === "loading") return "info";
  return "neutral";
}

export function formatDecision(action: CopilotDecision) {
  if (action === "approve") return "Approved";
  if (action === "edit") return "Marked for edit";
  return "Dismissed";
}
