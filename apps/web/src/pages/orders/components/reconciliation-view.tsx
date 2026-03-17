import type { Order, Customer, ReconciliationRowViewModel, UiTone } from "@dcop/types";
import { useCallback, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle } from "lucide-react";

import { DateRangeFilter, type DatePreset } from "@/components/date-range-filter";
import { FilterBar, matchesFilter } from "@/components/filter-bar";
import type { FilterDimension, FilterState } from "@/components/faceted-filter";
import { MetricCardGrid } from "@/components/metric-card";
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
import { capitalize, offsetDateStr } from "@/lib/format";
import { orderStatusBadgeVariant as statusBadgeVariant, fillPctBadgeVariant } from "@/lib/status-maps";
import { trpc } from "@/lib/trpc";
import { useTenantSettings } from "@/hooks/use-tenant-settings";

const statusTone: Record<string, UiTone> = {
  draft: "neutral",
  confirmed: "success",
  scheduled: "info",
  in_progress: "info",
  completed: "success",
  invoiced: "neutral",
  cancelled: "danger",
  on_hold: "warning",
};

function fillTone(pct: number): UiTone {
  if (pct >= 95) return "success";
  if (pct >= 80) return "warning";
  return "danger";
}

const DATE_PRESETS: DatePreset[] = [
  { value: "yesterday", label: "Yesterday" },
  { value: "today", label: "Today" },
  { value: "2_days_ago", label: "2 Days Ago" },
  { value: "3_days_ago", label: "3 Days Ago" },
];

function getReconDate(preset: string, tz: string | null): string {
  switch (preset) {
    case "yesterday":
      return offsetDateStr(-1, tz);
    case "today":
      return offsetDateStr(0, tz);
    case "2_days_ago":
      return offsetDateStr(-2, tz);
    case "3_days_ago":
      return offsetDateStr(-3, tz);
    default:
      return offsetDateStr(-1, tz);
  }
}

