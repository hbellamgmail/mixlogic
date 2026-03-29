import type { DispatchNeedsLoadsOrderViewModel, DispatchQueueTicketViewModel } from "@dcop/types";
import { AlertTriangle, Clock3, Package, Truck } from "lucide-react";
import { memo, type ComponentType, type ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const orderPriorityLabel: Record<DispatchNeedsLoadsOrderViewModel["priority"], string | null> = {
  hot_load: "Hot Load",
  rush: "Rush",
  normal: null,
};

function QueueShell({
  icon: Icon,
  title,
  count,
  tone,
  empty,
  children,
}: {
  icon: ComponentType<{ className?: string }>;
  title: string;
  count: number;
  tone: "danger" | "warning" | "info";
  empty: string;
  children: ReactNode;
}) {
  return (
    <section className="flex min-h-0 flex-col rounded-xl border bg-card">
      <div className="flex items-center gap-2 border-b px-3 py-2.5">
        <Icon className={cn(
          "h-3.5 w-3.5",
          tone === "danger" && "text-danger",
          tone === "warning" && "text-warning",
          tone === "info" && "text-info",
        )}
        />
        <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{title}</h3>
        <span className="text-xs text-muted-foreground">({count})</span>
      </div>
      <div className="flex-1 space-y-2 overflow-y-auto p-2.5">
        {count === 0 ? (
          <div className="rounded-lg border border-dashed bg-muted/30 px-3 py-5 text-center text-xs text-muted-foreground">
            {empty}
          </div>
        ) : (
          children
        )}
      </div>
    </section>
  );
}

function QueueTicketCard({
  ticket,
  onOpen,
}: {
  ticket: DispatchQueueTicketViewModel;
  onOpen: (ticketId: string) => void;
}) {
  const isLate = (ticket.lateMinutes ?? 0) > 0;

  return (
    <button
      type="button"
      onClick={() => onOpen(ticket.id)}
      className={cn(
        "block w-full rounded-lg border px-3 py-2 text-left transition-colors hover:bg-muted/40",
        ticket.needsTruck && "border-danger/30 bg-danger/5",
        !ticket.needsTruck && isLate && "border-warning/30 bg-warning/5",
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-foreground">
              {ticket.scheduledTimeLabel ?? "No time"}
            </span>
            <span className="text-xs text-muted-foreground">{ticket.ticketNumber}</span>
          </div>
          <p className="mt-1 truncate text-xs text-foreground">
            {ticket.customerName ?? "Unknown customer"}
            {ticket.jobCode ? ` · ${ticket.jobCode}` : ""}
          </p>
        </div>
        {ticket.needsTruck ? (
          <Badge variant="danger" className="shrink-0">Needs truck</Badge>
        ) : isLate ? (
          <Badge variant="warning" className="shrink-0">{ticket.lateMinutes} min late</Badge>
        ) : (
          <Badge variant="info" className="shrink-0">{ticket.statusLabel}</Badge>
        )}
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          Load {ticket.loadLabel} · {ticket.quantityYd} {ticket.quantityUnit}
        </span>
        <span className="truncate">
          {ticket.truckNumber ?? "No truck"}
          {ticket.driverName ? ` · ${ticket.driverName}` : ""}
        </span>
      </div>
      <div className="mt-0.5 text-xs text-muted-foreground">
        {ticket.plantName ?? "Unknown plant"}
      </div>
    </button>
  );
}

function NeedsLoadsCard({
  order,
  onOpen,
  onAssignTruck,
}: {
  order: DispatchNeedsLoadsOrderViewModel;
  onOpen: (orderId: string) => void;
  onAssignTruck: (orderId: string) => void;
}) {
  const priorityLabel = orderPriorityLabel[order.priority];
  const canAssign = order.dispatchState === "ready" && !!order.nextLoad;

  return (
    <div className="rounded-lg border px-3 py-2">
      <button type="button" onClick={() => onOpen(order.id)} className="block w-full text-left">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-foreground">{order.customerName}</p>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {order.orderNumber}
              {order.jobCode ? ` · ${order.jobCode}` : ""}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {priorityLabel && <Badge variant={order.priority === "hot_load" ? "danger" : "warning"}>{priorityLabel}</Badge>}
            <span className="text-xs text-muted-foreground">{order.requestedTimeLabel}</span>
          </div>
        </div>
      </button>

      <div className="mt-2 space-y-1 text-xs text-muted-foreground">
        <div className="flex items-center justify-between gap-2">
          <span>{order.mixName ?? "Unknown mix"}</span>
          <span>{order.quantityRemaining} {order.quantityUnit} remaining</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span>{order.quantityDelivered} delivered</span>
          <span>{order.quantityInPipeline} in pipeline</span>
        </div>
        {order.nextLoad && (
          <div>
            Next load {order.nextLoad.loadLabel} · {order.nextLoad.quantityYd} yd · {order.nextLoad.scheduledTimeLabel}
          </div>
        )}
        {!canAssign && order.dispatchBlockReason && (
          <div className={cn(
            "rounded px-2 py-1",
            order.dispatchState === "needs_truck" ? "bg-info/10 text-info" : "bg-warning/10 text-warning",
          )}
          >
            {order.dispatchBlockReason}
          </div>
        )}
      </div>

      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">{order.plantName}</span>
        <Button
          size="sm"
          variant="outline"
          className="h-7 text-xs"
          disabled={!canAssign}
          onClick={() => onAssignTruck(order.id)}
        >
          Assign truck
        </Button>
      </div>
    </div>
  );
}

interface DispatchActionQueueProps {
  needsTruckQueue: DispatchQueueTicketViewModel[];
  lateOrNextQueue: DispatchQueueTicketViewModel[];
  needsLoadsOrders: DispatchNeedsLoadsOrderViewModel[];
  onOpenTicket: (ticketId: string) => void;
  onOpenOrder: (orderId: string) => void;
  onAssignTruck: (orderId: string) => void;
}

export const DispatchActionQueue = memo(function DispatchActionQueue({
  needsTruckQueue,
  lateOrNextQueue,
  needsLoadsOrders,
  onOpenTicket,
  onOpenOrder,
  onAssignTruck,
}: DispatchActionQueueProps) {
  const lateCount = lateOrNextQueue.filter((ticket) => (ticket.lateMinutes ?? 0) > 0).length;

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-sm font-semibold text-foreground">Action Queue</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Focus the dispatch desk on exceptions and next dispatch decisions first.
        </p>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <QueueShell
          icon={Truck}
          title="Needs Truck"
          count={needsTruckQueue.length}
          tone="danger"
          empty="No scheduled loads are waiting on a truck."
        >
          {needsTruckQueue.map((ticket) => (
            <QueueTicketCard key={ticket.id} ticket={ticket} onOpen={onOpenTicket} />
          ))}
        </QueueShell>

        <QueueShell
          icon={lateCount > 0 ? AlertTriangle : Clock3}
          title="Late / Next Up"
          count={lateOrNextQueue.length}
          tone={lateCount > 0 ? "warning" : "info"}
          empty="No scheduled or assigned loads are in the immediate queue."
        >
          {lateOrNextQueue.map((ticket) => (
            <QueueTicketCard key={ticket.id} ticket={ticket} onOpen={onOpenTicket} />
          ))}
        </QueueShell>

        <QueueShell
          icon={Package}
          title="Needs Loads"
          count={needsLoadsOrders.length}
          tone="info"
          empty="All active orders are fully covered by delivered or in-pipeline quantity."
        >
          {needsLoadsOrders.map((order) => (
            <NeedsLoadsCard
              key={order.id}
              order={order}
              onOpen={onOpenOrder}
              onAssignTruck={onAssignTruck}
            />
          ))}
        </QueueShell>
      </div>
    </section>
  );
});
