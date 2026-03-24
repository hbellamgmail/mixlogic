import type { TicketOutcomeType, TicketResponsibility } from "./entities";

type TicketOutcomeSignals = {
  outcomeType?: TicketOutcomeType | null;
  responsibility?: TicketResponsibility | null;
}

export function getEffectiveTicketOutcomeType(ticket: TicketOutcomeSignals): TicketOutcomeType | null {
  return ticket.outcomeType ?? null;
}

export function getEffectiveTicketResponsibility(
  ticket: Pick<TicketOutcomeSignals, "responsibility">,
): TicketResponsibility {
  return ticket.responsibility ?? "none";
}

export function hasCancelledTicketOutcome(ticket: TicketOutcomeSignals): boolean {
  return getEffectiveTicketOutcomeType(ticket) === "cancelled";
}
