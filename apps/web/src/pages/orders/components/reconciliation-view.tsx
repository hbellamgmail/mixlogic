import type { Order, Customer, ReconciliationRowViewModel, UiTone } from "@dcop/types";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle } from "lucide-react";

import { MetricCardGrid } from "@/components/metric-card";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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

export function ReconciliationView() {
  const { tenantSettings } = useTenantSettings();
  const tz = tenantSettings?.timezone ?? null;
  const [selectedDate, setSelectedDate] = useState(() => offsetDateStr(-1, tz));

  const ordersQuery = trpc.order.listByDate.useQuery({ deliveryDate: selectedDate });
  const customersQuery = trpc.customer.list.useQuery();

  const isLoading = ordersQuery.isLoading || customersQuery.isLoading;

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

  // Metrics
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
      {/* Date picker */}
      <div className="flex items-center gap-3">
        <label htmlFor="recon-date" className="text-sm font-medium">
          Delivery Date
        </label>
        <Input
          id="recon-date"
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          className="w-44"
        />
      </div>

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

      {/* Empty state */}
      {rows.length === 0 && (
        <Card className="flex flex-col items-center justify-center py-16 text-center">
          <p className="text-sm font-medium">No orders for this date</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Select a different delivery date to view reconciliation data.
          </p>
        </Card>
      )}

      {/* Table */}
      {rows.length > 0 && (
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
              {rows.map((row) => (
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
