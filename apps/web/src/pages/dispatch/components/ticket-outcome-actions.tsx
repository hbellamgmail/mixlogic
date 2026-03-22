import { useState } from "react";
import { AlertTriangle, Pencil, XCircle } from "lucide-react";
import { toast } from "sonner";
import type { TicketDetailViewModel, TicketOutcome } from "@dcop/types";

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
  cancelReasonLabel,
  rejectReasonLabel,
} from "@/lib/status-maps";
import { getTicketPermissions } from "@/lib/ticket-utils";

type CancelReasonValue = (typeof orderCancelReasons)[number]["value"];

interface TicketOutcomeActionsProps {
  ticket: TicketDetailViewModel;
  cancelTicket: (reason: string, notes?: string) => Promise<unknown>;
  rejectTicket: (reason: string, billing: "billable" | "not_billable" | "disputed", notes?: string) => Promise<unknown>;
  updateOutcome?: (outcome: TicketOutcome | null, billing?: "billable" | "not_billable" | "disputed", reason?: string, notes?: string) => Promise<unknown>;
  isTransitioning: boolean;
}

export function TicketOutcomeActions({
  ticket,
  cancelTicket,
  rejectTicket,
  updateOutcome,
  isTransitioning,
}: TicketOutcomeActionsProps) {
  const { hasOutcome, canCancel, canReject, canEditOutcome } = getTicketPermissions(ticket);

  // Dialog state
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState<CancelReasonValue>("dispatcher_decision");
  const [cancelNotes, setCancelNotes] = useState("");

  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("slump_out_of_spec");
  const [rejectBilling, setRejectBilling] = useState<"billable" | "not_billable" | "disputed">("not_billable");
  const [rejectNotes, setRejectNotes] = useState("");

  // Edit outcome dialog state
  const [editOpen, setEditOpen] = useState(false);
  const [editBilling, setEditBilling] = useState<"billable" | "not_billable" | "disputed">("not_billable");
  const [editReason, setEditReason] = useState("");
  const [editNotes, setEditNotes] = useState("");

  /* ---- handlers ---- */

  async function handleCancel() {
    try {
      await cancelTicket(cancelReason, cancelNotes || undefined);
      setCancelOpen(false);
      setCancelReason("dispatcher_decision");
      setCancelNotes("");
      toast.success("Ticket cancelled.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to cancel ticket.");
    }
  }

  const rejectBillingLabels = { billable: "billable", not_billable: "not billable", disputed: "disputed" } as const;

  async function handleReject() {
    try {
      await rejectTicket(rejectReason, rejectBilling, rejectNotes || undefined);
      setRejectOpen(false);
      setRejectReason("slump_out_of_spec");
      setRejectBilling("not_billable");
      setRejectNotes("");
      toast.success(`Ticket rejected (${rejectBillingLabels[rejectBilling]}).`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to reject ticket.");
    }
  }

  function openEditDialog() {
    setEditBilling(
      ticket.outcome === "rejected_billable" ? "billable"
        : ticket.outcome === "rejected_disputed" ? "disputed"
        : "not_billable",
    );
    setEditReason(ticket.outcomeReason ?? "");
    setEditNotes(ticket.outcomeNotes ?? "");
    setEditOpen(true);
  }

  async function handleEditOutcome() {
    if (!updateOutcome) return;
    try {
      const isCancelled = ticket.outcome === "cancelled";
      if (isCancelled) {
        // Cancel: can only edit reason/notes
        await updateOutcome("cancelled", undefined, editReason || undefined, editNotes || undefined);
      } else {
        // Rejection: can change billing type, reason, notes
        const outcomeMap = {
          billable: "rejected_billable",
          not_billable: "rejected_not_billable",
          disputed: "rejected_disputed",
        } as const;
        await updateOutcome(outcomeMap[editBilling], editBilling, editReason || undefined, editNotes || undefined);
      }
      setEditOpen(false);
      toast.success("Outcome updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update outcome.");
    }
  }

  async function handleClearOutcome() {
    if (!updateOutcome) return;
    try {
      await updateOutcome(null);
      setEditOpen(false);
      toast.success("Outcome cleared.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to clear outcome.");
    }
  }

  /* ---- outcome summary ---- */

  if (hasOutcome) {
    const isCancelled = ticket.outcome === "cancelled";
    const isBillable = ticket.outcome === "rejected_billable";
    const isDisputed = ticket.outcome === "rejected_disputed";

    const outcomeLabel = isCancelled
      ? "Cancelled"
      : isBillable
        ? "Rejected (Billable)"
        : isDisputed
          ? "Rejected (Disputed)"
          : "Rejected (Not Billable)";

    const faultBadge = isBillable
      ? { variant: "warning" as const, label: "Customer Fault" }
      : isDisputed
        ? { variant: "info" as const, label: "Disputed" }
        : { variant: "secondary" as const, label: "Our Fault" };

    return (
      <>
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Outcome
            </h3>
            {canEditOutcome && updateOutcome && (
              <Button
                size="sm"
                variant="ghost"
                className="h-6 text-xs"
                disabled={isTransitioning}
                onClick={openEditDialog}
              >
                <Pencil className="mr-1 h-3 w-3" />
                Edit
              </Button>
            )}
          </div>
          <div
            className={`flex items-start gap-2 rounded-md border px-3 py-2 ${
              isCancelled
                ? "border-red-500/30 bg-red-500/10"
                : "border-orange-500/30 bg-orange-500/10"
            }`}
          >
            {isCancelled ? (
              <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600" />
            ) : (
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-orange-600" />
            )}
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium">{outcomeLabel}</span>
                {!isCancelled && (
                  <Badge variant={faultBadge.variant} className="text-[10px]">
                    {faultBadge.label}
                  </Badge>
                )}
              </div>
              {ticket.outcomeReason && (
                <p className="text-xs text-muted-foreground">
                  {isCancelled
                    ? cancelReasonLabel(ticket.outcomeReason)
                    : rejectReasonLabel(ticket.outcomeReason)}
                </p>
              )}
              {ticket.outcomeNotes && (
                <p className="text-xs text-muted-foreground italic">{ticket.outcomeNotes}</p>
              )}
            </div>
          </div>
        </div>

        {/* Edit outcome dialog */}
        <Dialog open={editOpen} onOpenChange={(open) => { if (!open) setEditOpen(false); }}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Edit Outcome</DialogTitle>
              <DialogDescription>
                Modify the outcome for ticket <strong>{ticket.ticketNumber}</strong>.
                {isCancelled && " Cancellation cannot be reversed — only reason and notes can be changed."}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              {!isCancelled && (
                <div>
                  <label className="mb-1 block text-sm font-medium">Billing</label>
                  <Select value={editBilling} onValueChange={(v) => setEditBilling(v as "billable" | "not_billable" | "disputed")}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="not_billable">Not Billable (Our Fault)</SelectItem>
                      <SelectItem value="billable">Billable (Customer Fault)</SelectItem>
                      <SelectItem value="disputed">Disputed (Undetermined)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div>
                <label className="mb-1 block text-sm font-medium">Reason</label>
                {isCancelled ? (
                  <Select value={editReason} onValueChange={setEditReason}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {orderCancelReasons.map((r) => (
                        <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Select value={editReason} onValueChange={setEditReason}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {rejectReasons.map((r) => (
                        <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">Notes (optional)</label>
                <Textarea
                  placeholder="Additional details..."
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  rows={2}
                />
              </div>
            </div>
            <DialogFooter>
              {!isCancelled && (
                <Button
                  variant="ghost"
                  className="mr-auto text-destructive hover:text-destructive"
                  disabled={isTransitioning}
                  onClick={handleClearOutcome}
                >
                  Clear Outcome
                </Button>
              )}
              <Button variant="ghost" onClick={() => setEditOpen(false)}>Cancel</Button>
              <Button disabled={isTransitioning} onClick={handleEditOutcome}>Save</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </>
    );
  }

  /* ---- action buttons ---- */

  if (!canCancel && !canReject) return null;

  return (
    <>
      <div className="space-y-3">
        <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Actions
        </h3>
        <div className="flex gap-2">
          {canReject && (
            <Button
              size="sm"
              variant="outline"
              disabled={isTransitioning}
              onClick={() => setRejectOpen(true)}
            >
              <AlertTriangle className="mr-1 h-3 w-3" />
              Reject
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

      {/* Cancel dialog */}
      <Dialog open={cancelOpen} onOpenChange={(open) => { if (!open) { setCancelOpen(false); setCancelReason("dispatcher_decision"); setCancelNotes(""); } }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Cancel Ticket</DialogTitle>
            <DialogDescription>
              Cancel ticket <strong>{ticket.ticketNumber}</strong>? Select a reason.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Select value={cancelReason} onValueChange={(v) => setCancelReason(v as CancelReasonValue)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {orderCancelReasons.map((r) => (
                  <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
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
            <Button variant="ghost" onClick={() => { setCancelOpen(false); setCancelReason("dispatcher_decision"); setCancelNotes(""); }}>Back</Button>
            <Button variant="destructive" disabled={isTransitioning} onClick={handleCancel}>Cancel Ticket</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject dialog */}
      <Dialog open={rejectOpen} onOpenChange={(open) => { if (!open) { setRejectOpen(false); setRejectReason("slump_out_of_spec"); setRejectBilling("not_billable"); setRejectNotes(""); } }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reject Load</DialogTitle>
            <DialogDescription>
              Record a rejection for ticket <strong>{ticket.ticketNumber}</strong>.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-sm font-medium">Reason</label>
              <Select value={rejectReason} onValueChange={setRejectReason}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {rejectReasons.map((r) => (
                    <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Billing</label>
              <Select value={rejectBilling} onValueChange={(v) => setRejectBilling(v as "billable" | "not_billable" | "disputed")}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="not_billable">Not Billable (Our Fault)</SelectItem>
                  <SelectItem value="billable">Billable (Customer Fault)</SelectItem>
                  <SelectItem value="disputed">Disputed (Undetermined)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Notes (optional)</label>
              <Textarea
                placeholder="Additional details..."
                value={rejectNotes}
                onChange={(e) => setRejectNotes(e.target.value)}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => { setRejectOpen(false); setRejectReason("slump_out_of_spec"); setRejectBilling("not_billable"); setRejectNotes(""); }}>Back</Button>
            <Button variant="destructive" disabled={isTransitioning} onClick={handleReject}>
              Reject ({rejectBilling === "billable" ? "Billable" : rejectBilling === "disputed" ? "Disputed" : "Not Billable"})
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
