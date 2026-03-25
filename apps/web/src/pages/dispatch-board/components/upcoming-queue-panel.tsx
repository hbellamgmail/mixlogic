import { Link } from "react-router-dom";
import { AlertTriangle, Clock, Package } from "lucide-react";

import { cn } from "@/lib/utils";
import type {
  DispatchBoardTicketViewModel,
  NeedsLoadsOrderViewModel,
} from "@/hooks/use-dispatch-board";

// ---------------------------------------------------------------------------
// Section 1 — "Next Up" tickets (scheduled / assigned, sorted by time)
// ---------------------------------------------------------------------------

function UpcomingTicketCard({ ticket }: { ticket: DispatchBoardTicketViewModel }) {
  const isLate = ticket.lateMinutes != null && ticket.lateMinutes > 0;

  return (
    <div
      className={cn(
        "rounded border bg-card px-3 py-2 transition-colors hover:bg-muted/50",
        isLate && "border-danger/40 bg-danger/5",
      )}
    >
      {/* Row 1: time + ticket number + late badge */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {ticket.scheduledTimeLabel ? (
            <span className={cn(
              "shrink-0 text-xs font-semibold tabular-nums",
              isLate ? "text-danger" : "text-foreground",
            )}>
              {ticket.scheduledTimeLabel}
            </span>
          ) : (
            <span className="shrink-0 text-xs text-muted-foreground">No time</span>
          )}
          <span className="text-xs text-muted-foreground">{ticket.ticketNumber}</span>
        </div>
        {isLate && (
          <span className="flex shrink-0 items-center gap-1 rounded bg-danger/10 px-1.5 py-0.5 text-[10px] font-medium text-danger">
            <AlertTriangle className="h-3 w-3" />
            {ticket.lateMinutes} min late
          </span>
        )}
      </div>

      {/* Row 2: customer + job */}
      <div className="mt-1 text-[11px] text-muted-foreground">
        {ticket.customerName && <span>{ticket.customerName}</span>}
        {ticket.jobCode && <span> &middot; {ticket.jobCode}</span>}
      </div>

      {/* Row 3: load info + truck/driver */}
      <div className="mt-0.5 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <span>Load {ticket.loadLabel} &middot; {ticket.quantityYd} {ticket.quantityUnit}</span>
        <span className="shrink-0">
          {ticket.truckNumber ?? "No truck"}
          {ticket.driverName ? ` \u2022 ${ticket.driverName}` : ""}
        </span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Section 2 — "Needs Loads" orders (unfulfilled quantity)
// ---------------------------------------------------------------------------

function NeedsLoadsCard({ order }: { order: NeedsLoadsOrderViewModel }) {
  const pct = order.quantityOrdered > 0
    ? Math.round(((order.quantityDelivered + order.quantityInPipeline) / order.quantityOrdered) * 100)
    : 0;

  return (
    <Link
      to={`/orders/${order.id}`}
      className="block rounded border bg-card px-3 py-2 transition-colors hover:bg-muted/50"
    >
      {/* Row 1: customer + priority */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium truncate">{order.customerName}</span>
        <div className="flex items-center gap-1.5 shrink-0">
          {order.priority !== "normal" && (
            <span className={cn(
              "rounded px-1.5 py-0.5 text-[10px] font-medium uppercase",
              order.priority === "hot_load" && "bg-danger/10 text-danger",
              order.priority === "rush" && "bg-warning/10 text-warning",
            )}>
              {order.priority === "hot_load" ? "hot load" : order.priority}
            </span>
          )}
          <span className="text-[11px] text-muted-foreground">{order.requestedTimeLabel}</span>
        </div>
      </div>

      {/* Row 2: order number + job */}
      <div className="mt-0.5 text-[11px] text-muted-foreground">
        {order.orderNumber}
        {order.jobCode && <span> &middot; {order.jobCode}</span>}
        {order.mixName && <span> &middot; {order.mixName}</span>}
      </div>

      <div className="mt-0.5 text-[11px] text-muted-foreground">
        {order.quantityDelivered} fulfilled
        {order.quantityInPipeline > 0 && <span> &middot; {order.quantityInPipeline} in pipeline</span>}
      </div>

      {/* Row 3: quantity bar */}
      <div className="mt-1.5 space-y-1">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-muted-foreground">
            <span className="font-medium text-foreground">{order.quantityRemaining}</span> {order.quantityUnit} remaining
          </span>
          <span className="text-muted-foreground">{pct}%</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-info transition-all"
            style={{ width: `${Math.min(pct, 100)}%` }}
          />
        </div>
      </div>
    </Link>
  );
}

// ---------------------------------------------------------------------------
// Panel
// ---------------------------------------------------------------------------

interface UpcomingQueuePanelProps {
  upcomingQueue: DispatchBoardTicketViewModel[];
  needsLoadsOrders: NeedsLoadsOrderViewModel[];
}

export function UpcomingQueuePanel({ upcomingQueue, needsLoadsOrders }: UpcomingQueuePanelProps) {
  const lateCount = upcomingQueue.filter((t) => t.lateMinutes != null && t.lateMinutes > 0).length;

  return (
    <div className="flex h-full flex-col border-l bg-card">
      {/* ── Section 1: Next Up ── */}
      <div className="shrink-0 border-b">
        <div className="flex items-center gap-2 px-3 py-2.5">
          <Clock className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Next Up
          </span>
          <span className="text-xs text-muted-foreground">({upcomingQueue.length})</span>
          {lateCount > 0 && (
            <span className="ml-auto flex items-center gap-1 text-[10px] font-medium text-danger">
              <AlertTriangle className="h-3 w-3" />
              {lateCount} late
            </span>
          )}
        </div>

        <div className="max-h-[45vh] space-y-1.5 overflow-y-auto px-2 pb-2">
          {upcomingQueue.length === 0 ? (
            <div className="py-6 text-center text-xs text-muted-foreground">
              No upcoming loads.
            </div>
          ) : (
            upcomingQueue.map((ticket) => (
              <UpcomingTicketCard key={ticket.id} ticket={ticket} />
            ))
          )}
        </div>
      </div>

      {/* ── Section 2: Needs Loads ── */}
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex items-center gap-2 px-3 py-2.5">
          <Package className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Needs Loads
          </span>
          <span className="text-xs text-muted-foreground">({needsLoadsOrders.length})</span>
        </div>

        <div className="flex-1 space-y-1.5 overflow-y-auto px-2 pb-2">
          {needsLoadsOrders.length === 0 ? (
            <div className="py-6 text-center text-xs text-muted-foreground">
              All orders fully fulfilled or covered by in-pipeline loads.
            </div>
          ) : (
            needsLoadsOrders.map((order) => (
              <NeedsLoadsCard key={order.id} order={order} />
            ))
          )}
        </div>
      </div>
    </div>
  );
}
