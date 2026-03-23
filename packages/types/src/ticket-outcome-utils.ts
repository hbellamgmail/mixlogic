import type {
  ReturnDisposition,
  ReturnReason,
  TicketOutcome,
  TicketOutcomeType,
  TicketResponsibility,
} from "./entities";

type TicketOutcomeSignals = {
  outcome?: TicketOutcome | null;
  outcomeType?: TicketOutcomeType | null;
  responsibility?: TicketResponsibility | null;
  returnReason?: ReturnReason | null;
  returnDisposition?: ReturnDisposition | null;
  quantityReturned?: number | null;
};

export function hasReturnedMaterialSignal(ticket: TicketOutcomeSignals): boolean {
  return ticket.returnReason != null ||
    ticket.returnDisposition != null ||
    (ticket.quantityReturned ?? 0) > 0;
}

export function getEffectiveTicketOutcomeType(ticket: TicketOutcomeSignals): TicketOutcomeType | null {
  if (ticket.outcomeType) return ticket.outcomeType;

  switch (ticket.outcome) {
    case "cancelled":
      return "cancelled";
    case "rejected_not_billable":
    case "rejected_billable":
    case "rejected_disputed":
      return hasReturnedMaterialSignal(ticket) ? "returned" : "rejected";
    default:
      return null;
  }
}

export function getEffectiveTicketResponsibility(
  ticket: Pick<TicketOutcomeSignals, "responsibility" | "outcome">,
): TicketResponsibility {
  if (ticket.responsibility) return ticket.responsibility;

  switch (ticket.outcome) {
    case "rejected_not_billable":
      return "producer";
    case "rejected_billable":
      return "customer";
    case "rejected_disputed":
      return "disputed";
    case "cancelled":
    default:
      return "none";
  }
}

export function getLegacyTicketOutcome(
  outcomeType: TicketOutcomeType | null,
  responsibility: TicketResponsibility | null,
): TicketOutcome | null {
  if (!outcomeType) return null;
  if (outcomeType === "cancelled") return "cancelled";

  switch (responsibility) {
    case "customer":
      return "rejected_billable";
    case "disputed":
      return "rejected_disputed";
    case "producer":
    case "none":
    case null:
    default:
      return "rejected_not_billable";
  }
}

export function hasCancelledTicketOutcome(ticket: TicketOutcomeSignals): boolean {
  return getEffectiveTicketOutcomeType(ticket) === "cancelled";
}
