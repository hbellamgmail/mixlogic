import type { OrderDetailViewModel, TicketListViewModel } from "@dcop/types";
import { Link } from "react-router-dom";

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
import { ticketStatusBadgeVariant as statusBadgeVariant } from "@/lib/status-maps";
import { getTicketOutcomeSummary } from "@/lib/ticket-utils";

interface OrderTicketsTabProps {
  order: OrderDetailViewModel;
  tickets: TicketListViewModel[];
}

export function OrderTicketsTab({ order, tickets }: OrderTicketsTabProps) {
  // Progress bar
  const fillPct = order.quantityOrdered > 0
    ? Math.min(100, Math.round((order.quantityDelivered / order.quantityOrdered) * 100))
    : 0;

  return (
    <div className="space-y-4">
      {/* Progress summary */}
      <Card className="p-4">
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">
            {order.quantityDelivered} / {order.quantityOrdered} {order.quantityUnit} fulfilled
          </span>
          <span className="font-medium">{fillPct}%</span>
        </div>
        <div className="mt-2 h-2 rounded-full bg-muted">
          <div
            className="h-2 rounded-full bg-primary transition-all"
            style={{ width: `${fillPct}%` }}
          />
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          {tickets.length} ticket{tickets.length !== 1 ? "s" : ""}
          {" \u2022 "}
          {tickets.filter((t) => t.statusPhase === "terminal" && t.status === "completed").length} completed
        </p>
      </Card>

      {/* Ticket table */}
      {tickets.length === 0 ? (
        <Card className="flex flex-col items-center justify-center py-12 text-center">
          <p className="text-sm text-muted-foreground">No tickets for this order yet.</p>
        </Card>
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ticket #</TableHead>
                <TableHead>Load</TableHead>
                <TableHead className="hidden sm:table-cell">Truck</TableHead>
                <TableHead className="hidden md:table-cell">Driver</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Qty Batched</TableHead>
                <TableHead className="hidden sm:table-cell text-right">Discharged</TableHead>
                <TableHead className="hidden sm:table-cell text-right">Fulfilled</TableHead>
                <TableHead className="hidden lg:table-cell">Scheduled</TableHead>
                <TableHead className="hidden lg:table-cell">Cycle</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tickets.map((t) => {
                const outcomeSummary = getTicketOutcomeSummary(t);

                return (
                <TableRow key={t.id}>
                  <TableCell>
                    <Link to={`/tickets/${t.id}`} className="font-medium hover:underline">
                      {t.ticketNumber}
                    </Link>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{t.loadLabel}</TableCell>
                  <TableCell className="hidden sm:table-cell text-muted-foreground">
                    {t.truckNumber}
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-muted-foreground">
                    {t.driverName ?? "\u2014"}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Badge variant={statusBadgeVariant[t.status]}>{capitalize(t.status)}</Badge>
                      {outcomeSummary.shortLabel && outcomeSummary.badgeVariant && (
                        <Badge variant={outcomeSummary.badgeVariant} className="px-1 text-xs">
                          {outcomeSummary.shortLabel}
                        </Badge>
                      )}
                      {t.voidedAt && <Badge variant="secondary" className="px-1 text-xs">Void</Badge>}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    {t.quantityBatched != null ? `${t.quantityBatched} ${t.quantityUnit}` : "\u2014"}
                  </TableCell>
                  <TableCell className="hidden sm:table-cell text-right">
                    {t.quantityDischarged != null ? `${t.quantityDischarged} ${t.quantityUnit}` : "\u2014"}
                  </TableCell>
                  <TableCell className="hidden sm:table-cell text-right">
                    {t.fulfilledQuantityYd != null ? `${t.fulfilledQuantityYd} ${t.quantityUnit}` : "\u2014"}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell text-muted-foreground">
                    {t.scheduledTimeLabel}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell text-muted-foreground">
                    {t.cycleTimeLabel}
                  </TableCell>
                </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
