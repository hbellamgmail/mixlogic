import type { TicketListViewModel } from "@dcop/types";
import { useCallback, useMemo, useState } from "react";
import { Receipt } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { FilterBar, matchesFilter } from "@/components/filter-bar";
import type { FilterDimension, FilterState } from "@/components/faceted-filter";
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
import { useTickets } from "@/hooks/use-tickets";
import { ActiveTicketsTable } from "./components/active-tickets-table";
import { TicketSearchView } from "./components/ticket-search-view";

const cancelReasons = [
  { value: "customer_request", label: "Customer Request" },
  { value: "credit_hold", label: "Credit Hold" },
  { value: "weather", label: "Weather" },
  { value: "plant_breakdown", label: "Plant Breakdown" },
  { value: "truck_unavailable", label: "Truck Unavailable" },
  { value: "dispatcher_decision", label: "Dispatcher Decision" },
  { value: "duplicate", label: "Duplicate" },
  { value: "other", label: "Other" },
] as const;

type CancelReasonValue = (typeof cancelReasons)[number]["value"];

export function TicketsPage() {
  const {
    tickets,
    isLoading,
    error,
    cancelTicket,
    voidTicket,
    transitionTicket,
    holdTicket,
    resumeTicket,
  } = useTickets();

  const [filters, setFilters] = useState<FilterState>({});
  const [searchQuery, setSearchQuery] = useState("");

  // Cancel dialog state
  const [cancellingTicket, setCancellingTicket] = useState<TicketListViewModel | null>(null);
  const [cancelReason, setCancelReason] = useState<CancelReasonValue>("dispatcher_decision");

  // Void dialog state
  const [voidingTicket, setVoidingTicket] = useState<TicketListViewModel | null>(null);
  const [voidReason, setVoidReason] = useState("");

  // Hold dialog state
  const [holdingTicket, setHoldingTicket] = useState<TicketListViewModel | null>(null);
  const [holdReason, setHoldReason] = useState("");

  // Edit — navigate to detail page
  const [editingTicket, setEditingTicket] = useState<TicketListViewModel | null>(null);

  // Build filter dimensions from ticket data
  const filterDimensions: FilterDimension[] = useMemo(() => {
    const plantNames = [...new Set(tickets.map((t) => t.plantName))].sort();
    const truckNumbers = [...new Set(tickets.map((t) => t.truckNumber).filter(Boolean) as string[])].sort();
    const driverNames = [...new Set(tickets.map((t) => t.driverName).filter(Boolean) as string[])].sort();

    return [
      {
        key: "phase",
        label: "Phase",
        options: [
          { value: "pre_dispatch", label: "Pre-Dispatch" },
          { value: "at_plant", label: "At Plant" },
          { value: "in_transit", label: "In Transit" },
          { value: "on_site", label: "On Site" },
          { value: "returning", label: "Returning" },
          { value: "terminal", label: "Terminal" },
        ],
      },
      {
        key: "status",
        label: "Status",
        options: [
          { value: "scheduled", label: "Scheduled" },
          { value: "assigned", label: "Assigned" },
          { value: "batching", label: "Batching" },
          { value: "loaded", label: "Loaded" },
          { value: "in_transit", label: "In Transit" },
          { value: "at_site", label: "At Site" },
          { value: "pouring", label: "Pouring" },
          { value: "returning", label: "Returning" },
          { value: "completed", label: "Completed" },
          { value: "cancelled", label: "Cancelled" },
        ],
      },
      {
        key: "plant",
        label: "Plant",
        options: plantNames.map((n) => ({ value: n, label: n })),
        searchable: plantNames.length > 6,
      },
      {
        key: "truck",
        label: "Truck",
        options: truckNumbers.map((n) => ({ value: n, label: n })),
        searchable: truckNumbers.length > 6,
      },
      {
        key: "driver",
        label: "Driver",
        options: driverNames.map((n) => ({ value: n, label: n })),
        searchable: driverNames.length > 6,
      },
      {
        key: "billing",
        label: "Billing",
        options: [
          { value: "unbilled", label: "Unbilled" },
          { value: "ready_to_bill", label: "Ready to Bill" },
          { value: "billed", label: "Billed" },
          { value: "partially_billed", label: "Partially Billed" },
          { value: "credit_issued", label: "Credit Issued" },
          { value: "not_billable", label: "Not Billable" },
          { value: "write_off", label: "Write Off" },
        ],
      },
    ];
  }, [tickets]);

  const handleFiltersChange = useCallback((next: FilterState) => {
    setFilters(next);
  }, []);

  // Filtered list
  const filtered = useMemo(() => {
    let result = tickets;

    // Faceted filters
    result = result.filter(
      (t) =>
        matchesFilter(filters.phase, t.statusPhase) &&
        matchesFilter(filters.status, t.status) &&
        matchesFilter(filters.plant, t.plantName) &&
        matchesFilter(filters.truck, t.truckNumber ?? "") &&
        matchesFilter(filters.driver, t.driverName ?? "") &&
        matchesFilter(filters.billing, t.billingStatus),
    );

    // Text search
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (t) =>
          t.ticketNumber.toLowerCase().includes(q) ||
          t.orderNumber.toLowerCase().includes(q) ||
          t.customerName.toLowerCase().includes(q) ||
          (t.truckNumber ?? "").toLowerCase().includes(q) ||
          (t.driverName ?? "").toLowerCase().includes(q),
      );
    }
    return result;
  }, [tickets, filters, searchQuery]);

  // Metrics
  const total = tickets.length;
  const scheduled = tickets.filter((t) => t.statusPhase === "pre_dispatch").length;
  const inTransit = tickets.filter((t) => t.statusPhase === "in_transit").length;
  const atSite = tickets.filter((t) => t.statusPhase === "on_site").length;
  const completed = tickets.filter((t) => t.status === "completed").length;
  const shortLoads = tickets.filter((t) => t.isShortLoad).length;

  async function handleConfirmCancel() {
    if (!cancellingTicket) return;
    try {
      await cancelTicket(cancellingTicket.id, cancelReason);
      setCancellingTicket(null);
      setCancelReason("dispatcher_decision");
      toast.success("Ticket cancelled.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to cancel ticket.");
    }
  }

  async function handleConfirmVoid() {
    if (!voidingTicket) return;
    try {
      await voidTicket(voidingTicket.id, voidReason || "Dispatcher void");
      setVoidingTicket(null);
      setVoidReason("");
      toast.success("Ticket voided.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to void ticket.");
    }
  }

  async function handleConfirmHold() {
    if (!holdingTicket) return;
    try {
      await holdTicket(holdingTicket.id, holdReason || undefined);
      setHoldingTicket(null);
      setHoldReason("");
      toast.success("Ticket placed on hold.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to hold ticket.");
    }
  }

  async function handleResume(ticket: TicketListViewModel) {
    try {
      await resumeTicket(ticket.id);
      toast.success("Ticket resumed.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to resume ticket.");
    }
  }

  async function handleTransition(ticket: TicketListViewModel, toStatus: string) {
    try {
      await transitionTicket(ticket.id, toStatus);
      toast.success(`Ticket advanced to ${toStatus.replace(/_/g, " ")}.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Transition failed.");
    }
  }

  if (isLoading) {
    return (
      <AppShell>
        <p className="py-12 text-center text-sm text-muted-foreground">Loading tickets...</p>
      </AppShell>
    );
  }

  if (error) {
    return (
      <AppShell>
        <p className="py-12 text-center text-sm text-destructive">
          Failed to load tickets: {error.message}
        </p>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Tickets</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Today&apos;s delivery tickets grouped by lifecycle phase.
          </p>
        </div>

        {/* Summary metrics */}
        <MetricCardGrid
          items={[
            { label: "Total Today", value: total },
            { label: "Scheduled", value: scheduled },
            { label: "In Transit", value: inTransit },
            { label: "At Site", value: atSite },
            { label: "Completed", value: completed },
            { label: "Short Loads", value: shortLoads },
          ]}
        />

        {/* Tabs */}
        <Tabs defaultValue="active">
          <TabsList>
            <TabsTrigger value="active">Active</TabsTrigger>
            <TabsTrigger value="search">Search</TabsTrigger>
          </TabsList>

          {/* Active tab */}
          <TabsContent value="active">
            <div className="space-y-4">
              {/* Filters */}
              <FilterBar
                dimensions={filterDimensions}
                filters={filters}
                onFiltersChange={handleFiltersChange}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                searchPlaceholder="Search tickets..."
              />

              {/* Empty state */}
              {filtered.length === 0 && (
                <Card className="flex flex-col items-center justify-center py-16 text-center">
                  <Receipt className="mb-3 h-10 w-10 text-muted-foreground/50" />
                  <p className="text-sm font-medium">
                    {tickets.length === 0 ? "No tickets today" : "No matching tickets"}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {tickets.length === 0
                      ? "Tickets appear here once orders are dispatched."
                      : "Try a different filter or search term."}
                  </p>
                </Card>
              )}

              {/* Active tickets table */}
              {filtered.length > 0 && (
                <ActiveTicketsTable
                  tickets={filtered}
                  onEdit={setEditingTicket}
                  onCancel={setCancellingTicket}
                  onVoid={setVoidingTicket}
                  onHold={setHoldingTicket}
                  onResume={handleResume}
                  onTransition={handleTransition}
                />
              )}
            </div>
          </TabsContent>

          {/* Search tab */}
          <TabsContent value="search">
            <TicketSearchView tickets={tickets} />
          </TabsContent>
        </Tabs>
      </div>

      {/* Cancel dialog */}
      <Dialog
        open={!!cancellingTicket}
        onOpenChange={(open) => {
          if (!open) {
            setCancellingTicket(null);
            setCancelReason("dispatcher_decision");
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Cancel Ticket</DialogTitle>
            <DialogDescription>
              Cancel ticket <strong>{cancellingTicket?.ticketNumber}</strong>? Select a reason.
            </DialogDescription>
          </DialogHeader>
          <Select
            value={cancelReason}
            onValueChange={(v) => setCancelReason(v as CancelReasonValue)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {cancelReasons.map((r) => (
                <SelectItem key={r.value} value={r.value}>
                  {r.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <DialogFooter>
            <Button
              variant="ghost"
              onClick={() => {
                setCancellingTicket(null);
                setCancelReason("dispatcher_decision");
              }}
            >
              Back
            </Button>
            <Button variant="destructive" onClick={handleConfirmCancel}>
              Cancel Ticket
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Void dialog */}
      <Dialog
        open={!!voidingTicket}
        onOpenChange={(open) => {
          if (!open) {
            setVoidingTicket(null);
            setVoidReason("");
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Void Ticket</DialogTitle>
            <DialogDescription>
              Void ticket <strong>{voidingTicket?.ticketNumber}</strong>? This marks it as not billable.
            </DialogDescription>
          </DialogHeader>
          <Input
            placeholder="Reason for voiding..."
            value={voidReason}
            onChange={(e) => setVoidReason(e.target.value)}
          />
          <DialogFooter>
            <Button
              variant="ghost"
              onClick={() => {
                setVoidingTicket(null);
                setVoidReason("");
              }}
            >
              Back
            </Button>
            <Button variant="destructive" onClick={handleConfirmVoid}>
              Void Ticket
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Hold dialog */}
      <Dialog
        open={!!holdingTicket}
        onOpenChange={(open) => {
          if (!open) {
            setHoldingTicket(null);
            setHoldReason("");
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Hold Ticket</DialogTitle>
            <DialogDescription>
              Place ticket <strong>{holdingTicket?.ticketNumber}</strong> on hold? Transitions will be blocked until resumed.
            </DialogDescription>
          </DialogHeader>
          <Input
            placeholder="Reason (optional)..."
            value={holdReason}
            onChange={(e) => setHoldReason(e.target.value)}
          />
          <DialogFooter>
            <Button
              variant="ghost"
              onClick={() => {
                setHoldingTicket(null);
                setHoldReason("");
              }}
            >
              Back
            </Button>
            <Button variant="default" onClick={handleConfirmHold}>
              Hold Ticket
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit placeholder dialog */}
      <Dialog
        open={!!editingTicket}
        onOpenChange={(open) => {
          if (!open) setEditingTicket(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Ticket</DialogTitle>
            <DialogDescription>
              Ticket editing is available on the detail page.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditingTicket(null)}>
              Close
            </Button>
            <Button asChild>
              <a href={`/tickets/${editingTicket?.id}`}>Go to Detail</a>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
