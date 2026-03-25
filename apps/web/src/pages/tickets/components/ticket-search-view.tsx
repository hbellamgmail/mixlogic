import type { ReactNode } from "react";
import type { TicketListViewModel } from "@dcop/types";
import { useMemo } from "react";
import { Link } from "react-router-dom";

import { FilterBar } from "@/components/filter-bar";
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
  ticketStatusBadgeVariant as statusBadgeVariant,
  billingStatusBadgeVariant as billingBadgeVariant,
} from "@/lib/status-maps";
import { getTicketOutcomeSummary } from "@/lib/ticket-utils";
import { filterTickets } from "../ticket-filters";

interface TicketSearchViewProps {
  tickets: TicketListViewModel[];
  filterDimensions: FilterDimension[];
  filters: FilterState;
  onFiltersChange: (filters: FilterState) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  dateRangeControl: ReactNode;
}

export function TicketSearchView({
  tickets,
  filterDimensions,
  filters,
  onFiltersChange,
  searchQuery,
  onSearchChange,
  dateRangeControl,
}: TicketSearchViewProps) {
  const filtered = useMemo(
    () => filterTickets(tickets, filters, searchQuery),
    [tickets, filters, searchQuery],
  );

  return (
    <div className="space-y-4">
      <FilterBar
        leading={dateRangeControl}
        dimensions={filterDimensions}
        filters={filters}
        onFiltersChange={onFiltersChange}
        searchQuery={searchQuery}
        onSearchChange={onSearchChange}
        searchPlaceholder="Search ticket #, order #, customer, job, truck, mix..."
      />

      {filtered.length === 0 ? (
        <Card className="flex flex-col items-center justify-center py-16 text-center">
          <p className="text-sm font-medium">
            {tickets.length === 0 ? "No tickets in this range" : "No matching tickets"}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {tickets.length === 0
              ? "Try a different date range."
              : "Try adjusting your filters."}
          </p>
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
              {filtered.slice(0, 100).map((ticket) => {
                const outcomeSummary = getTicketOutcomeSummary(ticket);

                return (
                  <TableRow key={ticket.id}>
                    <TableCell>
                      <Link to={`/tickets/${ticket.id}`} className="font-medium text-primary hover:underline">
                        {ticket.ticketNumber}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Link to={`/orders/${ticket.orderId}`} className="text-muted-foreground hover:underline">
                        {ticket.orderNumber}
                      </Link>
                    </TableCell>
                    <TableCell>{ticket.customerName}</TableCell>
                    <TableCell>{ticket.truckNumber ?? "\u2014"}</TableCell>
                    <TableCell>{ticket.driverName ?? "\u2014"}</TableCell>
                    <TableCell>{ticket.plantName}</TableCell>
                    <TableCell className="text-right">{ticket.quantityYd} {ticket.quantityUnit}</TableCell>
                    <TableCell className="text-right">
                      {ticket.fulfilledQuantityYd != null ? `${ticket.fulfilledQuantityYd} ${ticket.quantityUnit}` : "\u2014"}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Badge variant={statusBadgeVariant[ticket.status] ?? "secondary"}>
                          {capitalize(ticket.status)}
                        </Badge>
                        {outcomeSummary.shortLabel && outcomeSummary.badgeVariant && (
                          <Badge variant={outcomeSummary.badgeVariant} className="px-1 text-xs">
                            {outcomeSummary.shortLabel}
                          </Badge>
                        )}
                        {ticket.voidedAt && <Badge variant="secondary" className="px-1 text-xs">Void</Badge>}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={billingBadgeVariant[ticket.billingStatus] ?? "secondary"}>
                        {capitalize(ticket.billingStatus)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{ticket.scheduledTimeLabel}</TableCell>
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
