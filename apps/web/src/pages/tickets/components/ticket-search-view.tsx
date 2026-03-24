import type { TicketListViewModel } from "@dcop/types";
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
  ticketStatusBadgeVariant as statusBadgeVariant,
  billingStatusBadgeVariant as billingBadgeVariant,
} from "@/lib/status-maps";
import { getTicketOutcomeSummary } from "@/lib/ticket-utils";

interface TicketSearchViewProps {
  tickets: TicketListViewModel[];
}

export function TicketSearchView({ tickets }: TicketSearchViewProps) {

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [billingFilter, setBillingFilter] = useState("all");

  const filtered = useMemo(() => {
    let result = tickets;
    if (statusFilter !== "all") {
      result = result.filter((t) => t.status === statusFilter);
    }
    if (billingFilter !== "all") {
      result = result.filter((t) => t.billingStatus === billingFilter);
    }
    if (query.trim()) {
      const q = query.toLowerCase();
      result = result.filter(
        (t) =>
          t.ticketNumber.toLowerCase().includes(q) ||
          t.orderNumber.toLowerCase().includes(q) ||
          t.customerName.toLowerCase().includes(q) ||
          (t.truckNumber ?? "").toLowerCase().includes(q) ||
          (t.driverName ?? "").toLowerCase().includes(q) ||
          t.plantName.toLowerCase().includes(q) ||
          t.mixName.toLowerCase().includes(q),
      );
    }
    return result;
  }, [tickets, statusFilter, billingFilter, query]);

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search ticket #, order #, customer, truck, driver..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            {["scheduled", "assigned", "batching", "loaded", "in_transit", "at_site", "pouring", "returning", "completed"].map((s) => (
              <SelectItem key={s} value={s}>{capitalize(s)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={billingFilter} onValueChange={setBillingFilter}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder="Billing" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Billing</SelectItem>
            {["unbilled", "ready_to_bill", "billed", "partially_billed", "credit_issued", "not_billable", "write_off"].map((s) => (
              <SelectItem key={s} value={s}>{capitalize(s)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <Card className="flex flex-col items-center justify-center py-16 text-center">
          <p className="text-sm font-medium">No matching tickets</p>
          <p className="mt-1 text-sm text-muted-foreground">Try adjusting your filters.</p>
        </Card>
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ticket #</TableHead>
                <TableHead>Order #</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Truck</TableHead>
                <TableHead>Driver</TableHead>
                <TableHead>Plant</TableHead>
                <TableHead className="text-right">Qty</TableHead>
                <TableHead className="text-right">Fulfilled</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Billing</TableHead>
                <TableHead>Scheduled</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.slice(0, 100).map((t) => {
                const outcomeSummary = getTicketOutcomeSummary(t);

                return (
                  <TableRow key={t.id}>
                    <TableCell>
                      <Link to={`/tickets/${t.id}`} className="font-medium text-primary hover:underline">
                        {t.ticketNumber}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Link to={`/orders/${t.orderId}`} className="text-muted-foreground hover:underline">
                        {t.orderNumber}
                      </Link>
                    </TableCell>
                    <TableCell>{t.customerName}</TableCell>
                    <TableCell>{t.truckNumber ?? "\u2014"}</TableCell>
                    <TableCell>{t.driverName ?? "—"}</TableCell>
                    <TableCell>{t.plantName}</TableCell>
                    <TableCell className="text-right">{t.quantityYd} {t.quantityUnit}</TableCell>
                    <TableCell className="text-right">
                      {t.fulfilledQuantityYd != null ? `${t.fulfilledQuantityYd} ${t.quantityUnit}` : "\u2014"}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Badge variant={statusBadgeVariant[t.status] ?? "secondary"}>{capitalize(t.status)}</Badge>
                        {outcomeSummary.shortLabel && outcomeSummary.badgeVariant && (
                          <Badge variant={outcomeSummary.badgeVariant} className="px-1 text-xs">
                            {outcomeSummary.shortLabel}
                          </Badge>
                        )}
                        {t.voidedAt && <Badge variant="secondary" className="px-1 text-xs">Void</Badge>}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={billingBadgeVariant[t.billingStatus] ?? "secondary"}>{capitalize(t.billingStatus)}</Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{t.scheduledTimeLabel}</TableCell>
                  </TableRow>
                );
              })}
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
