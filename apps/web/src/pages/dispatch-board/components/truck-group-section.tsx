import { TICKET_TRANSITIONS } from "@dcop/types";
import { ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { TruckGroup, DispatchBoardTruckViewModel } from "@/hooks/use-dispatch-board";

const toneBg: Record<string, string> = {
  success: "bg-success/10",
  warning: "bg-warning/10",
  info: "bg-info/10",
  danger: "bg-danger/10",
  neutral: "bg-muted",
};

const toneDot: Record<string, string> = {
  success: "bg-success",
  warning: "bg-warning",
  info: "bg-info",
  danger: "bg-danger",
  neutral: "bg-muted-foreground",
};

interface TruckGroupSectionProps {
  group: TruckGroup;
  onTransition: (ticketId: string, toStatus: string) => Promise<unknown>;
  isTransitioning: boolean;
}

function nextActionForTicket(status: string): { label: string; toStatus: string } | null {
  const transitions = TICKET_TRANSITIONS[status];
  if (!transitions || transitions.length === 0) return null;

  const labelMap: Record<string, string> = {
    batching: "Start Batching",
    loaded: "Mark Loaded",
    in_transit: "Depart Plant",
    at_site: "Arrived at Site",
    pouring: "Start Pour",
    washing: "Start Wash",
    returning: "Leave Site",
    at_plant: "At Plant",
    completed: "Complete",
  };

  // Pick the first non-cancel transition as the primary action
  const next = transitions.find((t) => t !== "scheduled");
  if (!next) return null;
  return { label: labelMap[next] ?? next, toStatus: next };
}

function TruckCard({
  truck,
  onTransition,
  isTransitioning,
}: {
  truck: DispatchBoardTruckViewModel;
  onTransition: (ticketId: string, toStatus: string) => Promise<unknown>;
  isTransitioning: boolean;
}) {
  const ticket = truck.currentTicket;
  const nextAction = ticket ? nextActionForTicket(ticket.status) : null;

  return (
    <div className="rounded-lg border bg-card p-3 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        {/* Left: truck identity */}
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className={cn("h-2 w-2 shrink-0 rounded-full", toneDot[truck.statusTone])} />
            <span className="text-sm font-semibold">{truck.truckNumber}</span>
            {truck.name && <span className="text-xs text-muted-foreground">{truck.name}</span>}
          </div>
          <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
            {truck.driverName ? (
              <span>{truck.driverName}</span>
            ) : (
              <span className="italic text-warning">No driver</span>
            )}
            <span>&middot;</span>
            <span>{truck.homePlantName}</span>
          </div>
        </div>

        {/* Right: status info */}
        <div className="shrink-0 text-right">
          {truck.idleMinutes != null && (
            <span className="text-xs text-muted-foreground">idle {truck.idleMinutes} min</span>
          )}
          {truck.drumLoadedYd > 0 && (
            <div className="text-xs">
              <span className="font-medium">{truck.drumLoadedYd} yd</span>
              <span className="text-muted-foreground"> / {truck.drumCapacityYd}</span>
            </div>
          )}
          {truck.drumTimeMin > 0 && (
            <div className={cn("text-xs", truck.drumTimeMin > 60 ? "text-danger font-medium" : "text-muted-foreground")}>
              drum {Math.round(truck.drumTimeMin)} min
            </div>
          )}
        </div>
      </div>

      {/* Current ticket info */}
      {ticket && (
        <div className="mt-2 rounded border bg-muted/50 px-2 py-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 text-xs">
              <span className="font-medium">{ticket.ticketNumber}</span>
              <span className="text-muted-foreground"> &middot; {ticket.statusLabel}</span>
              {ticket.customerName && (
                <span className="text-muted-foreground"> &middot; {ticket.customerName}</span>
              )}
            </div>
            <div className="shrink-0 text-xs text-muted-foreground">
              Load {ticket.loadLabel} &middot; {ticket.quantityYd} {ticket.quantityUnit}
            </div>
          </div>
        </div>
      )}

      {/* Action button */}
      {nextAction && ticket && (
        <div className="mt-2 flex justify-end">
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-xs"
            disabled={isTransitioning}
            onClick={() => onTransition(ticket.id, nextAction.toStatus)}
          >
            {nextAction.label}
            <ChevronRight className="ml-1 h-3 w-3" />
          </Button>
        </div>
      )}
    </div>
  );
}

export function TruckGroupSection({ group, onTransition, isTransitioning }: TruckGroupSectionProps) {
  return (
    <div>
      <div className="mb-2 flex items-center gap-2">
        <span className={cn("h-2 w-2 rounded-full", toneDot[group.tone])} />
        <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {group.label}
        </h2>
        <span className="text-xs text-muted-foreground">({group.trucks.length})</span>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {group.trucks.map((truck) => (
          <TruckCard
            key={truck.id}
            truck={truck}
            onTransition={onTransition}
            isTransitioning={isTransitioning}
          />
        ))}
      </div>
    </div>
  );
}
