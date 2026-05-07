import { useState } from "react";
import { AlertTriangle, RotateCcw, XCircle } from "lucide-react";
import type {
  CancelReason,
  RejectReason,
  ReturnDisposition,
  ReturnReason,
  TicketDetailViewModel,
  TicketResponsibility,
} from "@dcop/types";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  orderCancelReasons,
  rejectReasons,
  responsibilityOptions,
  returnDispositionLabel,
  returnDispositions,
  returnReasons,
} from "@/lib/status-maps";
import {
  getDefaultReturnedFulfilledQuantity,
  getMaxExceptionFulfilledQuantity,
  getTicketOutcomeSummary,
  getTicketPermissions,
} from "@/lib/ticket-utils";

type CancelReasonValue = (typeof orderCancelReasons)[number]["value"];
type ResponsibilityValue = Exclude<TicketResponsibility, "none">;

interface TicketOutcomeActionsProps {
  ticket: TicketDetailViewModel;
  cancelTicket: (reason: CancelReason, notes?: string) => Promise<unknown>;
  markReturnedTicket: (
    reason: ReturnReason,
    returnDisposition: ReturnDisposition,
    responsibility: ResponsibilityValue,
    notes?: string,
    fulfilledQuantityYd?: number,
  ) => Promise<unknown>;
  markRejectedTicket: (
    reason: RejectReason,
    responsibility: ResponsibilityValue,
    fulfilledQuantityYd: number,
    notes?: string,
  ) => Promise<unknown>;
  isTransitioning: boolean;
}

