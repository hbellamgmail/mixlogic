import type { TicketListViewModel, TicketStatusPhase } from "@dcop/types";
import { Link } from "react-router-dom";
import { MoreHorizontal, Pencil, XCircle, Ban, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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

const phaseOrder: TicketStatusPhase[] = [
  "at_plant",
  "in_transit",
  "on_site",
  "returning",
  "pre_dispatch",
  "terminal",
];

const phaseLabels: Record<TicketStatusPhase, string> = {
  pre_dispatch: "Pre-Dispatch",
  at_plant: "At Plant",
  in_transit: "In Transit",
  on_site: "On Site",
  returning: "Returning",
  terminal: "Completed / Closed",
};

interface ActiveTicketsTableProps {
  tickets: TicketListViewModel[];
  onEdit: (ticket: TicketListViewModel) => void;
  onCancel: (ticket: TicketListViewModel) => void;
  onVoid: (ticket: TicketListViewModel) => void;
  onDelete: (ticket: TicketListViewModel) => void;
}

export function ActiveTicketsTable({
  tickets,
  onEdit,
  onCancel,
  onVoid,
  onDelete,
}: ActiveTicketsTableProps) {
  // Group by phase
  const grouped = new Map<TicketStatusPhase, TicketListViewModel[]>();
  for (const t of tickets) {
    const existing = grouped.get(t.statusPhase) ?? [];
    existing.push(t);
    grouped.set(t.statusPhase, existing);
  }

  const isTerminal = (status: string) =>
    status === "completed" || status === "cancelled" || status === "void" || status === "rejected";

  return (
    <div className="space-y-6">
      {phaseOrder.map((phase) => {
        const group = grouped.get(phase);
        if (!group || group.length === 0) return null;
        return (
          <div key={phase}>
            <div className="mb-2 flex items-center gap-2">
              <h3 className="text-sm font-semibold">{phaseLabels[phase]}</h3>
              <Badge variant="secondary">{group.length}</Badge>
            </div>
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
                    <TableHead>Mix</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Billing</TableHead>
                    <TableHead>Scheduled</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {group.map((ticket) => (
                    <TableRow key={ticket.id}>
                      <TableCell>
                        <Link
                          to={`/tickets/${ticket.id}`}
                          className="font-medium text-primary hover:underline"
                        >
                          {ticket.ticketNumber}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Link
                          to={`/orders/${ticket.orderId}`}
                          className="text-muted-foreground hover:underline"
                        >
                          {ticket.orderNumber}
                        </Link>
                      </TableCell>
                      <TableCell>{ticket.customerName}</TableCell>
                      <TableCell>{ticket.truckNumber ?? "\u2014"}</TableCell>
                      <TableCell>{ticket.driverName ?? "—"}</TableCell>
                      <TableCell>{ticket.plantName}</TableCell>
                      <TableCell className="max-w-[160px] truncate">{ticket.mixName}</TableCell>
                      <TableCell className="text-right">
                        {ticket.quantityYd} {ticket.quantityUnit}
                      </TableCell>
                      <TableCell>
                        <Badge variant={statusBadgeVariant[ticket.status] ?? "secondary"}>
                          {capitalize(ticket.status)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={billingBadgeVariant[ticket.billingStatus] ?? "secondary"}>
                          {capitalize(ticket.billingStatus)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {ticket.scheduledTimeLabel}
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => onEdit(ticket)}>
                              <Pencil className="mr-2 h-4 w-4" />
                              Edit
                            </DropdownMenuItem>
                            {!isTerminal(ticket.status) && (
                              <DropdownMenuItem onClick={() => onCancel(ticket)}>
                                <XCircle className="mr-2 h-4 w-4" />
                                Cancel
                              </DropdownMenuItem>
                            )}
                            {!isTerminal(ticket.status) && (
                              <DropdownMenuItem onClick={() => onVoid(ticket)}>
                                <Ban className="mr-2 h-4 w-4" />
                                Void
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuItem
                              onClick={() => onDelete(ticket)}
                              className="text-destructive focus:text-destructive"
                            >
                              <Trash2 className="mr-2 h-4 w-4" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          </div>
        );
      })}
    </div>
  );
}
