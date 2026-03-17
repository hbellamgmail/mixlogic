import type { TicketListViewModel } from "@dcop/types";
import { useMemo, useState } from "react";
import { Receipt, Search } from "lucide-react";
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
import { useTickets } from "@/hooks/use-tickets";
import { ActiveTicketsTable } from "./components/active-tickets-table";
import { TicketSearchView } from "./components/ticket-search-view";

type PhaseFilter = "all" | "pre_dispatch" | "at_plant" | "in_transit" | "on_site" | "returning" | "terminal";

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
    deleteTicket,
  } = useTickets();

  const [phaseFilter, setPhaseFilter] = useState<PhaseFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Cancel dialog state
  const [cancellingTicket, setCancellingTicket] = useState<TicketListViewModel | null>(null);
  const [cancelReason, setCancelReason] = useState<CancelReasonValue>("dispatcher_decision");

  // Void dialog state
  const [voidingTicket, setVoidingTicket] = useState<TicketListViewModel | null>(null);
  const [voidReason, setVoidReason] = useState("");

  // Delete dialog state
  const [deletingTicket, setDeletingTicket] = useState<TicketListViewModel | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Edit — navigate to detail page
  const [editingTicket, setEditingTicket] = useState<TicketListViewModel | null>(null);

  // Filtered list
  const filtered = useMemo(() => {
    let result = tickets;
    if (phaseFilter !== "all") {
      result = result.filter((t) => t.statusPhase === phaseFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (t) =>
          t.ticketNumber.toLowerCase().includes(q) ||
          t.orderNumber.toLowerCase().includes(q) ||
          t.customerName.toLowerCase().includes(q) ||
          t.truckNumber.toLowerCase().includes(q) ||
          (t.driverName ?? "").toLowerCase().includes(q),
      );
    }
    return result;
  }, [tickets, phaseFilter, searchQuery]);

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

  async function handleConfirmDelete() {
    if (!deletingTicket) return;
    setIsDeleting(true);
    try {
      await deleteTicket(deletingTicket.id);
      setDeletingTicket(null);
      toast.success("Ticket deleted.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete ticket.");
    } finally {
      setIsDeleting(false);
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
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap gap-2">
                  {(["all", "pre_dispatch", "at_plant", "in_transit", "on_site", "returning", "terminal"] as const).map(
                    (p) => (
                      <Button
                        key={p}
                        variant={phaseFilter === p ? "default" : "outline"}
                        size="sm"
                        onClick={() => setPhaseFilter(p)}
                      >
                        {p === "all"
                          ? "All"
                          : p === "pre_dispatch"
                            ? "Pre-Dispatch"
                            : p === "at_plant"
                              ? "At Plant"
                              : p === "in_transit"
                                ? "In Transit"
                                : p === "on_site"
                                  ? "On Site"
                                  : p === "returning"
                                    ? "Returning"
                                    : "Terminal"}
                      </Button>
                    ),
                  )}
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search tickets..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </div>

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
                  onDelete={setDeletingTicket}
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

      {/* Delete dialog */}
      <Dialog
        open={!!deletingTicket}
        onOpenChange={(open) => {
          if (!open) setDeletingTicket(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Ticket</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete ticket{" "}
              <strong>{deletingTicket?.ticketNumber}</strong>? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDeletingTicket(null)} disabled={isDeleting}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleConfirmDelete} disabled={isDeleting}>
              {isDeleting ? "Deleting..." : "Delete"}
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
