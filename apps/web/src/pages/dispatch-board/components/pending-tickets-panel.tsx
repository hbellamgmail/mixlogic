import { ClipboardList } from "lucide-react";

import type { DispatchBoardTicketViewModel } from "@/hooks/use-dispatch-board";

interface PendingTicketsPanelProps {
  tickets: DispatchBoardTicketViewModel[];
}

function TicketCard({ ticket }: { ticket: DispatchBoardTicketViewModel }) {
  return (
    <div className="rounded border bg-card px-3 py-2 transition-colors hover:bg-muted/50">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium">{ticket.ticketNumber}</span>
        {ticket.scheduledTimeLabel && (
          <span className="text-[11px] text-muted-foreground">{ticket.scheduledTimeLabel}</span>
        )}
      </div>
      <div className="mt-1 space-y-0.5 text-[11px] text-muted-foreground">
        {ticket.customerName && <div>{ticket.customerName}</div>}
        {ticket.jobCode && <div>Job: {ticket.jobCode}</div>}
        <div>
          Load {ticket.loadLabel} &middot; {ticket.quantityYd} {ticket.quantityUnit}
        </div>
        {ticket.plantName && <div>{ticket.plantName}</div>}
      </div>
    </div>
  );
}

export function PendingTicketsPanel({ tickets }: PendingTicketsPanelProps) {
  return (
    <div className="flex h-full flex-col border-l bg-card">
      <div className="flex items-center gap-2 border-b px-3 py-2.5">
        <ClipboardList className="h-3.5 w-3.5 text-muted-foreground" />
        <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Awaiting Dispatch
        </span>
        <span className="text-xs text-muted-foreground">({tickets.length})</span>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto px-2 py-3">
        {tickets.length === 0 ? (
          <div className="py-8 text-center text-xs text-muted-foreground">
            All tickets dispatched.
          </div>
        ) : (
          tickets.map((ticket) => (
            <TicketCard key={ticket.id} ticket={ticket} />
          ))
        )}
      </div>
    </div>
  );
}
