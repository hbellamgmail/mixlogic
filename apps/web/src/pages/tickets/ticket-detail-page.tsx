import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft, XCircle, Ban, ChevronRight, Pause, Play,
  AlertTriangle, MoreHorizontal, RotateCcw,
} from "lucide-react";
import type { RejectReason, ReturnReason, TicketResponsibility, TicketStatus } from "@dcop/types";
import { toast } from "sonner";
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
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { capitalize } from "@/lib/format";
import {
  ticketStatusBadgeVariant as statusBadgeVariant,
  billingStatusBadgeVariant as billingBadgeVariant,
  orderCancelReasons as cancelReasons,
  rejectReasons,
  responsibilityOptions,
  returnReasons,
} from "@/lib/status-maps";
import { getNextStep, getTicketOutcomeSummary, getTicketPermissions } from "@/lib/ticket-utils";
import { useTicketDetail } from "@/hooks/use-ticket-detail";
import { TicketTimelineTab } from "./components/ticket-timeline-tab";
import { TicketBatchQcTab } from "./components/ticket-batch-qc-tab";
import { TicketCommercialTab } from "./components/ticket-commercial-tab";
import { TicketReturnsTab } from "./components/ticket-returns-tab";

type CancelReasonValue = (typeof cancelReasons)[number]["value"];
type ResponsibilityValue = Exclude<TicketResponsibility, "none">;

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
    markReturnedTicket,
    markRejectedTicket,
    assignTruckDriver,
    isTransitioning,
  } = useTicketDetail(ticketId);

  // Dialog state
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState<CancelReasonValue>("dispatcher_decision");
  const [cancelNotes, setCancelNotes] = useState("");
  const [voidOpen, setVoidOpen] = useState(false);
  const [voidReason, setVoidReason] = useState("");
  const [holdOpen, setHoldOpen] = useState(false);
  const [holdReason, setHoldReason] = useState("");
  const [returnedOpen, setReturnedOpen] = useState(false);
  const [returnedReason, setReturnedReason] = useState<ReturnReason>("site_not_ready");
  const [returnedResponsibility, setReturnedResponsibility] = useState<ResponsibilityValue>("customer");
  const [returnedNotes, setReturnedNotes] = useState("");
  const [rejectedOpen, setRejectedOpen] = useState(false);
  const [rejectedReason, setRejectedReason] = useState<RejectReason>("slump_out_of_spec");
  const [rejectedResponsibility, setRejectedResponsibility] = useState<ResponsibilityValue>("producer");
  const [rejectedNotes, setRejectedNotes] = useState("");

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

  async function handleVoid() {
    try {
      await voidTicket(voidReason || "Voided");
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

  async function handleMarkReturned() {
    try {
      await markReturnedTicket(returnedReason, returnedResponsibility, returnedNotes || undefined);
      setReturnedOpen(false);
      setReturnedReason("site_not_ready");
      setReturnedResponsibility("customer");
      setReturnedNotes("");
      toast.success("Ticket marked as returned.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to mark ticket as returned.");
    }
  }

  async function handleMarkRejected() {
    try {
      await markRejectedTicket(rejectedReason, rejectedResponsibility, rejectedNotes || undefined);
      setRejectedOpen(false);
      setRejectedReason("slump_out_of_spec");
      setRejectedResponsibility("producer");
      setRejectedNotes("");
      toast.success("Ticket marked as rejected.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to mark ticket as rejected.");
    }
  }

  async function handleTransition(toStatus: TicketStatus) {
    try {
      await transitionTicket(toStatus);
      toast.success(`Ticket advanced to ${capitalize(toStatus)}.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Transition failed.");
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

  const {
    isHeld,
    isVoided,
    canHold,
    canCancel,
    canMarkReturned,
    canMarkRejected,
    canVoid,
  } = getTicketPermissions(ticket);
  const nextStep = getNextStep(ticket.status, ticket.heldAt, ticket.truckId, ticket.outcomeType);
  const outcomeSummary = getTicketOutcomeSummary(ticket);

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
                {outcomeSummary.label && outcomeSummary.badgeVariant && (
                  <Badge variant={outcomeSummary.badgeVariant}>{outcomeSummary.label}</Badge>
                )}
                {isHeld && <Badge variant="outline" className="border-warning text-warning">Held</Badge>}
                {outcomeSummary.responsibilityLabel && outcomeSummary.responsibilityVariant && (
                  <Badge variant={outcomeSummary.responsibilityVariant}>{outcomeSummary.responsibilityLabel}</Badge>
                )}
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

              {/* Actions dropdown — only render when there are actions */}
              {(canHold || isHeld || canMarkReturned || canMarkRejected || canCancel || canVoid) && (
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

                    {canMarkReturned && (
                      <DropdownMenuItem onClick={() => setReturnedOpen(true)}>
                        <RotateCcw className="mr-2 h-4 w-4" />
                        Mark Returned
                      </DropdownMenuItem>
                    )}
                    {canMarkRejected && (
                      <DropdownMenuItem onClick={() => setRejectedOpen(true)}>
                        <AlertTriangle className="mr-2 h-4 w-4" />
                        Mark Rejected
                      </DropdownMenuItem>
                    )}

                    {/* Separator before destructive actions */}
                    {(canHold || isHeld || canMarkReturned || canMarkRejected) && (canCancel || canVoid) && (
                      <DropdownMenuSeparator />
                    )}

                    {/* Cancel (non-terminal, no existing outcome) */}
                    {canCancel && (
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
              )}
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
      <Dialog open={cancelOpen} onOpenChange={(open) => { if (!open) { setCancelOpen(false); setCancelReason("dispatcher_decision"); setCancelNotes(""); } }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Cancel Ticket</DialogTitle>
            <DialogDescription>
              Cancel ticket <strong>{ticket.ticketNumber}</strong>? This is for loads that are still pre-dispatch.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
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
            <Textarea
              placeholder="Notes (optional)..."
              value={cancelNotes}
              onChange={(e) => setCancelNotes(e.target.value)}
              rows={2}
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => { setCancelOpen(false); setCancelReason("dispatcher_decision"); setCancelNotes(""); }}>Back</Button>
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
              Void ticket <strong>{ticket.ticketNumber}</strong>? This marks it as not billable and excludes it from delivered totals.
            </DialogDescription>
          </DialogHeader>
          <Input placeholder="Reason for voiding..." value={voidReason} onChange={(e) => setVoidReason(e.target.value)} />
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

      {/* Returned dialog */}
      <Dialog open={returnedOpen} onOpenChange={(open) => { if (!open) { setReturnedOpen(false); setReturnedReason("site_not_ready"); setReturnedResponsibility("customer"); setReturnedNotes(""); } }}>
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
                  {returnReasons.map((r) => (
                    <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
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
            <Button variant="ghost" onClick={() => { setReturnedOpen(false); setReturnedReason("site_not_ready"); setReturnedResponsibility("customer"); setReturnedNotes(""); }}>Back</Button>
            <Button onClick={handleMarkReturned}>Mark Returned</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Rejected dialog */}
      <Dialog open={rejectedOpen} onOpenChange={(open) => { if (!open) { setRejectedOpen(false); setRejectedReason("slump_out_of_spec"); setRejectedResponsibility("producer"); setRejectedNotes(""); } }}>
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
                  {rejectReasons.map((r) => (
                    <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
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
            <Button variant="ghost" onClick={() => { setRejectedOpen(false); setRejectedReason("slump_out_of_spec"); setRejectedResponsibility("producer"); setRejectedNotes(""); }}>Back</Button>
            <Button variant="destructive" onClick={handleMarkRejected}>
              Mark Rejected
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
