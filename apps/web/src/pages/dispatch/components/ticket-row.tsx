import type { DispatchTicketViewModel, TicketStage } from "@dcop/types";
import { memo } from "react";
import { Link } from "react-router-dom";

import { cn } from "@/lib/utils";

const stageBadge: Record<TicketStage, { label: string; className: string }> = {
  queued: { label: "Queued", className: "bg-muted text-muted-foreground" },
  at_plant: { label: "At plant", className: "bg-muted text-muted-foreground" },
  loading: { label: "Loading", className: "bg-success/15 text-success" },
  in_transit: { label: "In transit", className: "bg-info/15 text-info" },
  at_site: { label: "At site", className: "bg-success/15 text-success" },
  pouring: { label: "Pouring", className: "bg-success/15 text-success" },
  returning: { label: "Returning", className: "bg-muted text-muted-foreground" },
  complete: { label: "Complete", className: "bg-muted text-muted-foreground" },
};

const outcomeBadge = {
  cancelled: { label: "Cancelled", className: "bg-danger/15 text-danger" },
  returned: { label: "Returned", className: "bg-warning/15 text-warning" },
  rejected: { label: "Rejected", className: "bg-danger/15 text-danger" },
} as const;

interface TicketRowProps {
  ticket: DispatchTicketViewModel;
  onTicketClick?: (ticketId: string) => void;
  onTruckClick?: (truckId: string) => void;
}

export const TicketRow = memo(function TicketRow({ ticket, onTicketClick, onTruckClick }: TicketRowProps) {
  const badge = stageBadge[ticket.stage];
  const isUnassigned = !ticket.truckName;
  const exceptionBadge = ticket.outcomeType ? outcomeBadge[ticket.outcomeType] : null;
  const ticketTruckId = ticket.truckId;

  return (
    <div className="flex items-center gap-3 px-3 py-1.5 text-sm">
      {onTicketClick ? (
        <button
          type="button"
          className="w-12 shrink-0 text-xs text-muted-foreground underline-offset-2 hover:underline hover:text-foreground"
          onClick={(e) => {
            e.stopPropagation();
            onTicketClick(ticket.id);
          }}
        >
          {ticket.code}
        </button>
      ) : (
        <Link
          to={`/tickets/${ticket.id}`}
          className="w-12 shrink-0 text-xs text-muted-foreground underline-offset-2 hover:underline hover:text-foreground"
          onClick={(e) => e.stopPropagation()}
        >
          {ticket.code}
        </Link>
      )}
      {ticketTruckId && ticket.truckName && onTruckClick ? (
        <button
          type="button"
          className="w-12 shrink-0 text-left font-medium text-foreground underline-offset-2 hover:underline"
          onClick={(e) => {
            e.stopPropagation();
            onTruckClick(ticketTruckId);
          }}
        >
          {ticket.truckName}
        </button>
      ) : (
        <span
          className={cn(
            "w-12 shrink-0 font-medium",
            isUnassigned ? "text-danger" : "text-foreground",
          )}
        >
          {ticket.truckName ?? "───"}
        </span>
      )}
      <span
        className={cn(
          "inline-flex shrink-0 rounded px-1.5 py-0.5 text-xs font-medium",
          badge.className,
        )}
      >
        {badge.label}
      </span>
      {exceptionBadge && (
        <span
          className={cn(
            "inline-flex shrink-0 rounded px-1.5 py-0.5 text-xs font-medium",
            exceptionBadge.className,
          )}
        >
          {exceptionBadge.label}
        </span>
      )}
      <span className="ml-auto shrink-0 text-xs text-muted-foreground">{ticket.metricLabel}</span>
      <span className="w-10 shrink-0 text-right text-xs text-muted-foreground">
        {ticket.quantityYd}yd
      </span>
    </div>
  );
});
