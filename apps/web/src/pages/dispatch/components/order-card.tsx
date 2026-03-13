import type { DispatchOrderViewModel } from "@dcop/types";
import { Factory } from "lucide-react";

import { TicketRow } from "./ticket-row";

export function OrderCard({ order }: { order: DispatchOrderViewModel }) {
  const progressPct = order.totalYd > 0 ? Math.round((order.deliveredYd / order.totalYd) * 100) : 0;

  return (
    <div className="rounded border bg-background/50 px-1 py-2">
      {/* Order header */}
      <div className="flex items-center gap-2 px-3 pb-1.5">
        <span className="text-xs font-medium text-foreground">{order.code}</span>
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
      {/* Progress bar */}
      {order.deliveredYd > 0 && (
        <div className="mx-3 mb-1.5 h-1 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-success transition-all" style={{ width: `${progressPct}%` }} />
        </div>
      )}
      {/* Tickets */}
      <div className="divide-y divide-border/50">
        {order.tickets.map((ticket) => (
          <TicketRow key={ticket.id} ticket={ticket} />
        ))}
      </div>
    </div>
  );
}
