import type { TicketListViewModel, TicketStatus } from "@dcop/types";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Receipt } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { DateRangeFilter } from "@/components/date-range-filter";
import { FilterBar } from "@/components/filter-bar";
import type { FilterState } from "@/components/faceted-filter";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useTenantSettings } from "@/hooks/use-tenant-settings";
import { useTickets } from "@/hooks/use-tickets";
import { ActiveTicketsTable } from "./components/active-tickets-table";
import { TicketSearchView } from "./components/ticket-search-view";
import {
  filterTickets,
  buildTicketFilterDimensions,
} from "./ticket-filters";
import {
  TICKET_DATE_PRESETS,
  getTicketPresetRange,
  validateTicketDateRange,
  type TicketDateRangePreset,
} from "./ticket-date-range";

const RANGE_HELPER_TEXT = "Custom ranges can span up to 31 days.";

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
  const { tenantSettings } = useTenantSettings();
  const timezone = tenantSettings?.timezone ?? null;

  const [activePreset, setActivePreset] = useState<TicketDateRangePreset | "custom">("today");
  const [dateRange, setDateRange] = useState(() => getTicketPresetRange("today", timezone));
  const [activeFilters, setActiveFilters] = useState<FilterState>({});
  const [activeSearchQuery, setActiveSearchQuery] = useState("");
  const [searchFilters, setSearchFilters] = useState<FilterState>({});
  const [searchQuery, setSearchQuery] = useState("");

  const {
    tickets,
    isLoading,
    error,
    cancelTicket,
    transitionTicket,
  } = useTickets(dateRange.startDate, dateRange.endDate);

  const [cancellingTicket, setCancellingTicket] = useState<TicketListViewModel | null>(null);
  const [cancelReason, setCancelReason] = useState<CancelReasonValue>("dispatcher_decision");
  const [editingTicket, setEditingTicket] = useState<TicketListViewModel | null>(null);

  useEffect(() => {
    if (activePreset === "custom") return;
    setDateRange(getTicketPresetRange(activePreset, timezone));
  }, [activePreset, timezone]);

  const filterDimensions = useMemo(
    () => buildTicketFilterDimensions(tickets),
    [tickets],
  );

  const activeTickets = useMemo(
    () => filterTickets(tickets, activeFilters, activeSearchQuery),
    [tickets, activeFilters, activeSearchQuery],
  );

  const total = tickets.length;
  const preDispatch = tickets.filter((ticket) => ticket.statusPhase === "pre_dispatch").length;
  const inTransit = tickets.filter((ticket) => ticket.statusPhase === "in_transit").length;
  const atSite = tickets.filter((ticket) => ticket.statusPhase === "on_site").length;
  const completed = tickets.filter((ticket) => ticket.status === "completed").length;
  const shortLoads = tickets.filter((ticket) => ticket.isShortLoad).length;

  const handleActiveFiltersChange = useCallback((next: FilterState) => {
    setActiveFilters(next);
  }, []);

  const handleSearchFiltersChange = useCallback((next: FilterState) => {
    setSearchFilters(next);
  }, []);

  const handlePresetClick = useCallback((preset: TicketDateRangePreset) => {
    setActivePreset(preset);
    setDateRange(getTicketPresetRange(preset, timezone));
  }, [timezone]);

  const handleCustomDate = useCallback((field: "startDate" | "endDate", value: string) => {
    const next = { ...dateRange, [field]: value };

    if (field === "startDate" && next.startDate > next.endDate) {
      next.endDate = next.startDate;
    }
    if (field === "endDate" && next.endDate < next.startDate) {
      next.startDate = next.endDate;
    }

    const validationError = validateTicketDateRange(next.startDate, next.endDate);
    if (validationError) {
      toast.error(validationError);
      return;
    }

    setActivePreset("custom");
    setDateRange(next);
  }, [dateRange]);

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

  async function handleTransition(ticket: TicketListViewModel, toStatus: TicketStatus) {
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
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Tickets</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Review delivery tickets by lifecycle phase or search within a selected date range.
          </p>
        </div>

        <Tabs defaultValue="active">
          <TabsList>
            <TabsTrigger value="active">Active</TabsTrigger>
            <TabsTrigger value="search">Search</TabsTrigger>
          </TabsList>

          <TabsContent value="active">
            <div className="space-y-4">
              <MetricCardGrid
                items={[
                  { label: "Total", value: total },
                  { label: "Pre-Dispatch", value: preDispatch },
                  { label: "In Transit", value: inTransit },
                  { label: "On Site", value: atSite },
                  { label: "Completed", value: completed },
                  { label: "Short Loads", value: shortLoads },
                ]}
              />

              <FilterBar
                leading={(
                  <DateRangeFilter
                    presets={TICKET_DATE_PRESETS}
                    activePreset={activePreset}
                    startDate={dateRange.startDate}
                    endDate={dateRange.endDate}
                    onPresetClick={(preset) => handlePresetClick(preset as TicketDateRangePreset)}
                    onCustomDate={handleCustomDate}
                    helperText={RANGE_HELPER_TEXT}
                  />
                )}
                dimensions={filterDimensions}
                filters={activeFilters}
                onFiltersChange={handleActiveFiltersChange}
                searchQuery={activeSearchQuery}
                onSearchChange={setActiveSearchQuery}
                searchPlaceholder="Search tickets..."
              />

              {activeTickets.length === 0 ? (
                <Card className="flex flex-col items-center justify-center py-16 text-center">
                  <Receipt className="mb-3 h-10 w-10 text-muted-foreground/50" />
                  <p className="text-sm font-medium">
                    {tickets.length === 0 ? "No tickets in this range" : "No matching tickets"}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {tickets.length === 0
                      ? "Try a different date range."
                      : "Try a different filter or search term."}
                  </p>
                </Card>
              ) : (
                <ActiveTicketsTable
                  tickets={activeTickets}
                  onEdit={setEditingTicket}
                  onCancel={setCancellingTicket}
                  onTransition={handleTransition}
                />
              )}
            </div>
          </TabsContent>

          <TabsContent value="search">
            <TicketSearchView
              tickets={tickets}
              filterDimensions={filterDimensions}
              filters={searchFilters}
              onFiltersChange={handleSearchFiltersChange}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              dateRangeControl={(
                <DateRangeFilter
                  presets={TICKET_DATE_PRESETS}
                  activePreset={activePreset}
                  startDate={dateRange.startDate}
                  endDate={dateRange.endDate}
                  onPresetClick={(preset) => handlePresetClick(preset as TicketDateRangePreset)}
                  onCustomDate={handleCustomDate}
                  helperText={RANGE_HELPER_TEXT}
                />
              )}
            />
          </TabsContent>
        </Tabs>
      </div>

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
            onValueChange={(value) => setCancelReason(value as CancelReasonValue)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {cancelReasons.map((reason) => (
                <SelectItem key={reason.value} value={reason.value}>
                  {reason.label}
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
