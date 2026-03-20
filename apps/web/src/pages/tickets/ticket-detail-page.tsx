import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft, XCircle, Ban, ChevronRight, Pause, Play,
  AlertTriangle, MoreHorizontal,
} from "lucide-react";
import { toast } from "sonner";
import { TICKET_TRANSITIONS } from "@dcop/types";

import { AppShell } from "@/components/app-shell";
import { MetricCardGrid } from "@/components/metric-card";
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
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { capitalize } from "@/lib/format";
import {
  ticketStatusBadgeVariant as statusBadgeVariant,
  billingStatusBadgeVariant as billingBadgeVariant,
  orderCancelReasons as cancelReasons,
} from "@/lib/status-maps";
import { useTicketDetail } from "@/hooks/use-ticket-detail";
import { TicketTimelineTab } from "./components/ticket-timeline-tab";
import { TicketBatchQcTab } from "./components/ticket-batch-qc-tab";
import { TicketCommercialTab } from "./components/ticket-commercial-tab";
import { TicketReturnsTab } from "./components/ticket-returns-tab";

type CancelReasonValue = (typeof cancelReasons)[number]["value"];

/* ------------------------------------------------------------------ */
/*  Next-step logic                                                    */
/* ------------------------------------------------------------------ */

const NEXT_STEP_LABELS: Record<string, string> = {
  assigned: "Assign",
  batching: "Start Batch",
  loaded: "Mark Loaded",
  in_transit: "Depart Plant",
  at_site: "Arrive at Site",
  pouring: "Start Pour",
  returning: "Leave Site",
  completed: "Complete",
};

function getNextStep(
  status: string,
  heldAt: Date | null,
  truckId: string | null,
): { label: string; toStatus: string } | null {
  if (heldAt) return null; // held tickets show Resume instead
  const transitions = TICKET_TRANSITIONS[status];
  if (!transitions || transitions.length === 0) return null;

  // For scheduled without truck, the next step is assigning (handled by inline selects)
  if (status === "scheduled" && !truckId) return null;

  const next = transitions.find((t) => t !== "cancelled" && t !== "scheduled");
  if (!next) return null;
  return { label: NEXT_STEP_LABELS[next] ?? capitalize(next), toStatus: next };
}

/* ------------------------------------------------------------------ */
/*  Reject reasons / faults                                            */
/* ------------------------------------------------------------------ */

const REJECT_REASONS = [
  { value: "quality_issue", label: "Quality Issue" },
  { value: "wrong_mix", label: "Wrong Mix" },
  { value: "late_delivery", label: "Late Delivery" },
  { value: "over_ordered", label: "Over Ordered" },
  { value: "site_not_ready", label: "Site Not Ready" },
  { value: "other", label: "Other" },
];

const REJECT_FAULTS = [
  { value: "producer", label: "Producer Fault" },
  { value: "customer", label: "Customer Fault" },
  { value: "disputed", label: "Disputed" },
];

