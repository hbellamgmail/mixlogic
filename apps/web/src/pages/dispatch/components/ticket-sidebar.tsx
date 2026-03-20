import { useState } from "react";
import { TICKET_TRANSITIONS, TICKET_STATUS_LABELS } from "@dcop/types";
import { ChevronRight, ExternalLink, Loader2, Pause, Play } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { capitalize } from "@/lib/format";
import { ticketStatusBadgeVariant } from "@/lib/status-maps";
import { getNextStep } from "@/lib/ticket-utils";
import { useTicketDetail } from "@/hooks/use-ticket-detail";
import { TicketTimelineTab } from "@/pages/tickets/components/ticket-timeline-tab";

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
    resumeTicket,
    isTransitioning,
  } = useTicketDetail(ticketId ?? "");

  const [selectedStatus, setSelectedStatus] = useState<string>("");
  const [transitionReason, setTransitionReason] = useState("");

  const nextStep = ticket ? getNextStep(ticket.status, ticket.heldAt, ticket.truckId) : null;
  const isHeld = !!ticket?.heldAt;
  const isTerminal = ticket?.status === "completed";
  const allowedTransitions = ticket ? (TICKET_TRANSITIONS[ticket.status] ?? []) : [];

  async function handleNextStep() {
    if (!nextStep) return;
    try {
      await transitionTicket(nextStep.toStatus);
      toast.success(`Ticket advanced to ${capitalize(nextStep.toStatus)}.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to advance ticket.");
    }
  }

  async function handleResume() {
    try {
      await resumeTicket();
      toast.success("Ticket resumed.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to resume ticket.");
    }
  }

  async function handleStatusChange() {
    if (!selectedStatus) return;
    try {
      await transitionTicket(selectedStatus);
      toast.success(`Ticket moved to ${capitalize(selectedStatus)}.`);
      setSelectedStatus("");
      setTransitionReason("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to change status.");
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
              {isHeld && <Badge variant="warning">Held</Badge>}
              {ticket.voidedAt && <Badge variant="danger">Voided</Badge>}
            </div>

            {/* Hold banner */}
            {isHeld && (
              <div className="flex items-center gap-2 rounded-md border border-yellow-500/30 bg-yellow-500/10 px-3 py-2">
                <Pause className="h-3.5 w-3.5 shrink-0 text-yellow-600" />
                <span className="text-xs text-yellow-700 dark:text-yellow-400">On hold — actions blocked</span>
                <Button size="sm" variant="outline" className="ml-auto h-6 text-xs" disabled={isTransitioning} onClick={handleResume}>
                  <Play className="mr-1 h-3 w-3" />
                  Resume
                </Button>
              </div>
            )}

            {/* Quick action: Next Step */}
            {nextStep && !isHeld && (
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
                  <Label className="text-muted-foreground">Job</Label>
                  <p className="text-sm">{ticket.jobCode ?? "—"}</p>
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
              <div className="grid grid-cols-4 gap-3 rounded-lg border p-3">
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
                  <p className="text-[11px] text-muted-foreground">Cycle Time</p>
                  <p className="text-sm font-semibold">{ticket.cycleTimeLabel}</p>
                </div>
              </div>
            </div>

            {/* Change Status */}
            {!isTerminal && allowedTransitions.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Change Status
                </h3>
                <div className="space-y-2">
                  <Select value={selectedStatus} onValueChange={setSelectedStatus}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select status..." />
                    </SelectTrigger>
                    <SelectContent>
                      {allowedTransitions.map((s) => (
                        <SelectItem key={s} value={s}>
                          {TICKET_STATUS_LABELS[s] ?? capitalize(s)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input
                    placeholder="Reason (optional)"
                    value={transitionReason}
                    onChange={(e) => setTransitionReason(e.target.value)}
                  />
                  <Button
                    size="sm"
                    className="w-full"
                    disabled={!selectedStatus || isTransitioning}
                    onClick={handleStatusChange}
                  >
                    Apply
                  </Button>
                </div>
              </div>
            )}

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