export function ReconciliationView() {
  const { tenantSettings } = useTenantSettings();
  const tz = tenantSettings?.timezone ?? null;

  const [datePreset, setDatePreset] = useState("yesterday");
  const [selectedDate, setSelectedDate] = useState(() => offsetDateStr(-1, tz));
  const [filters, setFilters] = useState<FilterState>({});
  const [searchQuery, setSearchQuery] = useState("");

  const ordersQuery = trpc.order.listByDate.useQuery({ deliveryDate: selectedDate });
  const customersQuery = trpc.customer.list.useQuery();

  const isLoading = ordersQuery.isLoading || customersQuery.isLoading;

  function handleDatePreset(preset: string) {
    setDatePreset(preset);
    setSelectedDate(getReconDate(preset, tz));
  }

  function handleCustomDate(_field: "startDate" | "endDate", value: string) {
    setDatePreset("custom");
    setSelectedDate(value);
  }

  const handleFiltersChange = useCallback((next: FilterState) => {
    setFilters(next);
  }, []);

  const customerLookup = useMemo(() => {
    const map = new Map<string, Customer>();
    for (const c of customersQuery.data ?? []) map.set(c.id, c);
    return map;
  }, [customersQuery.data]);

  const rows: ReconciliationRowViewModel[] = useMemo(() => {
    return (ordersQuery.data ?? []).map((order: Order) => {
      const pct =
        order.quantityOrdered > 0
          ? Math.round((order.quantityDelivered / order.quantityOrdered) * 100)
          : 0;
      const customer = customerLookup.get(order.customerId);
      return {
        id: order.id,
        orderNumber: order.orderNumber,
        customerName: customer?.name ?? "Unknown",
        poNumber: order.poNumber,
        quantityOrdered: order.quantityOrdered,
        quantityDelivered: order.quantityDelivered,
        quantityUnit: order.quantityUnit,
        fillPct: pct,
        fillPctLabel: `${pct}%`,
        fillTone: fillTone(pct),
        status: order.status,
        statusTone: statusTone[order.status] ?? "neutral",
        ticketCount: 0,
        hasDiscrepancy: pct < 95 && order.status !== "cancelled",
      };
    });
  }, [ordersQuery.data, customerLookup]);

  // Build filter dimensions from row data
  const filterDimensions: FilterDimension[] = useMemo(() => {
    const customerNames = [...new Set(rows.map((r) => r.customerName))].sort();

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
        key: "discrepancy",
        label: "Discrepancy",
        options: [
          { value: "yes", label: "Has Discrepancy" },
          { value: "no", label: "No Discrepancy" },
        ],
      },
      {
        key: "customer",
        label: "Customer",
        options: customerNames.map((n) => ({ value: n, label: n })),
        searchable: customerNames.length > 6,
      },
    ];
  }, [rows]);

  // Apply filters
  const filteredRows = useMemo(() => {
    let result = rows;

    result = result.filter(
      (r) =>
        matchesFilter(filters.status, r.status) &&
        matchesFilter(filters.customer, r.customerName) &&
        matchesFilter(filters.discrepancy, r.hasDiscrepancy ? "yes" : "no"),
    );

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (r) =>
          r.orderNumber.toLowerCase().includes(q) ||
          r.customerName.toLowerCase().includes(q) ||
          (r.poNumber ?? "").toLowerCase().includes(q),
      );
    }

    return result;
  }, [rows, filters, searchQuery]);

  // Metrics (from unfiltered rows for the selected date)
  const totalOrders = rows.length;
  const totalOrdered = rows.reduce((s, r) => s + r.quantityOrdered, 0);
  const totalDelivered = rows.reduce((s, r) => s + r.quantityDelivered, 0);
  const overallFillPct = totalOrdered > 0 ? Math.round((totalDelivered / totalOrdered) * 100) : 0;
  const discrepancyCount = rows.filter((r) => r.hasDiscrepancy).length;
  const cancelledCount = rows.filter((r) => r.status === "cancelled").length;

  if (isLoading) {
    return <p className="py-12 text-center text-sm text-muted-foreground">Loading reconciliation data...</p>;
  }

  return (
    <div className="space-y-4">
      {/* Metrics */}
      <MetricCardGrid
        items={[
          { label: "Total Orders", value: totalOrders },
          { label: "Qty Ordered", value: `${totalOrdered.toLocaleString()} yd` },
          { label: "Qty Delivered", value: `${totalDelivered.toLocaleString()} yd` },
          { label: "Fill Rate", value: `${overallFillPct}%` },
          { label: "Discrepancies", value: discrepancyCount },
          { label: "Cancelled", value: cancelledCount },
        ]}
      />

      {/* Filters */}
      <FilterBar
        leading={
          <DateRangeFilter
            presets={DATE_PRESETS}
            activePreset={datePreset}
            startDate={selectedDate}
            endDate={selectedDate}
            onPresetClick={handleDatePreset}
            onCustomDate={handleCustomDate}
          />
        }
        dimensions={filterDimensions}
        filters={filters}
        onFiltersChange={handleFiltersChange}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search orders..."
      />

      {/* Empty state */}
      {filteredRows.length === 0 && (
        <Card className="flex flex-col items-center justify-center py-16 text-center">
          <p className="text-sm font-medium">
            {rows.length === 0 ? "No orders for this date" : "No matching orders"}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {rows.length === 0
              ? "Select a different delivery date to view reconciliation data."
              : "Try adjusting your filters."}
          </p>
        </Card>
      )}

      {/* Table */}
      {filteredRows.length > 0 && (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order #</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>PO #</TableHead>
                <TableHead className="text-right">Ordered</TableHead>
                <TableHead className="text-right">Delivered</TableHead>
                <TableHead className="text-right">Fill %</TableHead>
                <TableHead>Status</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredRows.map((row) => (
                <TableRow
                  key={row.id}
                  className={row.hasDiscrepancy ? "bg-warning/5" : undefined}
                >
                  <TableCell>
                    <Link
                      to={`/orders/${row.id}`}
                      className="font-medium text-primary hover:underline"
                    >
                      {row.orderNumber}
                    </Link>
                  </TableCell>
                  <TableCell>{row.customerName}</TableCell>
                  <TableCell className="text-muted-foreground">{row.poNumber ?? "—"}</TableCell>
                  <TableCell className="text-right">
                    {row.quantityOrdered} {row.quantityUnit}
                  </TableCell>
                  <TableCell className="text-right">
                    {row.quantityDelivered} {row.quantityUnit}
                  </TableCell>
                  <TableCell className="text-right">
                    <Badge variant={fillPctBadgeVariant(row.fillPct)}>
                      {row.fillPctLabel}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={statusBadgeVariant[row.status] ?? "secondary"}>
                      {capitalize(row.status)}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {row.hasDiscrepancy && (
                      <AlertTriangle className="h-4 w-4 text-warning" />
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
