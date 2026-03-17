import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Search } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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

/**
 * Self-contained search view — fetches its own data via useOrders() so the
 * Queue tab can be date-scoped without affecting Search.  Reference data
 * queries share the same tRPC cache (with 5-min staleTime), so switching
 * to the Search tab triggers at most one fresh query (order.list).
 */
export function OrderSearchView() {
  const { orders, isLoading } = useOrders();

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const filtered = useMemo(() => {
    let result = orders;
    if (statusFilter !== "all") {
      result = result.filter((o) => o.status === statusFilter);
    }
    if (dateFrom) {
      result = result.filter((o) => o.deliveryDate >= dateFrom);
    }
    if (dateTo) {
      result = result.filter((o) => o.deliveryDate <= dateTo);
    }
    if (query.trim()) {
      const q = query.toLowerCase();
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
  }, [orders, statusFilter, dateFrom, dateTo, query]);

  if (isLoading) {
    return (
      <p className="py-12 text-center text-sm text-muted-foreground">Loading orders...</p>
    );
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search order #, customer, job, PO, mix..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            {["draft", "confirmed", "scheduled", "in_progress", "completed", "invoiced", "cancelled", "on_hold"].map((s) => (
              <SelectItem key={s} value={s}>{capitalize(s)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          className="w-36"
          placeholder="From"
        />
        <Input
          type="date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          className="w-36"
          placeholder="To"
        />
      </div>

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