const BILLING_STATUSES = [
  { value: "unbilled", label: "Unbilled" },
  { value: "ready_to_bill", label: "Ready to Bill" },
  { value: "billed", label: "Billed" },
  { value: "partially_billed", label: "Partially Billed" },
  { value: "credit_issued", label: "Credit Issued" },
  { value: "not_billable", label: "Not Billable" },
  { value: "write_off", label: "Write Off" },
];

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export function TicketDetailPage() {
  const { id } = useParams();
  const ticketId = id ?? "";

  const {
    ticket,
    timeline,
    extras,
    ticketAdditives,
    isLoading,
    error,
    cancelTicket,
    voidTicket,
    removeExtra,
    removeAdditive,
    transitionTicket,
    holdTicket,
    resumeTicket,
    rejectTicket,
    updateBillingStatus,
    assignTruckDriver,
    isTransitioning,
  } = useTicketDetail(ticketId);

  // Dialog state
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState<CancelReasonValue>("dispatcher_decision");
  const [voidOpen, setVoidOpen] = useState(false);
  const [voidReason, setVoidReason] = useState("");
  const [holdOpen, setHoldOpen] = useState(false);
  const [holdReason, setHoldReason] = useState("");
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("quality_issue");
  const [rejectFault, setRejectFault] = useState("producer");
  const [rejectNotes, setRejectNotes] = useState("");

  /* ---- handlers ---- */

  async function handleCancel() {
    try {
      await cancelTicket(cancelReason);
      setCancelOpen(false);
      setCancelReason("dispatcher_decision");
      toast.success("Ticket cancelled.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to cancel ticket.");
    }
  }

  async function handleVoid() {
    try {
      await voidTicket(voidReason || "Dispatcher void");
      setVoidOpen(false);
      setVoidReason("");
      toast.success("Ticket voided.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to void ticket.");
    }
  }

  async function handleHold() {
    try {
      await holdTicket(holdReason || undefined);
      setHoldOpen(false);
      setHoldReason("");
      toast.success("Ticket placed on hold.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to hold ticket.");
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

  async function handleReject() {
    try {
      await rejectTicket(rejectReason, rejectFault as "producer" | "customer" | "disputed", rejectNotes || undefined);
      setRejectOpen(false);
      setRejectReason("quality_issue");
      setRejectFault("producer");
      setRejectNotes("");
      toast.success("Ticket rejected.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to reject ticket.");
    }
  }

  async function handleTransition(toStatus: string) {
    try {
      await transitionTicket(toStatus);
      toast.success(`Ticket advanced to ${capitalize(toStatus)}.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Transition failed.");
    }
  }

  async function handleBillingStatusChange(status: string) {
    try {
      await updateBillingStatus(status);
      toast.success(`Billing status updated to ${capitalize(status)}.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update billing status.");
    }
  }

  async function handleRemoveExtra(ticketExtraId: string) {
    try {
      await removeExtra(ticketExtraId);
      toast.success("Extra removed.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to remove extra.");
    }
  }

  async function handleRemoveAdditive(ticketAdditiveId: string) {
    try {
      await removeAdditive(ticketAdditiveId);
      toast.success("Additive removed.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to remove additive.");
    }
  }

  /* ---- loading / error states ---- */

  if (isLoading) {
    return (
      <AppShell>
        <p className="py-12 text-center text-sm text-muted-foreground">Loading ticket...</p>
      </AppShell>
    );
  }

  if (error) {
    return (
      <AppShell>
        <p className="py-12 text-center text-sm text-destructive">
          Failed to load ticket: {error.message}
        </p>
      </AppShell>
    );
  }

  if (!ticket) {
    return (
      <AppShell>
        <div className="flex flex-col items-center justify-center gap-3 py-20 text-muted-foreground">
          <p className="text-lg font-medium">Ticket not found</p>
          <Link to="/tickets" className="text-sm underline">Back to Tickets</Link>
        </div>
      </AppShell>
    );
  }

  /* ---- derived state ---- */

  const isTerminal = ticket.status === "completed" || ticket.status === "cancelled";
  const isHeld = !!ticket.heldAt;
  const isRejected = !!ticket.rejectedAt;
  const isVoided = !!ticket.voidedAt;
  const nextStep = getNextStep(ticket.status, ticket.heldAt, ticket.truckId);
  const canHold = !isTerminal && !isHeld && (ticket.status === "scheduled" || ticket.status === "assigned");
  const canReject = ["at_site", "pouring", "returning"].includes(ticket.status) && !isRejected;
  const canVoid = isTerminal && !isVoided;

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Back link + header */}
        <div>
          <Link
            to="/tickets"
            className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Tickets
          </Link>

          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-xl font-semibold tracking-tight">
                Ticket {ticket.ticketNumber}
              </h1>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <Badge variant={statusBadgeVariant[ticket.status]}>{capitalize(ticket.status)}</Badge>
                <Badge variant={billingBadgeVariant[ticket.billingStatus]}>{capitalize(ticket.billingStatus)}</Badge>
                {/* Flag badges */}
                {isHeld && <Badge variant="outline" className="border-warning text-warning">Held</Badge>}
                {isRejected && <Badge variant="destructive">Rejected</Badge>}
                {isVoided && <Badge variant="secondary">Voided</Badge>}
                <span>
                  Order{" "}
                  <Link to={`/orders/${ticket.orderId}`} className="text-primary hover:underline">
                    {ticket.orderNumber}
                  </Link>
                </span>
                <span>{ticket.customerName}</span>
                <span>Load {ticket.loadLabel}</span>
              </div>
            </div>

            {/* Primary action + Actions dropdown */}
            <div className="flex items-center gap-2">
              {/* Resume button when held */}
              {isHeld && (
                <Button
                  size="sm"
                  variant="outline"
                  className="border-warning text-warning hover:bg-warning/10"
                  disabled={isTransitioning}
                  onClick={handleResume}
                >
                  <Play className="mr-1.5 h-3.5 w-3.5" />
                  Resume
                </Button>
              )}

              {/* Next Step primary button */}
              {nextStep && !isHeld && (
                <Button
                  size="sm"
                  disabled={isTransitioning}
                  onClick={() => handleTransition(nextStep.toStatus)}
                >
                  {nextStep.label}
                  <ChevronRight className="ml-1 h-3.5 w-3.5" />
                </Button>
              )}

              {/* Actions dropdown */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {/* Hold / Resume */}
                  {canHold && (
                    <DropdownMenuItem onClick={() => setHoldOpen(true)}>
                      <Pause className="mr-2 h-4 w-4" />
                      Hold
                    </DropdownMenuItem>
                  )}
                  {isHeld && (
                    <DropdownMenuItem onClick={handleResume}>
                      <Play className="mr-2 h-4 w-4" />
                      Resume
                    </DropdownMenuItem>
                  )}

                  {/* Reject */}
                  {canReject && (
                    <DropdownMenuItem onClick={() => setRejectOpen(true)}>
                      <AlertTriangle className="mr-2 h-4 w-4" />
                      Reject
                    </DropdownMenuItem>
                  )}

                  {/* Billing status submenu */}
                  <DropdownMenuSub>
                    <DropdownMenuSubTrigger>Billing Status</DropdownMenuSubTrigger>
                    <DropdownMenuSubContent>
                      {BILLING_STATUSES.map((bs) => (
                        <DropdownMenuItem
                          key={bs.value}
                          disabled={bs.value === ticket.billingStatus}
                          onClick={() => handleBillingStatusChange(bs.value)}
                        >
                          {bs.label}
                          {bs.value === ticket.billingStatus && " ✓"}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuSubContent>
                  </DropdownMenuSub>

                  <DropdownMenuSeparator />

                  {/* Cancel (non-terminal only) */}
                  {!isTerminal && (
                    <DropdownMenuItem onClick={() => setCancelOpen(true)} className="text-destructive">
                      <XCircle className="mr-2 h-4 w-4" />
                      Cancel
                    </DropdownMenuItem>
                  )}

                  {/* Void (terminal only, not already voided) */}
                  {canVoid && (
                    <DropdownMenuItem onClick={() => setVoidOpen(true)} className="text-destructive">
                      <Ban className="mr-2 h-4 w-4" />
                      Void
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>

        {/* Hold banner */}
        {isHeld && (
          <div className="flex items-center gap-3 rounded-lg border border-warning bg-warning/10 px-4 py-3">
            <Pause className="h-4 w-4 text-warning" />
            <p className="flex-1 text-sm font-medium text-warning">
              This ticket is on hold.
            </p>
            <Button
              size="sm"
              variant="outline"
              className="border-warning text-warning hover:bg-warning/10"
              disabled={isTransitioning}
              onClick={handleResume}
            >
              Resume
            </Button>
          </div>
        )}

        {/* Metrics */}
        <MetricCardGrid
          items={[
            { label: "Qty Batched", value: ticket.quantityBatched != null ? `${ticket.quantityBatched} ${ticket.quantityUnit}` : "—" },
            { label: "Qty Discharged", value: ticket.quantityDischarged != null ? `${ticket.quantityDischarged} ${ticket.quantityUnit}` : "—" },
            { label: "Qty Returned", value: ticket.quantityReturned != null ? `${ticket.quantityReturned} ${ticket.quantityUnit}` : "—" },
            { label: "Cycle Time", value: ticket.cycleTimeLabel },
            { label: "Wait Time", value: ticket.waitTimeMin != null ? `${ticket.waitTimeMin} min` : "—" },
          ]}
        />

        {/* Tabs */}
        <Tabs defaultValue="timeline">
          <TabsList>
            <TabsTrigger value="timeline">Timeline</TabsTrigger>
            <TabsTrigger value="batch-qc">Batch & QC</TabsTrigger>
            <TabsTrigger value="commercial">Commercial</TabsTrigger>
            <TabsTrigger value="returns">Returns</TabsTrigger>
          </TabsList>

          <TabsContent value="timeline">
            <TicketTimelineTab ticket={ticket} timeline={timeline} />
          </TabsContent>

          <TabsContent value="batch-qc">
            <TicketBatchQcTab ticket={ticket} />
          </TabsContent>

          <TabsContent value="commercial">
            <TicketCommercialTab
              ticket={ticket}
              extras={extras as { id: string; extraId: string; quantity: number; unitPrice: number; amount: number; waived: boolean }[]}
              ticketAdditives={ticketAdditives as { id: string; additiveId: string; dosage: number; dosageUom: string; notes: string | null }[]}
              onRemoveExtra={handleRemoveExtra}
              onRemoveAdditive={handleRemoveAdditive}
            />
          </TabsContent>

          <TabsContent value="returns">
            <TicketReturnsTab ticket={ticket} />
          </TabsContent>
        </Tabs>
      </div>

      {/* Cancel dialog */}
      <Dialog open={cancelOpen} onOpenChange={(open) => { if (!open) { setCancelOpen(false); setCancelReason("dispatcher_decision"); } }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Cancel Ticket</DialogTitle>
            <DialogDescription>
              Cancel ticket <strong>{ticket.ticketNumber}</strong>? Select a reason.
            </DialogDescription>
          </DialogHeader>
          <Select value={cancelReason} onValueChange={(v) => setCancelReason(v as CancelReasonValue)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {cancelReasons.map((r) => (
                <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <DialogFooter>
            <Button variant="ghost" onClick={() => { setCancelOpen(false); setCancelReason("dispatcher_decision"); }}>Back</Button>
            <Button variant="destructive" onClick={handleCancel}>Cancel Ticket</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Void dialog */}
      <Dialog open={voidOpen} onOpenChange={(open) => { if (!open) { setVoidOpen(false); setVoidReason(""); } }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Void Ticket</DialogTitle>
            <DialogDescription>
              Void ticket <strong>{ticket.ticketNumber}</strong>? This marks it as not billable.
            </DialogDescription>
          </DialogHeader>
          <Input placeholder="Reason..." value={voidReason} onChange={(e) => setVoidReason(e.target.value)} />
          <DialogFooter>
            <Button variant="ghost" onClick={() => { setVoidOpen(false); setVoidReason(""); }}>Back</Button>
            <Button variant="destructive" onClick={handleVoid}>Void Ticket</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Hold dialog */}
      <Dialog open={holdOpen} onOpenChange={(open) => { if (!open) { setHoldOpen(false); setHoldReason(""); } }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Hold Ticket</DialogTitle>
            <DialogDescription>
              Place ticket <strong>{ticket.ticketNumber}</strong> on hold? Transitions will be blocked until resumed.
            </DialogDescription>
          </DialogHeader>
          <Input placeholder="Reason (optional)..." value={holdReason} onChange={(e) => setHoldReason(e.target.value)} />
          <DialogFooter>
            <Button variant="ghost" onClick={() => { setHoldOpen(false); setHoldReason(""); }}>Back</Button>
            <Button variant="default" onClick={handleHold}>Hold Ticket</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject dialog */}
      <Dialog open={rejectOpen} onOpenChange={(open) => { if (!open) { setRejectOpen(false); setRejectReason("quality_issue"); setRejectFault("producer"); setRejectNotes(""); } }}>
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
                  {REJECT_REASONS.map((r) => (
                    <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Fault</label>
              <Select value={rejectFault} onValueChange={setRejectFault}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {REJECT_FAULTS.map((f) => (
                    <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>
                  ))}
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
            <Button variant="ghost" onClick={() => { setRejectOpen(false); setRejectReason("quality_issue"); setRejectFault("producer"); setRejectNotes(""); }}>Back</Button>
            <Button variant="destructive" onClick={handleReject}>Reject Load</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
