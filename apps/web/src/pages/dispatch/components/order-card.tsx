import type { DispatchOrderViewModel } from "@dcop/types";
import { useDroppable } from "@dnd-kit/core";
import { Factory, Pause, PhoneForwarded, TruckIcon } from "lucide-react";
import { memo } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { TicketRow } from "./ticket-row";

interface OrderCardProps {
  order: DispatchOrderViewModel;
  onRelease?: (orderId: string) => void;
  onAssignTruck?: (orderId: string) => void;
  onOrderClick?: (orderId: string) => void;
  onTicketClick?: (ticketId: string) => void;
  onTruckClick?: (truckId: string) => void;
  /** Compact mode hides ticket rows and interactive elements (used for completed projects) */
  compact?: boolean;
}

export const OrderCard = memo(function OrderCard({
  order,
  onRelease,
  onAssignTruck,
  onOrderClick,
  onTicketClick,
  onTruckClick,
  compact,
}: OrderCardProps) {
  const progressPct = order.totalYd > 0 ? Math.round((order.deliveredYd / order.totalYd) * 100) : 0;

  const isUnreleasedWillCall = order.orderType === "will_call" && !order.releasedAt;
  const isHeld = !!order.heldAt;
  const isReady = order.dispatchState === "ready";
  const isBlocked = !isReady || !!compact;

  const { setNodeRef, isOver } = useDroppable({
    id: `order-${order.id}`,
    data: { orderId: order.id },
    disabled: isBlocked,
  });

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "rounded border bg-background/50 px-1 py-2 transition-all",
        isOver && !isBlocked && "ring-2 ring-primary border-primary bg-primary/5",
        isBlocked && "opacity-75",
      )}
    >
      {/* Order header */}
      <div className="flex items-center gap-2 px-3 pb-1.5">
        <button
          type="button"
          className="text-xs font-medium text-foreground underline-offset-2 hover:underline"
          onClick={(e) => {
            e.stopPropagation();
            if (onOrderClick) onOrderClick(order.id);
          }}
        >
          {order.code}
        </button>
        {order.orderType === "will_call" && (
          <Badge variant="warning" className="px-1 py-0 text-xs">Will Call</Badge>
        )}
        {isHeld && (
          <Badge variant="warning" className="px-1 py-0 text-xs">Held</Badge>
        )}
        {order.dispatchState === "needs_truck" && (
          <Badge variant="info" className="px-1 py-0 text-xs">Needs Truck</Badge>
        )}
        <span className="text-xs text-muted-foreground">&middot;</span>
        <span className="text-xs text-muted-foreground">{order.mixDescription}</span>
        <span className="text-xs text-muted-foreground">&middot;</span>
        <span className="text-xs text-muted-foreground">{order.totalYd}yd</span>
        <span className="text-xs text-muted-foreground">&middot;</span>
        <span className="text-xs text-muted-foreground">{order.windowLabel}</span>
        <div className="ml-auto flex items-center gap-1.5">
          <Factory className="h-3 w-3 text-muted-foreground" />
          <span className="text-xs text-muted-foreground">{order.plantName}</span>
        </div>
      </div>
      {!compact && (
        <>
          {/* Release button for unreleased will-call */}
          {isUnreleasedWillCall && onRelease && (
            <div className="mx-3 mb-1.5">
              <Button
                size="sm"
                variant="outline"
                className="h-6 text-xs w-full"
                onClick={() => onRelease(order.id)}
              >
                <PhoneForwarded className="mr-1.5 h-3 w-3" />
                Release
              </Button>
            </div>
          )}
          {/* Hold indicator */}
          {isHeld && (
            <div className="mx-3 mb-1.5 flex items-center gap-1.5 rounded bg-yellow-500/10 px-2 py-1">
              <Pause className="h-3 w-3 text-yellow-600" />
              <span className="text-xs text-yellow-700 dark:text-yellow-400">On hold — dispatch blocked</span>
            </div>
          )}
          {!isHeld && order.dispatchBlockReason && (
            <div
              className={cn(
                "mx-3 mb-1.5 flex items-center gap-1.5 rounded px-2 py-1",
                order.dispatchState === "needs_truck"
                  ? "bg-info/10 text-info"
                  : order.dispatchState === "covered"
                    ? "bg-muted text-muted-foreground"
                    : "bg-warning/10 text-warning",
              )}
            >
              <TruckIcon className="h-3 w-3" />
              <span className="text-xs">{order.dispatchBlockReason}</span>
            </div>
          )}
          {/* Progress bar */}
          <div className="mx-3 mb-1.5 space-y-1">
            {order.deliveredYd > 0 && (
              <div className="h-1 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-success transition-all" style={{ width: `${progressPct}%` }} />
              </div>
            )}
            <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>
                {order.deliveredYd} delivered
                {order.inPipelineYd > 0 && <span> · {order.inPipelineYd} in pipeline</span>}
              </span>
              <span>{order.remainingYd} yd remaining</span>
            </div>
          </div>
          {isReady && order.nextLoad && onAssignTruck && (
            <div className="mx-3 mb-1.5 flex items-center justify-between gap-3 rounded border border-dashed border-info/40 bg-info/5 px-2.5 py-2">
              <div className="min-w-0">
                <p className="text-xs font-medium text-foreground">
                  Next load {order.nextLoad.loadLabel} · {order.nextLoad.quantityYd} yd
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {order.nextLoad.mixLabel ? `${order.nextLoad.mixLabel} · ` : ""}
                  {order.nextLoad.scheduledTimeLabel}
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="h-7 shrink-0 text-xs"
                onClick={() => onAssignTruck(order.id)}
              >
                Assign truck
              </Button>
            </div>
          )}
          {/* Drop indicator */}
          {isOver && !isBlocked && (
            <div className="mx-3 mb-1.5 flex items-center gap-1.5 rounded bg-primary/10 px-2 py-1">
              <TruckIcon className="h-3 w-3 text-primary" />
              <span className="text-xs font-medium text-primary">Drop to dispatch next load</span>
            </div>
          )}
        </>
      )}
      {/* Tickets — always shown so dispatchers can drill into details */}
      <div className="divide-y divide-border/50">
        {order.tickets.map((ticket) => (
          <TicketRow
            key={ticket.id}
            ticket={ticket}
            onTicketClick={onTicketClick}
            onTruckClick={onTruckClick}
          />
        ))}
      </div>
    </div>
  );
});
