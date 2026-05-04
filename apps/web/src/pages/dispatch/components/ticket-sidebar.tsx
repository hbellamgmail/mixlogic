import { ChevronRight, ExternalLink, Loader2 } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { capitalize } from "@/lib/format";
import { ticketStatusBadgeVariant } from "@/lib/status-maps";
import { getNextStep, getTicketOutcomeSummary } from "@/lib/ticket-utils";
import { useTicketDetail } from "@/hooks/use-ticket-detail";
import { TicketTimelineTab } from "@/pages/tickets/components/ticket-timeline-tab";
import { TicketOutcomeActions } from "./ticket-outcome-actions";

interface TicketSidebarProps {
  ticketId: string | null;
  onClose: () => void;
}

export function TicketSidebar({ ticketId, onClose }: TicketSidebarProps) {
  const {
    ticket,
    timeline,
    isLoading,
    transitionTicket,
    cancelTicket,
    markReturnedTicket,
    markRejectedTicket,
    isTransitioning,
  } = useTicketDetail(ticketId ?? "");

  const nextStep = ticket ? getNextStep(ticket.status, ticket.truckId, ticket.outcomeType) : null;
  const outcomeSummary = ticket ? getTicketOutcomeSummary(ticket) : null;

  async function handleNextStep() {
    if (!nextStep) return;
    try {
      await transitionTicket(nextStep.toStatus);
      toast.success(`Ticket advanced to ${capitalize(nextStep.toStatus)}.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to advance ticket.");
    }
  }

  return (
    <Sheet open={!!ticketId} onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent side="right" className="flex w-full flex-col sm:max-w-xl">
        <SheetHeader>
          <div className="flex items-center gap-2">
            <SheetTitle>{ticket ? `Ticket ${ticket.ticketNumber}` : "Ticket"}</SheetTitle>
            {ticketId && (
              <Link
                to={`/tickets/${ticketId}`}
                className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
              >
                <ExternalLink className="h-3 w-3" />
                Full page
              </Link>
            )}
          </div>
          <SheetDescription>View ticket status and timeline.</SheetDescription>
        </SheetHeader>

        {isLoading ? (
          <div className="flex flex-1 items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : ticket ? (
          <div className="flex-1 space-y-5 overflow-y-auto px-6 py-4">
            {/* Status */}
            <div className="flex items-center gap-2">
              <Badge variant={ticketStatusBadgeVariant[ticket.status]}>
                {capitalize(ticket.status)}
              </Badge>
              {outcomeSummary?.label && outcomeSummary.badgeVariant && (
                <Badge variant={outcomeSummary.badgeVariant}>{outcomeSummary.label}</Badge>
              )}
              {outcomeSummary?.responsibilityLabel && outcomeSummary.responsibilityVariant && (
                <Badge variant={outcomeSummary.responsibilityVariant}>
                  {outcomeSummary.responsibilityLabel}
                </Badge>
              )}
              {ticket.voidedAt && <Badge variant="danger">Voided</Badge>}
            </div>

            {/* Quick action: Next Step */}
            {nextStep && (
              <Button className="w-full" disabled={isTransitioning} onClick={handleNextStep}>
                {nextStep.label}
                <ChevronRight className="ml-1 h-4 w-4" />
              </Button>
            )}

            {/* Details */}
            <div className="space-y-3">
              <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Details
              </h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-muted-foreground">Order</Label>
                  <p className="text-sm">{ticket.orderNumber}</p>
                </div>
                <div className="space-y-1">
                  <Label className="text-muted-foreground">Customer</Label>
                  <p className="text-sm">{ticket.customerName}</p>
                </div>
                <div className="space-y-1">
                  <Label className="text-muted-foreground">Project</Label>
                  <p className="text-sm">{ticket.projectCode ?? "—"}</p>
                </div>
                <div className="space-y-1">
                  <Label className="text-muted-foreground">Plant</Label>
                  <p className="text-sm">{ticket.plantName}</p>
                </div>
                <div className="space-y-1">
                  <Label className="text-muted-foreground">Truck</Label>
                  <p className="text-sm">{ticket.truckNumber ?? "—"}</p>
                </div>
                <div className="space-y-1">
                  <Label className="text-muted-foreground">Driver</Label>
                  <p className="text-sm">{ticket.driverName ?? "—"}</p>
                </div>
                <div className="space-y-1">
                  <Label className="text-muted-foreground">Mix</Label>
                  <p className="text-sm">{ticket.mixName}</p>
                </div>
                <div className="space-y-1">
                  <Label className="text-muted-foreground">Quantity</Label>
                  <p className="text-sm">{ticket.quantityYd} yd (Load {ticket.loadLabel})</p>
                </div>
              </div>
            </div>

            {/* Metrics */}
            <div className="space-y-3">
              <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Metrics
              </h3>
              <div className="grid grid-cols-5 gap-3 rounded-lg border p-3">
                <div className="text-center">
                  <p className="text-[11px] text-muted-foreground">Batched</p>
                  <p className="text-sm font-semibold">{ticket.quantityBatched ?? "—"}</p>
                </div>
                <div className="text-center">
                  <p className="text-[11px] text-muted-foreground">Discharged</p>
                  <p className="text-sm font-semibold">{ticket.quantityDischarged ?? "—"}</p>
                </div>
                <div className="text-center">
                  <p className="text-[11px] text-muted-foreground">Returned</p>
                  <p className="text-sm font-semibold">{ticket.quantityReturned ?? "—"}</p>
                </div>
                <div className="text-center">
                  <p className="text-[11px] text-muted-foreground">Fulfilled</p>
                  <p className="text-sm font-semibold">{ticket.fulfilledQuantityYd ?? "—"}</p>
                </div>
                <div className="text-center">
                  <p className="text-[11px] text-muted-foreground">Cycle Time</p>
                  <p className="text-sm font-semibold">{ticket.cycleTimeLabel}</p>
                </div>
              </div>
            </div>

            {/* Outcome actions or summary */}
            <TicketOutcomeActions
              ticket={ticket}
              cancelTicket={cancelTicket}
              markReturnedTicket={markReturnedTicket}
              markRejectedTicket={markRejectedTicket}
              isTransitioning={isTransitioning}
            />

            {/* Timeline */}
            <div className="space-y-3">
              <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Timeline
              </h3>
              <TicketTimelineTab ticket={ticket} timeline={timeline} />
            </div>
          </div>
        ) : (
          <p className="py-12 text-center text-sm text-muted-foreground">Ticket not found.</p>
        )}
      </SheetContent>
    </Sheet>
  );
}
