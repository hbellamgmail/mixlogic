import type { OrderListViewModel, OrderCreateInput } from "@dcop/types";
import { useMemo, useState } from "react";
import { Calendar, ClipboardList, Plus, Search } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { MetricCardGrid } from "@/components/metric-card";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { orderCancelReasons } from "@/lib/status-maps";
import { useTenantSettings } from "@/hooks/use-tenant-settings";
import { useQueueOrders, getPresetRange, type DateRangePreset } from "@/hooks/use-queue-orders";

type CancelReasonValue = (typeof orderCancelReasons)[number]["value"];
import { OrderQueueTable } from "./components/order-queue-table";
import { OrderForm } from "./components/order-form";
import { ReconciliationView } from "./components/reconciliation-view";
import { OrderSearchView } from "./components/order-search-view";

type QueueStatusFilter = "all" | "draft" | "confirmed" | "scheduled" | "in_progress" | "on_hold";

const DATE_PRESETS: { value: DateRangePreset; label: string }[] = [
  { value: "yesterday", label: "Yesterday" },
  { value: "today", label: "Today" },
  { value: "tomorrow", label: "Tomorrow" },
  { value: "this_week", label: "This Week" },
  { value: "next_3_days", label: "Next 3 Days" },
];

export function OrdersPage() {
  // Tenant timezone drives "today" for all date presets
  const { tenantSettings } = useTenantSettings();
  const tz = tenantSettings?.timezone ?? null;

  // Date range for queue — default to next 3 days in tenant timezone
  const [activePreset, setActivePreset] = useState<DateRangePreset | "custom">("next_3_days");
  const [dateRange, setDateRange] = useState(() => getPresetRange("next_3_days", tz));

  const {
    orders,
    customers,
    jobs,
    mixes,
    additives,
    plants,
    isLoading,
    error,
    addOrder,
    updateOrder,
    cancelOrder,
    holdOrder,
    resumeOrder,
    deleteOrder,
  } = useQueueOrders(dateRange.startDate, dateRange.endDate);

  const [addOpen, setAddOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<OrderListViewModel | null>(null);
  const [deletingOrder, setDeletingOrder] = useState<OrderListViewModel | null>(null);
  const [cancellingOrder, setCancellingOrder] = useState<OrderListViewModel | null>(null);
  const [holdingOrder, setHoldingOrder] = useState<OrderListViewModel | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [statusFilter, setStatusFilter] = useState<QueueStatusFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [cancelReason, setCancelReason] = useState<CancelReasonValue>("dispatcher_decision");
  const [holdReason, setHoldReason] = useState("");

  function handlePresetClick(preset: DateRangePreset) {
    setActivePreset(preset);
    setDateRange(getPresetRange(preset, tz));
  }

  function handleCustomDate(field: "startDate" | "endDate", value: string) {
    setActivePreset("custom");
    setDateRange((prev) => ({ ...prev, [field]: value }));
  }

  // Queue view: filter to upcoming/actionable orders
  const queueOrders = useMemo(() => {
    let result = orders;
    if (statusFilter !== "all") {
      result = result.filter((o) => o.status === statusFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (o) =>
          o.orderNumber.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          (o.jobCode ?? "").toLowerCase().includes(q) ||
          (o.poNumber ?? "").toLowerCase().includes(q),
      );
    }
    return result;
  }, [orders, statusFilter, searchQuery]);

  // Metrics
  const totalOrders = orders.length;
  const pendingCount = orders.filter(
    (o) => o.status === "draft" || o.status === "confirmed",
  ).length;
  const inProgressCount = orders.filter(
    (o) => o.status === "in_progress" || o.status === "scheduled",
  ).length;
  const onHoldCount = orders.filter((o) => o.status === "on_hold").length;
  const hotLoadCount = orders.filter((o) => o.priority === "hot_load").length;
  const totalOrdered = orders.reduce((sum, o) => sum + o.quantityOrdered, 0);
  const totalDelivered = orders.reduce((sum, o) => sum + o.quantityDelivered, 0);
  const overallFillPct = totalOrdered > 0 ? Math.round((totalDelivered / totalOrdered) * 100) : 0;

  async function handleAdd(values: OrderCreateInput) {
    try {
      const created = await addOrder(values);
      setAddOpen(false);
      toast.success(`Order ${(created as { orderNumber?: string })?.orderNumber ?? ""} created.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create order.");
    }
  }

  async function handleUpdate(values: OrderCreateInput) {
    if (!editingOrder) return;
    try {
      await updateOrder(editingOrder.id, values);
      setEditingOrder(null);
      toast.success("Order updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update order.");
    }
  }

  async function handleConfirmCancel() {
    if (!cancellingOrder) return;
    try {
      const label = orderCancelReasons.find((r) => r.value === cancelReason)?.label ?? cancelReason;
      await cancelOrder(cancellingOrder.id, label);
      setCancellingOrder(null);
      setCancelReason("dispatcher_decision");
      toast.success("Order cancelled.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to cancel order.");
    }
  }

  async function handleConfirmHold() {
    if (!holdingOrder) return;
    try {
      await holdOrder(holdingOrder.id, holdReason || "Dispatcher hold");
      setHoldingOrder(null);
      setHoldReason("");
      toast.success("Order placed on hold.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to hold order.");
    }
  }

  async function handleResume(order: OrderListViewModel) {
    try {
      await resumeOrder(order.id);
      toast.success("Order resumed.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to resume order.");
    }
  }

  async function handleConfirmDelete() {
    if (!deletingOrder) return;
    setIsDeleting(true);
    try {
      await deleteOrder(deletingOrder.id);
      setDeletingOrder(null);
      toast.success("Order deleted.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete order.");
    } finally {
      setIsDeleting(false);
    }
  }

  if (isLoading) {
    return (
      <AppShell>
        <p className="py-12 text-center text-sm text-muted-foreground">Loading orders...</p>
      </AppShell>
    );
  }

  if (error) {
    return (
      <AppShell>
        <p className="py-12 text-center text-sm text-destructive">
          Failed to load orders: {error.message}
        </p>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">Orders</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage customer orders, scheduling, and reconciliation.
            </p>
          </div>
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            New Order
          </Button>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="queue">
          <TabsList>
            <TabsTrigger value="queue">Queue</TabsTrigger>
            <TabsTrigger value="reconciliation">Daily Review</TabsTrigger>
            <TabsTrigger value="search">Search</TabsTrigger>
          </TabsList>

          {/* Queue tab */}
          <TabsContent value="queue">
            <div className="space-y-4">
              {/* Date range picker */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-2">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  {DATE_PRESETS.map((p) => (
                    <Button
                      key={p.value}
                      variant={activePreset === p.value ? "default" : "outline"}
                      size="sm"
                      onClick={() => handlePresetClick(p.value)}
                    >
                      {p.label}
                    </Button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <Input
                    type="date"
                    value={dateRange.startDate}
                    onChange={(e) => handleCustomDate("startDate", e.target.value)}
                    className="w-36"
                  />
                  <span className="text-xs text-muted-foreground">to</span>
                  <Input
                    type="date"
                    value={dateRange.endDate}
                    onChange={(e) => handleCustomDate("endDate", e.target.value)}
                    className="w-36"
                  />
                </div>
              </div>

              {/* Queue metrics */}
              <MetricCardGrid
                items={[
                  { label: "Total Orders", value: totalOrders },
                  { label: "Pending", value: pendingCount },
                  { label: "In Progress", value: inProgressCount },
                  { label: "On Hold", value: onHoldCount },
                  { label: "Hot Loads", value: hotLoadCount },
                  { label: "Fill Rate", value: `${overallFillPct}%` },
                ]}
              />
              {/* Filters */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap gap-2">
                  {(["all", "draft", "confirmed", "scheduled", "in_progress", "on_hold"] as const).map((s) => (
                    <Button
                      key={s}
                      variant={statusFilter === s ? "default" : "outline"}
                      size="sm"
                      onClick={() => setStatusFilter(s)}
                    >
                      {s === "all" ? "All" : s === "in_progress" ? "In Progress" : s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, " ")}
                    </Button>
                  ))}
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search orders..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </div>

              {/* Empty state */}
              {queueOrders.length === 0 && (
                <Card className="flex flex-col items-center justify-center py-16 text-center">
                  <ClipboardList className="mb-3 h-10 w-10 text-muted-foreground/50" />
                  <p className="text-sm font-medium">
                    {orders.length === 0 ? "No orders in this date range" : "No matching orders"}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {orders.length === 0
                      ? "Try a different date range or create a new order."
                      : "Try a different filter or search term."}
                  </p>
                </Card>
              )}

              {/* Order queue table */}
              {queueOrders.length > 0 && (
                <OrderQueueTable
                  orders={queueOrders}
                  onEdit={setEditingOrder}
                  onCancel={setCancellingOrder}
                  onHold={setHoldingOrder}
                  onResume={handleResume}
                  onDelete={setDeletingOrder}
                />
              )}
            </div>
          </TabsContent>

          {/* Reconciliation tab */}
          <TabsContent value="reconciliation">
            <ReconciliationView />
          </TabsContent>

          {/* Search tab */}
          <TabsContent value="search">
            <OrderSearchView />
          </TabsContent>
        </Tabs>
      </div>

      {/* Add Order dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>New Order</DialogTitle>
            <DialogDescription>Create a new delivery order.</DialogDescription>
          </DialogHeader>
          <OrderForm
            customers={customers}
            jobs={jobs}
            mixes={mixes}
            additives={additives}
            plants={plants}
            onSubmit={handleAdd}
            onCancel={() => setAddOpen(false)}
          />
        </DialogContent>
      </Dialog>

      {/* Edit Order dialog */}
      <Dialog open={!!editingOrder} onOpenChange={(open) => { if (!open) setEditingOrder(null); }}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Order</DialogTitle>
            <DialogDescription>Update order details.</DialogDescription>
          </DialogHeader>
          {editingOrder && (
            <OrderForm
              key={editingOrder.id}
              order={editingOrder}
              customers={customers}
              jobs={jobs}
              mixes={mixes}
              additives={additives}
              plants={plants}
              onSubmit={handleUpdate}
              onCancel={() => setEditingOrder(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Cancel confirmation dialog */}
      <Dialog open={!!cancellingOrder} onOpenChange={(open) => { if (!open) { setCancellingOrder(null); setCancelReason("dispatcher_decision"); } }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Cancel Order</DialogTitle>
            <DialogDescription>
              Cancel order <strong>{cancellingOrder?.orderNumber}</strong>? Select a reason.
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
            <Button variant="ghost" onClick={() => { setCancellingOrder(null); setCancelReason("dispatcher_decision"); }}>
              Back
            </Button>
            <Button variant="destructive" onClick={handleConfirmCancel}>
              Cancel Order
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Hold confirmation dialog */}
      <Dialog open={!!holdingOrder} onOpenChange={(open) => { if (!open) { setHoldingOrder(null); setHoldReason(""); } }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Hold Order</DialogTitle>
            <DialogDescription>
              Place order <strong>{holdingOrder?.orderNumber}</strong> on hold? Provide a reason.
            </DialogDescription>
          </DialogHeader>
          <Input
            placeholder="Reason for hold..."
            value={holdReason}
            onChange={(e) => setHoldReason(e.target.value)}
          />
          <DialogFooter>
            <Button variant="ghost" onClick={() => { setHoldingOrder(null); setHoldReason(""); }}>
              Back
            </Button>
            <Button variant="default" onClick={handleConfirmHold}>
              Hold Order
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation dialog */}
      <Dialog open={!!deletingOrder} onOpenChange={(open) => { if (!open) setDeletingOrder(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Order</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete order <strong>{deletingOrder?.orderNumber}</strong>? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDeletingOrder(null)} disabled={isDeleting}>Cancel</Button>
            <Button variant="destructive" onClick={handleConfirmDelete} disabled={isDeleting}>
              {isDeleting ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
