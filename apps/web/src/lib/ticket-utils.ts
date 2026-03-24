import type {
  ReturnDisposition,
  ReturnReason,
  TicketOutcomeType,
  TicketResponsibility,
  TicketStatus,
} from "@dcop/types";
import {
  TICKET_OUTCOME_TYPE_LABELS,
  TICKET_RESPONSIBILITY_LABELS,
  TICKET_TRANSITIONS,
  getEffectiveTicketOutcomeType,
  getEffectiveTicketResponsibility,
} from "@dcop/types";

import { capitalize } from "@/lib/format";
import { cancelReasonLabel, rejectReasonLabel, returnReasonLabel } from "@/lib/status-maps";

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

const RETURNABLE_TICKET_STATUSES = new Set([
  "batching",
  "loaded",
  "in_transit",
  "at_site",
  "pouring",
  "washing",
  "returning",
  "at_plant",
  "completed",
]);

const REJECTABLE_TICKET_STATUSES = new Set([
  "at_site",
  "pouring",
  "washing",
  "returning",
  "at_plant",
  "completed",
]);

type TicketOutcomeBadgeVariant = "secondary" | "info" | "warning" | "danger";

type TicketOutcomeStateInput = {
  outcomeType?: TicketOutcomeType | null;
  responsibility?: TicketResponsibility | null;
  outcomeReason?: string | null;
  returnReason?: ReturnReason | null;
  returnDisposition?: ReturnDisposition | null;
  quantityReturned?: number | null;
};

export function getEffectiveOutcomeType(ticket: TicketOutcomeStateInput): TicketOutcomeType | null {
  return getEffectiveTicketOutcomeType(ticket);
}

export function getEffectiveResponsibility(ticket: TicketOutcomeStateInput): TicketResponsibility | null {
  return getEffectiveTicketResponsibility(ticket);
}

export function formatTicketLoadLabel(
  loadNumber?: number | null,
  totalLoads?: number | null,
): string {
  if (!loadNumber) return "—";
  if (totalLoads && loadNumber > totalLoads) return `R${loadNumber - totalLoads}`;
  if (totalLoads) return `${loadNumber}/${totalLoads}`;
  return `#${loadNumber}`;
}

export function getDefaultReturnedFulfilledQuantity(ticket: {
  quantityDischarged?: number | null;
}): number {
  return ticket.quantityDischarged ?? 0;
}

export function getMaxExceptionFulfilledQuantity(ticket: {
  quantityDischarged?: number | null;
}): number {
  return ticket.quantityDischarged ?? 0;
}

export function getTicketOutcomeSummary(ticket: TicketOutcomeStateInput): {
  outcomeType: TicketOutcomeType | null;
  responsibility: TicketResponsibility | null;
  label: string | null;
  shortLabel: string | null;
  badgeVariant: TicketOutcomeBadgeVariant | null;
  responsibilityLabel: string | null;
  responsibilityVariant: TicketOutcomeBadgeVariant | null;
  reasonLabel: string | null;
} {
  const outcomeType = getEffectiveOutcomeType(ticket);
  const responsibility = getEffectiveResponsibility(ticket);

  if (!outcomeType) {
    return {
      outcomeType: null,
      responsibility: null,
      label: null,
      shortLabel: null,
      badgeVariant: null,
      responsibilityLabel: null,
      responsibilityVariant: null,
      reasonLabel: null,
    };
  }

  const reasonLabel = ticket.outcomeReason
    ? outcomeType === "cancelled"
      ? cancelReasonLabel(ticket.outcomeReason)
      : outcomeType === "returned"
        ? returnReasonLabel(ticket.outcomeReason)
        : rejectReasonLabel(ticket.outcomeReason)
    : null;

  const responsibilityLabel =
    !responsibility || responsibility === "none"
      ? null
      : (TICKET_RESPONSIBILITY_LABELS[responsibility] ?? capitalize(responsibility));

  const responsibilityVariant =
    !responsibility || responsibility === "none"
      ? null
      : responsibility === "customer"
        ? "warning"
        : responsibility === "disputed"
          ? "info"
          : "secondary";

  return {
    outcomeType,
    responsibility,
    label: TICKET_OUTCOME_TYPE_LABELS[outcomeType] ?? capitalize(outcomeType),
    shortLabel:
      outcomeType === "cancelled"
        ? "Cancel"
        : outcomeType === "returned"
          ? "Return"
          : "Reject",
    badgeVariant:
      outcomeType === "returned"
        ? "warning"
        : "danger",
    responsibilityLabel,
    responsibilityVariant,
    reasonLabel,
  };
}

export function getNextStep(
  status: TicketStatus,
  truckId: string | null,
  outcomeType?: TicketOutcomeType | null,
): { label: string; toStatus: TicketStatus } | null {
  if (outcomeType === "cancelled") return null;
  const transitions = TICKET_TRANSITIONS[status];
  if (!transitions || transitions.length === 0) return null;

  // For scheduled without truck, the next step is assigning (handled by inline selects)
  if (status === "scheduled" && !truckId) return null;

  const next = transitions.find((t) => t !== "scheduled");
  if (!next) return null;
  return { label: NEXT_STEP_LABELS[next] ?? capitalize(next), toStatus: next as TicketStatus };
}

export function getTicketPermissions(ticket: {
  status: string;
  outcomeType?: TicketOutcomeType | null;
  responsibility?: TicketResponsibility | null;
  billingStatus: string;
  voidedAt: Date | null;
}) {
  const outcomeType = getEffectiveOutcomeType(ticket);
  const responsibility = getEffectiveResponsibility(ticket);
  const isTerminal = ticket.status === "completed" || outcomeType === "cancelled";
  const isVoided = !!ticket.voidedAt;
  const isRejected = outcomeType === "rejected";
  const isReturned = outcomeType === "returned";
  const hasOutcome = !!outcomeType;

  return {
    outcomeType,
    responsibility,
    isTerminal,
    isVoided,
    isRejected,
    isReturned,
    hasOutcome,
    canCancel: ["scheduled", "assigned"].includes(ticket.status) && !hasOutcome && !isVoided,
    canMarkReturned: RETURNABLE_TICKET_STATUSES.has(ticket.status) && !hasOutcome && !isVoided,
    canMarkRejected: REJECTABLE_TICKET_STATUSES.has(ticket.status) && !hasOutcome && !isVoided,
    canVoid: isTerminal && !isVoided,
    canEditOutcome: false,
  };
}
