import type { OrderDetailViewModel, TicketLineViewModel, TicketListViewModel } from "@dcop/types";
import { Fragment } from "react";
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
  ticketLinesByTicketId: Map<string, TicketLineViewModel[]>;
}

function formatQty(value: number | null | undefined, unit: string) {
  return value == null ? "\u2014" : `${value} ${unit}`;
}

function sourceLabel(source: TicketLineViewModel["source"]) {
  return source === "auto_applied" ? "Automatic" : capitalize(source);
}

export function OrderTicketsTab({ order, tickets, ticketLinesByTicketId }: OrderTicketsTabProps) {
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
                <TableHead className="text-right">Primary Shipped</TableHead>
                <TableHead className="hidden sm:table-cell text-right">Primary Billable</TableHead>
                <TableHead className="hidden lg:table-cell">Scheduled</TableHead>
                <TableHead className="hidden lg:table-cell">Cycle</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tickets.map((t) => {
                const outcomeSummary = getTicketOutcomeSummary(t);
                const lines = ticketLinesByTicketId.get(t.id) ?? [];
                const primaryLine = lines.find((line) => line.lineType === "primary");
                const shippedQty = primaryLine?.shippedQty ?? t.quantityBatched;
                const billableQty = primaryLine?.billableQty ?? t.fulfilledQuantityYd;

                return (
                  <Fragment key={t.id}>
                    <TableRow>
                      <TableCell>
                        <Link to={`/tickets/${t.id}`} className="font-medium hover:underline">
                          {t.ticketNumber}
                        </Link>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{t.loadLabel}</TableCell>
                      <TableCell className="hidden sm:table-cell text-muted-foreground">
                        {t.truckNumber ?? "\u2014"}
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
                      <TableCell className="text-right">{formatQty(shippedQty, t.quantityUnit)}</TableCell>
                      <TableCell className="hidden sm:table-cell text-right">
                        {formatQty(billableQty, t.quantityUnit)}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell text-muted-foreground">
                        {t.scheduledTimeLabel}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell text-muted-foreground">
                        {t.cycleTimeLabel}
                      </TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell colSpan={9} className="bg-muted/20 px-4 py-3">
                        {lines.length === 0 ? (
                          <p className="text-xs text-muted-foreground">
                            No ticket lines recorded for this ticket.
                          </p>
                        ) : (
                          <div className="overflow-hidden rounded-md border bg-card">
                            <Table>
                              <TableHeader>
                                <TableRow>
                                  <TableHead>Type</TableHead>
                                  <TableHead>Product</TableHead>
                                  <TableHead className="text-right">Planned</TableHead>
                                  <TableHead className="text-right">Shipped</TableHead>
                                  <TableHead className="hidden md:table-cell text-right">Discharged</TableHead>
                                  <TableHead className="hidden md:table-cell text-right">Returned</TableHead>
                                  <TableHead className="text-right">Billable</TableHead>
                                  <TableHead>Source</TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {lines.map((line) => (
                                  <TableRow key={line.id}>
                                    <TableCell className="capitalize">{line.lineType}</TableCell>
                                    <TableCell>{line.productLabel}</TableCell>
                                    <TableCell className="text-right">{formatQty(line.plannedQty, line.unit)}</TableCell>
                                    <TableCell className="text-right">{formatQty(line.shippedQty, line.unit)}</TableCell>
                                    <TableCell className="hidden md:table-cell text-right">{formatQty(line.dischargedQty, line.unit)}</TableCell>
                                    <TableCell className="hidden md:table-cell text-right">{formatQty(line.returnedQty, line.unit)}</TableCell>
                                    <TableCell className="text-right">{formatQty(line.billableQty, line.unit)}</TableCell>
                                    <TableCell>
                                      <div className="flex flex-wrap items-center gap-1">
                                        <Badge variant={line.source === "auto_applied" ? "secondary" : "outline"} className="px-1 text-xs">
                                          {sourceLabel(line.source)}
                                        </Badge>
                                        {line.waived && (
                                          <Badge variant="warning" className="px-1 text-xs">
                                            Waived
                                          </Badge>
                                        )}
                                      </div>
                                    </TableCell>
                                  </TableRow>
                                ))}
                              </TableBody>
                            </Table>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  </Fragment>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
