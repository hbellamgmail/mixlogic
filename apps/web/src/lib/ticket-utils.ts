import { TICKET_TRANSITIONS } from "@dcop/types";

import { capitalize } from "@/lib/format";

const NEXT_STEP_LABELS: Record<string, string> = {
  assigned: "Assign",
  batching: "Start Batch",
  loaded: "Mark Loaded",
  in_transit: "Depart Plant",
  at_site: "Arrive at Site",
  pouring: "Start Pour",
  returning: "Leave Site",
  completed: "Complete",
};

export function getNextStep(
  status: string,
  heldAt: Date | null,
  truckId: string | null,
): { label: string; toStatus: string } | null {
  if (heldAt) return null; // held tickets show Resume instead
  const transitions = TICKET_TRANSITIONS[status];
  if (!transitions || transitions.length === 0) return null;

  // For scheduled without truck, the next step is assigning (handled by inline selects)
  if (status === "scheduled" && !truckId) return null;

  const next = transitions.find((t) => t !== "scheduled");
  if (!next) return null;
  return { label: NEXT_STEP_LABELS[next] ?? capitalize(next), toStatus: next };
}
