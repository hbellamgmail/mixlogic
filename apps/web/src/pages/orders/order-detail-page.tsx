import type { OrderUpdateInput, PlannedLoad, TicketCreateInput } from "@dcop/types";
import { computeLoadPlan } from "@dcop/types";
import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Pencil, Pause, Play, XCircle, PhoneForwarded } from "lucide-react";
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
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { capitalize } from "@/lib/format";
import {
  orderStatusBadgeVariant as statusBadgeVariant,
  orderPriorityBadgeVariant as priorityBadgeVariant,
  orderCancelReasons,
} from "@/lib/status-maps";
import { useOrderDetail } from "@/hooks/use-order-detail";
import { OrderForm } from "./components/order-form";
import { OrderOverviewTab } from "./components/order-overview-tab";
import { OrderLoadScheduleTab } from "./components/order-load-schedule-tab";
import { OrderTicketsTab } from "./components/order-tickets-tab";
import { DispatchLoadDialog } from "./components/dispatch-load-dialog";
import { QueueAllDialog } from "./components/dispatch-all-dialog";
import { trpc } from "@/lib/trpc";

type CancelReasonValue = (typeof orderCancelReasons)[number]["value"];

export function OrderDetailPage() {
  const { id } = useParams();
  const orderId = id ?? "";

  const {
    order,
    tickets,
    ticketLinesByTicketId,
    customers,
    projects,
    mixes,
    additives,
    plants,
    trucks,
    workers,
    timezone,
    isLoading,
    error,
    updateOrder,
    cancelOrder,
    holdOrder,
    resumeOrder,
    releaseOrder,
    createTicket,
    createTicketBatch,
    queueAll,
  } = useOrderDetail(orderId);

  // Resolve default plant for dispatch dialog
  const defaultPlantQuery = trpc.ticket.resolveDefaultPlant.useQuery(
    { orderId },
    { enabled: !!orderId },
  );
  const defaultPlantId = defaultPlantQuery.data?.plantId ?? null;

  const [editOpen, setEditOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState<CancelReasonValue>("dispatcher_decision");
  const [holdOpen, setHoldOpen] = useState(false);
  const [holdReason, setHoldReason] = useState("");
  const [dispatchLoadOpen, setDispatchLoadOpen] = useState(false);
  const [dispatchAllOpen, setDispatchAllOpen] = useState(false);
  const [selectedLoad, setSelectedLoad] = useState<PlannedLoad | null>(null);

  // Compute load plan from order fields + existing tickets
  const loadPlan = useMemo(() => {
    if (!order) return null;
    return computeLoadPlan(
      {
        quantityOrdered: order.quantityOrdered,
        fulfilledQuantity: order.quantityDelivered,
        loadSize: order.loadSize,
        loadSpacingMin: order.loadSpacingMin,
        requestedTime: order.requestedTime,
        primaryLines: order.lines
          .filter((line) => line.lineType === "primary" && line.status !== "cancelled")
          .map((line) => ({
            primaryOrderLineId: line.id,
            mixId: line.productId,
            mixLabel: line.productLabel,
            quantityOrdered: line.orderQty ?? 0,
            fulfilledQuantity: line.deliveredQty,
            sortOrder: line.lineNo,
          })),
      },
      tickets.map((t) => ({
        primaryOrderLineId:
          ticketLinesByTicketId.get(t.id)?.find((line) => line.lineType === "primary")?.orderLineId ?? null,
        id: t.id,
        ticketNumber: t.ticketNumber,
        loadNumber: t.loadNumber,
        status: t.status,
        quantityYd: t.quantityYd,
        outcomeType: t.outcomeType,
        voidedAt: t.voidedAt,
      })),
    );
  }, [order, ticketLinesByTicketId, tickets]);

  async function handleUpdate(values: OrderUpdateInput) {
    try {
      await updateOrder(values);
      setEditOpen(false);
      toast.success("Order updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update order.");
    }
  }

  async function handleCancel() {
    try {
      const label = orderCancelReasons.find((r) => r.value === cancelReason)?.label ?? cancelReason;
      await cancelOrder(label);
      setCancelOpen(false);
      setCancelReason("dispatcher_decision");
      toast.success("Order cancelled.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to cancel order.");
    }
  }

  async function handleHold() {
    try {
      await holdOrder(holdReason || "Dispatcher hold");
      setHoldOpen(false);
      setHoldReason("");
      toast.success("Order placed on hold.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to hold order.");
    }
  }

  async function handleResume() {
    try {
      await resumeOrder();
      toast.success("Order resumed.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to resume order.");
    }
  }

  async function handleRelease() {
    try {
      await releaseOrder();
      toast.success("Will-call order released.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to release order.");
    }
  }

  async function handleDispatchLoad(input: TicketCreateInput) {
    try {
      await createTicket(input);
      toast.success("Load dispatched.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to dispatch load.");
    }
  }

  async function handleQueueAll(loads: {
    loadNumber: number;
    totalLoads: number;
    primaryOrderLineId?: string;
    quantityYd: number;
    scheduledTime: Date;
  }[]) {
    try {
      await queueAll(loads);
      toast.success(`${loads.length} loads queued.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to queue loads.");
    }
  }

  if (isLoading) {
    return (
      <AppShell>
        <p className="py-12 text-center text-sm text-muted-foreground">Loading order...</p>
      </AppShell>
    );
  }

  if (error) {
    return (
      <AppShell>
        <p className="py-12 text-center text-sm text-destructive">
          Failed to load order: {error.message}
        </p>
      </AppShell>
    );
  }

  if (!order || !loadPlan) {
    return (
      <AppShell>
        <div className="flex flex-col items-center justify-center gap-3 py-20 text-muted-foreground">
          <p className="text-lg font-medium">Order not found</p>
          <Link to="/orders" className="text-sm underline">Back to Orders</Link>
        </div>
      </AppShell>
    );
  }

  const loadsCompleted = loadPlan.loads.filter((l) => l.status === "completed").length;
  const isUnreleasedWillCall = order.orderType === "will_call" && !order.releasedAt;
  const isHeld = !!order.heldAt;

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Back link + header */}
        <div>
          <Link
            to="/orders"
            className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Orders
          </Link>

          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-xl font-semibold tracking-tight">
                Order {order.orderNumber}
              </h1>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <Badge variant={statusBadgeVariant[order.status]}>{capitalize(order.status)}</Badge>
                {order.orderType === "will_call" && (
                  <Badge variant="warning">Will Call</Badge>
                )}
                {order.priority !== "normal" && (
                  <Badge variant={priorityBadgeVariant[order.priority]}>
                    {capitalize(order.priority)}
                  </Badge>
                )}
                <span>{order.customerName}</span>
                <span>{order.deliveryDate}</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
                <Pencil className="mr-2 h-4 w-4" />
                Edit
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm">Actions</Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {isUnreleasedWillCall && (
                    <DropdownMenuItem onClick={handleRelease}>
                      <PhoneForwarded className="mr-2 h-4 w-4" />
                      Release
                    </DropdownMenuItem>
                  )}
                  {isHeld ? (
                    <DropdownMenuItem onClick={handleResume}>
                      <Play className="mr-2 h-4 w-4" />
                      Resume
                    </DropdownMenuItem>
                  ) : (
                    order.status !== "cancelled" &&
                    order.status !== "completed" &&
                    order.status !== "invoiced" && (
                      <DropdownMenuItem onClick={() => setHoldOpen(true)}>
                        <Pause className="mr-2 h-4 w-4" />
                        Hold
                      </DropdownMenuItem>
                    )
                  )}
                  {order.status !== "cancelled" &&
                    order.status !== "completed" &&
                    order.status !== "invoiced" && (
                      <DropdownMenuItem onClick={() => setCancelOpen(true)}>
                        <XCircle className="mr-2 h-4 w-4" />
                        Cancel
                      </DropdownMenuItem>
                    )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>

        {/* Hold banner */}
        {isHeld && (
          <div className="flex items-center gap-3 rounded-md border border-yellow-500/30 bg-yellow-500/10 px-4 py-3">
            <Pause className="h-4 w-4 shrink-0 text-yellow-600" />
            <p className="text-sm text-yellow-700 dark:text-yellow-400">
              This order is on hold{order.holdReason ? `: ${order.holdReason}` : ""}. Dispatch is blocked.
            </p>
            <Button size="sm" variant="outline" className="ml-auto shrink-0" onClick={handleResume}>
              <Play className="mr-2 h-3.5 w-3.5" />
              Resume
            </Button>
          </div>
        )}

        {/* Metrics */}
        <MetricCardGrid
          items={[
            { label: "Qty Ordered", value: `${order.quantityOrdered} ${order.quantityUnit}` },
            { label: "Qty Fulfilled", value: `${order.quantityDelivered} ${order.quantityUnit}` },
            { label: "Fill %", value: order.fillPctLabel },
            { label: "Loads Completed", value: loadsCompleted },
            { label: "Loads Remaining", value: loadPlan.remainingCount },
            { label: "Total Loads", value: loadPlan.totalLoads },
          ]}
        />

        {/* Tabs */}
        <Tabs defaultValue="overview">
          <TabsList>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="schedule">Load Schedule ({loadPlan.totalLoads})</TabsTrigger>
            <TabsTrigger value="fulfillment">Fulfillment ({tickets.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="overview">
            <OrderOverviewTab order={order} />
          </TabsContent>

          <TabsContent value="schedule">
            <OrderLoadScheduleTab
              order={order}
              tickets={tickets}
              ticketLinesByTicketId={ticketLinesByTicketId}
              loadPlan={loadPlan}
              timezone={timezone}
              isUnreleasedWillCall={isUnreleasedWillCall}
              isHeld={isHeld}
              onDispatchLoad={(load) => {
                setSelectedLoad(load);
                setDispatchLoadOpen(true);
              }}
              onQueueAll={() => setDispatchAllOpen(true)}
              onRelease={handleRelease}
            />
          </TabsContent>

          <TabsContent value="fulfillment">
            <OrderTicketsTab
              order={order}
              tickets={tickets}
              ticketLinesByTicketId={ticketLinesByTicketId}
            />
          </TabsContent>
        </Tabs>
      </div>

      {/* Edit sheet */}
      <Sheet open={editOpen} onOpenChange={setEditOpen}>
        <SheetContent side="right" className="w-full sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>Edit Order</SheetTitle>
            <SheetDescription>Update order details.</SheetDescription>
          </SheetHeader>
          <OrderForm
            key={order.id}
            order={order}
            customers={customers}
            projects={projects}
            mixes={mixes}
            additives={additives}
            plants={plants}
            onSubmit={handleUpdate}
            onCancel={() => setEditOpen(false)}
          />
        </SheetContent>
      </Sheet>

      {/* Cancel dialog */}
      <Dialog open={cancelOpen} onOpenChange={(open) => { if (!open) { setCancelOpen(false); setCancelReason("dispatcher_decision"); } }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Cancel Order</DialogTitle>
            <DialogDescription>
              Cancel order <strong>{order.orderNumber}</strong>? Select a reason.
            </DialogDescription>
          </DialogHeader>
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
          <DialogFooter>
            <Button variant="ghost" onClick={() => { setCancelOpen(false); setCancelReason("dispatcher_decision"); }}>Back</Button>
            <Button variant="destructive" onClick={handleCancel}>Cancel Order</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Hold dialog */}
      <Dialog open={holdOpen} onOpenChange={(open) => { if (!open) { setHoldOpen(false); setHoldReason(""); } }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Hold Order</DialogTitle>
            <DialogDescription>
              Place order <strong>{order.orderNumber}</strong> on hold?
            </DialogDescription>
          </DialogHeader>
          <Input placeholder="Reason..." value={holdReason} onChange={(e) => setHoldReason(e.target.value)} />
          <DialogFooter>
            <Button variant="ghost" onClick={() => { setHoldOpen(false); setHoldReason(""); }}>Back</Button>
            <Button onClick={handleHold}>Hold Order</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dispatch single load dialog */}
      {selectedLoad && (
        <DispatchLoadDialog
          open={dispatchLoadOpen}
          onOpenChange={(open) => {
            setDispatchLoadOpen(open);
            if (!open) setSelectedLoad(null);
          }}
          order={order}
          load={selectedLoad}
          defaultPlantId={defaultPlantId}
          plants={plants}
          timezone={timezone}
          onSubmit={handleDispatchLoad}
        />
      )}

      {/* Queue all dialog */}
      <QueueAllDialog
        open={dispatchAllOpen}
        onOpenChange={setDispatchAllOpen}
        order={order}
        loadPlan={loadPlan}
        onSubmit={handleQueueAll}
      />
    </AppShell>
  );
}