export function TicketOutcomeActions({
  ticket,
  cancelTicket,
  markReturnedTicket,
  markRejectedTicket,
  isTransitioning,
}: TicketOutcomeActionsProps) {
  const { hasOutcome, canCancel, canMarkReturned, canMarkRejected } = getTicketPermissions(ticket);
  const outcomeSummary = getTicketOutcomeSummary(ticket);
  const defaultReturnedFulfilledQuantity = getDefaultReturnedFulfilledQuantity(ticket);
  const maxExceptionFulfilledQuantity = getMaxExceptionFulfilledQuantity(ticket);

  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState<CancelReasonValue>("dispatcher_decision");
  const [cancelNotes, setCancelNotes] = useState("");

  const [returnedOpen, setReturnedOpen] = useState(false);
  const [returnedReason, setReturnedReason] = useState<ReturnReason>("site_not_ready");
  const [returnedDisposition, setReturnedDisposition] = useState<ReturnDisposition>("pending");
  const [returnedResponsibility, setReturnedResponsibility] = useState<ResponsibilityValue>("customer");
  const [returnedNotes, setReturnedNotes] = useState("");
  const [returnedFulfilledQuantity, setReturnedFulfilledQuantity] = useState(defaultReturnedFulfilledQuantity);

  const [rejectedOpen, setRejectedOpen] = useState(false);
  const [rejectedReason, setRejectedReason] = useState<RejectReason>("slump_out_of_spec");
  const [rejectedResponsibility, setRejectedResponsibility] = useState<ResponsibilityValue>("producer");
  const [rejectedNotes, setRejectedNotes] = useState("");
  const [rejectedFulfilledQuantity, setRejectedFulfilledQuantity] = useState(0);

  function resetCancelDialog() {
    setCancelOpen(false);
    setCancelReason("dispatcher_decision");
    setCancelNotes("");
  }

  function resetReturnedDialog() {
    setReturnedOpen(false);
    setReturnedReason("site_not_ready");
    setReturnedDisposition("pending");
    setReturnedResponsibility("customer");
    setReturnedNotes("");
    setReturnedFulfilledQuantity(defaultReturnedFulfilledQuantity);
  }

  function resetRejectedDialog() {
    setRejectedOpen(false);
    setRejectedReason("slump_out_of_spec");
    setRejectedResponsibility("producer");
    setRejectedNotes("");
    setRejectedFulfilledQuantity(0);
  }

  function isValidExceptionQuantity(value: number): boolean {
    return Number.isFinite(value) && value >= 0 && value <= maxExceptionFulfilledQuantity;
  }

  async function handleCancel() {
    try {
      await cancelTicket(cancelReason, cancelNotes || undefined);
      resetCancelDialog();
      toast.success("Ticket cancelled.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to cancel ticket.");
    }
  }

  async function handleMarkReturned() {
    if (!isValidExceptionQuantity(returnedFulfilledQuantity)) {
      toast.error(`Credited quantity must be between 0 and ${maxExceptionFulfilledQuantity}.`);
      return;
    }

    try {
      await markReturnedTicket(
        returnedReason,
        returnedDisposition,
        returnedResponsibility,
        returnedNotes || undefined,
        returnedFulfilledQuantity,
      );
      resetReturnedDialog();
      toast.success("Ticket marked as returned.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to mark ticket as returned.");
    }
  }

  async function handleMarkRejected() {
    if (!isValidExceptionQuantity(rejectedFulfilledQuantity)) {
      toast.error(`Credited quantity must be between 0 and ${maxExceptionFulfilledQuantity}.`);
      return;
    }

    try {
      await markRejectedTicket(
        rejectedReason,
        rejectedResponsibility,
        rejectedFulfilledQuantity,
        rejectedNotes || undefined,
      );
      resetRejectedDialog();
      toast.success("Ticket marked as rejected.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to mark ticket as rejected.");
    }
  }

  if (hasOutcome && outcomeSummary.outcomeType) {
    const icon = outcomeSummary.outcomeType === "cancelled"
      ? <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-danger" />
      : outcomeSummary.outcomeType === "returned"
        ? <RotateCcw className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" />
        : <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-danger" />;

    const containerClass = outcomeSummary.outcomeType === "returned"
      ? "border-warning/30 bg-warning/10"
      : "border-danger/30 bg-danger/10";

    return (
      <div className="space-y-3">
        <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Outcome
        </h3>
        <div className={`flex items-start gap-2 rounded-md border px-3 py-2 ${containerClass}`}>
          {icon}
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium">{outcomeSummary.label}</span>
              {outcomeSummary.responsibilityLabel && outcomeSummary.responsibilityVariant && (
                <Badge variant={outcomeSummary.responsibilityVariant} className="text-xs">
                  {outcomeSummary.responsibilityLabel}
                </Badge>
              )}
            </div>
            {outcomeSummary.reasonLabel && (
              <p className="text-xs text-muted-foreground">{outcomeSummary.reasonLabel}</p>
            )}
            {ticket.outcomeNotes && (
              <p className="text-xs italic text-muted-foreground">{ticket.outcomeNotes}</p>
            )}
            {ticket.returnDisposition && (
              <p className="text-xs text-muted-foreground">
                Disposition: {returnDispositionLabel(ticket.returnDisposition)}
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (!canCancel && !canMarkReturned && !canMarkRejected) return null;

  return (
    <>
      <div className="space-y-3">
        <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Actions
        </h3>
        <div className="flex flex-wrap gap-2">
          {canMarkReturned && (
            <Button
              size="sm"
              variant="outline"
              disabled={isTransitioning}
              onClick={() => {
                setReturnedFulfilledQuantity(defaultReturnedFulfilledQuantity);
                setReturnedOpen(true);
              }}
            >
              <RotateCcw className="mr-1 h-3 w-3" />
              Mark Returned
            </Button>
          )}
          {canMarkRejected && (
            <Button
              size="sm"
              variant="outline"
              disabled={isTransitioning}
              onClick={() => {
                setRejectedFulfilledQuantity(0);
                setRejectedOpen(true);
              }}
            >
              <AlertTriangle className="mr-1 h-3 w-3" />
              Mark Rejected
            </Button>
          )}
          {canCancel && (
            <Button
              size="sm"
              variant="destructive"
              disabled={isTransitioning}
              onClick={() => setCancelOpen(true)}
            >
              <XCircle className="mr-1 h-3 w-3" />
              Cancel
            </Button>
          )}
        </div>
      </div>

      <Dialog open={cancelOpen} onOpenChange={(open) => { if (!open) resetCancelDialog(); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Cancel Ticket</DialogTitle>
            <DialogDescription>
              Cancel ticket <strong>{ticket.ticketNumber}</strong>? This is for loads that are still pre-dispatch.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Select value={cancelReason} onValueChange={(value) => setCancelReason(value as CancelReasonValue)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {orderCancelReasons.map((reason) => (
                  <SelectItem key={reason.value} value={reason.value}>{reason.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Textarea
              placeholder="Notes (optional)..."
              value={cancelNotes}
              onChange={(e) => setCancelNotes(e.target.value)}
              rows={2}
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={resetCancelDialog}>Back</Button>
            <Button variant="destructive" disabled={isTransitioning} onClick={handleCancel}>Cancel Ticket</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={returnedOpen} onOpenChange={(open) => { if (!open) resetReturnedDialog(); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Mark Returned</DialogTitle>
            <DialogDescription>
              Record that ticket <strong>{ticket.ticketNumber}</strong> produced material but did not complete as planned.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-sm font-medium">Reason</label>
              <Select value={returnedReason} onValueChange={(value) => setReturnedReason(value as ReturnReason)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {returnReasons.map((reason) => (
                    <SelectItem key={reason.value} value={reason.value}>{reason.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Responsibility</label>
              <Select value={returnedResponsibility} onValueChange={(value) => setReturnedResponsibility(value as ResponsibilityValue)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {responsibilityOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Disposition</label>
              <Select value={returnedDisposition} onValueChange={(value) => setReturnedDisposition(value as ReturnDisposition)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {returnDispositions.map((disposition) => (
                    <SelectItem key={disposition.value} value={disposition.value}>{disposition.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Credited To Order</label>
              <Input
                type="number"
                min={0}
                max={maxExceptionFulfilledQuantity}
                step="0.1"
                value={returnedFulfilledQuantity}
                onChange={(e) => setReturnedFulfilledQuantity(Number(e.target.value || 0))}
              />
              <p className="mt-1 text-xs text-muted-foreground">
                Defaults to discharged quantity. Max: {maxExceptionFulfilledQuantity} {ticket.quantityUnit}
              </p>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Notes (optional)</label>
              <Textarea
                placeholder="Additional details..."
                value={returnedNotes}
                onChange={(e) => setReturnedNotes(e.target.value)}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={resetReturnedDialog}>Back</Button>
            <Button disabled={isTransitioning} onClick={handleMarkReturned}>Mark Returned</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={rejectedOpen} onOpenChange={(open) => { if (!open) resetRejectedDialog(); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Mark Rejected</DialogTitle>
            <DialogDescription>
              Record that ticket <strong>{ticket.ticketNumber}</strong> was refused or failed acceptance at the jobsite.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-sm font-medium">Reason</label>
              <Select value={rejectedReason} onValueChange={(value) => setRejectedReason(value as RejectReason)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {rejectReasons.map((reason) => (
                    <SelectItem key={reason.value} value={reason.value}>{reason.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Responsibility</label>
              <Select value={rejectedResponsibility} onValueChange={(value) => setRejectedResponsibility(value as ResponsibilityValue)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {responsibilityOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Credited To Order</label>
              <Input
                type="number"
                min={0}
                max={maxExceptionFulfilledQuantity}
                step="0.1"
                value={rejectedFulfilledQuantity}
                onChange={(e) => setRejectedFulfilledQuantity(Number(e.target.value || 0))}
              />
              <p className="mt-1 text-xs text-muted-foreground">
                Enter the quantity that still counts toward the order. Max: {maxExceptionFulfilledQuantity} {ticket.quantityUnit}
              </p>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Notes (optional)</label>
              <Textarea
                placeholder="Additional details..."
                value={rejectedNotes}
                onChange={(e) => setRejectedNotes(e.target.value)}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={resetRejectedDialog}>Back</Button>
            <Button variant="destructive" disabled={isTransitioning} onClick={handleMarkRejected}>Mark Rejected</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
