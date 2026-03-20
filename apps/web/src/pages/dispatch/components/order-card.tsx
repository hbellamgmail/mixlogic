import type { DispatchOrderViewModel } from "@dcop/types";
import { useDroppable } from "@dnd-kit/core";
import { Factory, Pause, PhoneForwarded, TruckIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { TicketRow } from "./ticket-row";

interface OrderCardProps {
  order: DispatchOrderViewModel;
  onRelease?: (orderId: string) => void;
  onOrderClick?: (orderId: string) => void;
  onTicketClick?: (ticketId: string) => void;
  /** Compact mode hides ticket rows and interactive elements (used for completed jobs) */
  compact?: boolean;
}

export function OrderCard({ order, onRelease, onOrderClick, onTicketClick, compact }: OrderCardProps) {
  const progressPct = order.totalYd > 0 ? Math.round((order.deliveredYd / order.totalYd) * 100) : 0;

  const isUnreleasedWillCall = order.orderType === "will_call" && !order.releasedAt;
  const isHeld = !!order.heldAt;
  const isBlocked = isUnreleasedWillCall || isHeld || !!compact;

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
          <Badge variant="warning" className="text-[10px] px-1 py-0">Will Call</Badge>
        )}
        {isHeld && (
          <Badge variant="warning" className="text-[10px] px-1 py-0">Held</Badge>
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
          {/* Progress bar */}
          {order.deliveredYd > 0 && (
            <div className="mx-3 mb-1.5 h-1 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-success transition-all" style={{ width: `${progressPct}%` }} />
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
          <TicketRow key={ticket.id} ticket={ticket} onTicketClick={onTicketClick} />
        ))}
      </div>
    </div>
  );
}
