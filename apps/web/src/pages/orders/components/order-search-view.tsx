import { useCallback, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { DateRangeFilter, type DatePreset } from "@/components/date-range-filter";
import { FilterBar, matchesFilter } from "@/components/filter-bar";
import type { FilterDimension, FilterState } from "@/components/faceted-filter";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { capitalize } from "@/lib/format";
import {
  orderStatusBadgeVariant as statusBadgeVariant,
  orderPriorityBadgeVariant as priorityBadgeVariant,
} from "@/lib/status-maps";
import { useOrders } from "@/hooks/use-orders";

const DATE_PRESETS: DatePreset[] = [
  { value: "all_time", label: "All Time" },
  { value: "last_7", label: "Last 7 Days" },
  { value: "last_30", label: "Last 30 Days" },
  { value: "this_month", label: "This Month" },
];

function getSearchDateRange(preset: string): { startDate: string; endDate: string } {
  const today = new Date();
  const fmt = (d: Date) => d.toISOString().slice(0, 10);
  const endDate = fmt(today);

  switch (preset) {
    case "last_7": {
      const d = new Date(today);
      d.setDate(d.getDate() - 7);
      return { startDate: fmt(d), endDate };
    }
    case "last_30": {
      const d = new Date(today);
      d.setDate(d.getDate() - 30);
      return { startDate: fmt(d), endDate };
    }
    case "this_month":
      return { startDate: `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-01`, endDate };
    case "all_time":
    default:
      return { startDate: "", endDate: "" };
  }
}

/**
 * Self-contained search view — fetches its own data via useOrders() so the
 * Queue tab can be date-scoped without affecting Search.  Reference data
 * queries share the same tRPC cache (with 5-min staleTime), so switching
 * to the Search tab triggers at most one fresh query (order.list).
 */
export function OrderSearchView() {
  const { orders, customers, isLoading } = useOrders();

  const [filters, setFilters] = useState<FilterState>({});
  const [searchQuery, setSearchQuery] = useState("");
  const [datePreset, setDatePreset] = useState("all_time");
  const [dateRange, setDateRange] = useState(() => getSearchDateRange("all_time"));

  const handleFiltersChange = useCallback((next: FilterState) => {
    setFilters(next);
  }, []);

  function handleDatePreset(preset: string) {
    setDatePreset(preset);
    setDateRange(getSearchDateRange(preset));
  }

  function handleCustomDate(field: "startDate" | "endDate", value: string) {
    setDatePreset("custom");
    setDateRange((prev) => ({ ...prev, [field]: value }));
  }

  // Build filter dimensions
  const filterDimensions: FilterDimension[] = useMemo(() => {
    const customerOptions = customers
      .map((c) => ({ value: c.name, label: c.name }))
      .sort((a, b) => a.label.localeCompare(b.label));

    return [
      {
        key: "status",
        label: "Status",
        options: [
          { value: "draft", label: "Draft" },
          { value: "confirmed", label: "Confirmed" },
          { value: "scheduled", label: "Scheduled" },
          { value: "in_progress", label: "In Progress" },
          { value: "on_hold", label: "On Hold" },
          { value: "completed", label: "Completed" },
          { value: "cancelled", label: "Cancelled" },
          { value: "invoiced", label: "Invoiced" },
        ],
      },
      {
        key: "priority",
        label: "Priority",
        options: [
          { value: "normal", label: "Normal" },
          { value: "rush", label: "Rush" },
          { value: "hot_load", label: "Hot Load" },
        ],
      },
      {
        key: "customer",
        label: "Customer",
        options: customerOptions,
        searchable: true,
      },
    ];
  }, [customers]);

  const filtered = useMemo(() => {
    let result = orders;

    // Date range
    if (dateRange.startDate) {
      result = result.filter((o) => o.deliveryDate >= dateRange.startDate);
    }
    if (dateRange.endDate) {
      result = result.filter((o) => o.deliveryDate <= dateRange.endDate);
    }

    // Faceted filters
    result = result.filter(
      (o) =>
        matchesFilter(filters.status, o.status) &&
        matchesFilter(filters.priority, o.priority) &&
        matchesFilter(filters.customer, o.customerName),
    );

    // Text search
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (o) =>
          o.orderNumber.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          (o.jobCode ?? "").toLowerCase().includes(q) ||
          (o.jobName ?? "").toLowerCase().includes(q) ||
          (o.poNumber ?? "").toLowerCase().includes(q) ||
          o.mixName.toLowerCase().includes(q),
      );
    }
    return result;
  }, [orders, filters, dateRange, searchQuery]);

  if (isLoading) {
    return (
      <p className="py-12 text-center text-sm text-muted-foreground">Loading orders...</p>
    );
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      <FilterBar
        leading={
          <DateRangeFilter
            presets={DATE_PRESETS}
            activePreset={datePreset}
            startDate={dateRange.startDate}
            endDate={dateRange.endDate}
            onPresetClick={handleDatePreset}
            onCustomDate={handleCustomDate}
          />
        }
        dimensions={filterDimensions}
        filters={filters}
        onFiltersChange={handleFiltersChange}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search order #, customer, job, PO, mix..."
      />

      {/* Results */}
      {filtered.length === 0 ? (
        <Card className="flex flex-col items-center justify-center py-16 text-center">
          <p className="text-sm font-medium">No matching orders</p>
          <p className="mt-1 text-sm text-muted-foreground">Try adjusting your filters.</p>
        </Card>
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order #</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Job</TableHead>
                <TableHead>Mix</TableHead>
                <TableHead className="text-right">Qty</TableHead>
                <TableHead className="text-right">Fill %</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.slice(0, 100).map((o) => (
                <TableRow key={o.id}>
                  <TableCell>
                    <Link to={`/orders/${o.id}`} className="font-medium text-primary hover:underline">
                      {o.orderNumber}
                    </Link>
                  </TableCell>
                  <TableCell>{o.customerName}</TableCell>
                  <TableCell className="text-muted-foreground">{o.jobCode ?? "\u2014"}</TableCell>
                  <TableCell className="max-w-[160px] truncate">{o.mixName}</TableCell>
                  <TableCell className="text-right">
                    {o.quantityDelivered}/{o.quantityOrdered} {o.quantityUnit}
                  </TableCell>
                  <TableCell className="text-right">{o.fillPctLabel}</TableCell>
                  <TableCell className="text-muted-foreground">{o.deliveryDate}</TableCell>
                  <TableCell>
                    {o.priority !== "normal" && (
                      <Badge variant={priorityBadgeVariant[o.priority]}>{capitalize(o.priority)}</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={statusBadgeVariant[o.status] ?? "secondary"}>{capitalize(o.status)}</Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {filtered.length > 100 && (
            <p className="border-t px-4 py-3 text-center text-xs text-muted-foreground">
              Showing first 100 of {filtered.length} results. Use filters to narrow down.
            </p>
          )}
        </Card>
      )}
    </div>
  );
}
