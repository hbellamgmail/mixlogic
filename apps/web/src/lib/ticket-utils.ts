import { TICKET_TRANSITIONS } from "@dcop/types";

import { capitalize } from "@/lib/format";

const NEXT_STEP_LABELS: Record<string, string> = {
  assigned: "Assign",
  batching: "Start Batch",
  loaded: "Mark Loaded",
  in_transit: "Depart Plant",
  at_site: "Arrive at Site",
  pouring: "Start Pour",
  washing: "Start Wash",
  returning: "Leave Site",
  at_plant: "Arrived at Plant",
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

const LOCKED_BILLING = new Set(["billed", "partially_billed", "credit_issued", "write_off"]);

export function getTicketPermissions(ticket: {
  status: string;
  outcome: string | null;
  billingStatus: string;
  heldAt: Date | null;
  voidedAt: Date | null;
}) {
  const isTerminal = ticket.status === "completed" || ticket.outcome === "cancelled";
  const isHeld = !!ticket.heldAt;
  const isVoided = !!ticket.voidedAt;
  const isRejected = !!ticket.outcome?.startsWith("rejected");
  const hasOutcome = !!ticket.outcome;

  return {
    isTerminal,
    isHeld,
    isVoided,
    isRejected,
    hasOutcome,
    canHold: !isTerminal && !isHeld && (ticket.status === "scheduled" || ticket.status === "assigned"),
    canCancel: ["scheduled", "assigned"].includes(ticket.status) && !ticket.outcome && !isVoided,
    canReject: ["in_transit", "at_site", "pouring", "washing", "returning", "completed"].includes(ticket.status) && !ticket.outcome && !isVoided,
    canVoid: isTerminal && !isVoided,
    canEditOutcome: hasOutcome && !isVoided && !LOCKED_BILLING.has(ticket.billingStatus),
  };
}
