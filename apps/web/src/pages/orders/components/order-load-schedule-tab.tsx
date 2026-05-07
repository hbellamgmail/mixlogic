import type { OrderDetailViewModel, TicketLineViewModel, TicketListViewModel, PlannedLoad, LoadPlanResult } from "@dcop/types";
import { Link } from "react-router-dom";

import { PhoneForwarded, Info } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { formatTime, localDateStr } from "@/lib/format";
import { plannedLoadStatusBadgeVariant, plannedLoadStatusLabel, ticketStatusBadgeVariant } from "@/lib/status-maps";
import { capitalize } from "@/lib/format";
import { getTicketOutcomeSummary } from "@/lib/ticket-utils";

interface OrderLoadScheduleTabProps {
  order: OrderDetailViewModel;
  tickets: TicketListViewModel[];
  ticketLinesByTicketId: Map<string, TicketLineViewModel[]>;
  loadPlan: LoadPlanResult;
  timezone?: string | null;
  isUnreleasedWillCall?: boolean;
  isHeld?: boolean;
  onDispatchLoad: (load: PlannedLoad) => void;
  onQueueAll: () => void;
  onRelease?: () => void;
}

export function OrderLoadScheduleTab({
  order,
  tickets,
  ticketLinesByTicketId,
  loadPlan,
  timezone,
  isUnreleasedWillCall = false,
  isHeld = false,
  onDispatchLoad,
  onQueueAll,
  onRelease,
}: OrderLoadScheduleTabProps) {
  const fillPct = order.quantityOrdered > 0
    ? Math.min(100, Math.round((order.quantityDelivered / order.quantityOrdered) * 100))
    : 0;

  const isTerminal = order.status === "cancelled" || order.status === "completed" || order.status === "invoiced";

  const todayStr = localDateStr(timezone);
  const isPastDeliveryDate = order.deliveryDate < todayStr;

  const scheduledTicketIds = new Set(
    loadPlan.loads.flatMap((load) => [load.ticketId, load.cancelledTicketId].filter(Boolean)),
  );
  const unmatchedTickets = tickets.filter((ticket) => !scheduledTicketIds.has(ticket.id));

  return (
    <div className="space-y-4">
      {/* Will-call banner */}
      {isUnreleasedWillCall && (
        <div className="flex items-center gap-3 rounded-md border border-yellow-500/30 bg-yellow-500/10 px-4 py-3">
          <Info className="h-4 w-4 shrink-0 text-yellow-600" />
          <p className="text-sm text-yellow-700 dark:text-yellow-400">
            This is a will-call order. Release it to enable dispatch.
          </p>
          {onRelease && (
            <Button size="sm" variant="outline" className="ml-auto shrink-0" onClick={onRelease}>
              <PhoneForwarded className="mr-2 h-3.5 w-3.5" />
              Release
            </Button>
          )}
        </div>
      )}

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
        <div className="mt-2 flex items-center justify-between">
          <p className="text-xs text-muted-foreground">
            {loadPlan.dispatchedCount} of {loadPlan.totalLoads} loads dispatched
            {" \u2022 "}
            {loadPlan.effectiveLoadSize} {order.quantityUnit}/load
            {" \u2022 "}
            {loadPlan.effectiveSpacing} min spacing
          </p>
          {!isTerminal && loadPlan.remainingCount > 0 && (
            <Button size="sm" onClick={onQueueAll} disabled={isPastDeliveryDate || isHeld}>
              Queue All ({loadPlan.remainingCount})
            </Button>
          )}
          {isPastDeliveryDate && !isTerminal && (
            <span className="text-xs text-muted-foreground">Dispatch disabled — past delivery date</span>
          )}
        </div>
      </Card>

      {/* Load schedule table */}
      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-16">Load</TableHead>
              <TableHead className="text-right">Qty</TableHead>
              <TableHead>Product</TableHead>
              <TableHead>Arrive Time</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Ticket #</TableHead>
              <TableHead className="hidden sm:table-cell">Truck</TableHead>
              <TableHead className="hidden md:table-cell">Driver</TableHead>
              <TableHead className="w-24" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {loadPlan.loads.map((load) => {
              const matchedTicket = load.ticketId
                ? tickets.find((t) => t.id === load.ticketId)
                : null;
              const outcomeSummary = matchedTicket ? getTicketOutcomeSummary(matchedTicket) : null;
              const ticketLines = matchedTicket ? (ticketLinesByTicketId.get(matchedTicket.id) ?? []) : [];
              const primaryLine = ticketLines.find((line) => line.lineType === "primary");
              const productLabel = primaryLine?.productLabel ?? load.mixLabel ?? order.primaryMixName ?? "\u2014";
              const shippedQty = primaryLine?.shippedQty ?? matchedTicket?.quantityBatched ?? null;
              const billableQty = primaryLine?.billableQty ?? matchedTicket?.fulfilledQuantityYd ?? null;

              return (
                <TableRow key={load.loadNumber}>
                  <TableCell className="font-medium">
                    {load.displayLabel}
                  </TableCell>
                  <TableCell className="text-right">
                    {load.quantityYd} {order.quantityUnit}
                  </TableCell>
                  <TableCell>
                    <div className="max-w-64 truncate">{productLabel}</div>
                    {matchedTicket && (
                      <div className="text-xs text-muted-foreground">
                        Shipped {shippedQty ?? "\u2014"} / billable {billableQty ?? "\u2014"} {primaryLine?.unit ?? matchedTicket.quantityUnit}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatTime(load.plannedArriveTime, timezone)}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Badge variant={plannedLoadStatusBadgeVariant[load.status]}>
                        {plannedLoadStatusLabel[load.status]}
                      </Badge>
                      {outcomeSummary?.shortLabel && outcomeSummary.badgeVariant && (
                        <Badge variant={outcomeSummary.badgeVariant} className="px-1 text-xs">
                          {outcomeSummary.shortLabel}
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    {matchedTicket ? (
                      <Link to={`/tickets/${matchedTicket.id}`} className="font-medium hover:underline">
                        {matchedTicket.ticketNumber}
                      </Link>
                    ) : load.cancelledTicketId ? (
                      <span className="text-xs text-muted-foreground line-through">
                        #{load.cancelledTicketNumber}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">{"\u2014"}</span>
                    )}
                  </TableCell>
                  <TableCell className="hidden sm:table-cell text-muted-foreground">
                    {matchedTicket?.truckNumber ?? "\u2014"}
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-muted-foreground">
                    {matchedTicket?.driverName ?? "\u2014"}
                  </TableCell>
                  <TableCell>
                    {load.status === "planned" && !isTerminal && !isPastDeliveryDate && !isUnreleasedWillCall && !isHeld ? (
                      <Button variant="outline" size="sm" onClick={() => onDispatchLoad(load)}>
                        Dispatch
                      </Button>
                    ) : load.ticketId ? (
                      <Button variant="ghost" size="sm" asChild>
                        <Link to={`/tickets/${load.ticketId}`}>View</Link>
                      </Button>
                    ) : null}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>

      {/* Unmatched tickets */}
      {unmatchedTickets.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-medium text-muted-foreground">
            Other Tickets ({unmatchedTickets.length})
          </h3>
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Ticket #</TableHead>
                  <TableHead className="text-right">Qty</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="hidden sm:table-cell">Truck</TableHead>
                  <TableHead className="hidden md:table-cell">Driver</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {unmatchedTickets.map((t) => {
                  const outcomeSummary = getTicketOutcomeSummary(t);

                  return (
                  <TableRow key={t.id}>
                    <TableCell>
                      <Link to={`/tickets/${t.id}`} className="font-medium hover:underline">
                        {t.ticketNumber}
                      </Link>
                    </TableCell>
                    <TableCell className="text-right">
                      {t.quantityYd} {t.quantityUnit}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Badge variant={ticketStatusBadgeVariant[t.status]}>{capitalize(t.status)}</Badge>
                        {outcomeSummary.shortLabel && outcomeSummary.badgeVariant && (
                          <Badge variant={outcomeSummary.badgeVariant} className="px-1 text-xs">
                            {outcomeSummary.shortLabel}
                          </Badge>
                        )}
                        {t.voidedAt && <Badge variant="secondary" className="px-1 text-xs">Void</Badge>}
                      </div>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell text-muted-foreground">
                      {t.truckNumber}
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-muted-foreground">
                      {t.driverName ?? "\u2014"}
                    </TableCell>
                  </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>
        </div>
      )}
    </div>
  );
}
