import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, XCircle, Ban } from "lucide-react";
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
  } = useTicketDetail(ticketId);

  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState<CancelReasonValue>("dispatcher_decision");
  const [voidOpen, setVoidOpen] = useState(false);
  const [voidReason, setVoidReason] = useState("");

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

  const isTerminal =
    ticket.status === "completed" ||
    ticket.status === "cancelled" ||
    ticket.status === "void" ||
    ticket.status === "rejected";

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

            {!isTerminal && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm">Actions</Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => setCancelOpen(true)}>
                    <XCircle className="mr-2 h-4 w-4" />
                    Cancel
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setVoidOpen(true)}>
                    <Ban className="mr-2 h-4 w-4" />
                    Void
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>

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
    </AppShell>
  );
}
