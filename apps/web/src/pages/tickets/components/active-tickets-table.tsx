import type { TicketListViewModel, TicketStatus, TicketStatusPhase } from "@dcop/types";
import { TICKET_TRANSITIONS } from "@dcop/types";
import { Link } from "react-router-dom";
import {
  MoreHorizontal, Pencil, XCircle, Pause, Play,
  ChevronRight,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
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
import { getTicketOutcomeSummary, getTicketPermissions } from "@/lib/ticket-utils";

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

const ADVANCE_LABELS: Record<string, string> = {
  assigned: "Assign",
  batching: "Start Batch",
  loaded: "Mark Loaded",
  in_transit: "Depart Plant",
  at_site: "Arrive at Site",
  pouring: "Start Pour",
  returning: "Leave Site",
  completed: "Complete",
};

interface ActiveTicketsTableProps {
  tickets: TicketListViewModel[];
  onEdit: (ticket: TicketListViewModel) => void;
  onCancel: (ticket: TicketListViewModel) => void;
  onHold?: (ticket: TicketListViewModel) => void;
  onResume?: (ticket: TicketListViewModel) => void;
  onTransition?: (ticket: TicketListViewModel, toStatus: TicketStatus) => void;
}

export function ActiveTicketsTable({
  tickets,
  onEdit,
  onCancel,
  onHold,
  onResume,
  onTransition,
}: ActiveTicketsTableProps) {
  // Group by phase
  const grouped = new Map<TicketStatusPhase, TicketListViewModel[]>();
  for (const t of tickets) {
    const existing = grouped.get(t.statusPhase) ?? [];
    existing.push(t);
    grouped.set(t.statusPhase, existing);
  }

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
                  {group.map((ticket) => {
                    const permissions = getTicketPermissions(ticket);
                    const outcomeSummary = getTicketOutcomeSummary(ticket);
                    const held = permissions.isHeld;
                    const voided = permissions.isVoided;

                    // Valid advance transitions (exclude back-to-scheduled)
                    const transitions = ((outcomeSummary.outcomeType === "cancelled"
                      ? []
                      : (TICKET_TRANSITIONS[ticket.status] ?? [])) as TicketStatus[])
                      .filter((t) => t !== "scheduled");

                    return (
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
                        <TableCell>{ticket.driverName ?? "\u2014"}</TableCell>
                        <TableCell>{ticket.plantName}</TableCell>
                        <TableCell className="max-w-[160px] truncate">{ticket.mixName}</TableCell>
                        <TableCell className="text-right">
                          {ticket.quantityYd} {ticket.quantityUnit}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Badge variant={statusBadgeVariant[ticket.status] ?? "secondary"}>
                              {capitalize(ticket.status)}
                            </Badge>
                            {outcomeSummary.shortLabel && outcomeSummary.badgeVariant && (
                              <Badge variant={outcomeSummary.badgeVariant} className="px-1 text-xs">
                                {outcomeSummary.shortLabel}
                              </Badge>
                            )}
                            {held && <Badge variant="outline" className="border-warning px-1 text-xs text-warning">Held</Badge>}
                            {voided && <Badge variant="secondary" className="px-1 text-xs">Void</Badge>}
                          </div>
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

                              {/* Advance transitions */}
                              {transitions.length > 0 && onTransition && !held && (
                                transitions.length === 1 ? (
                                  <DropdownMenuItem onClick={() => onTransition(ticket, transitions[0])}>
                                    <ChevronRight className="mr-2 h-4 w-4" />
                                    {ADVANCE_LABELS[transitions[0]] ?? capitalize(transitions[0])}
                                  </DropdownMenuItem>
                                ) : (
                                  <DropdownMenuSub>
                                    <DropdownMenuSubTrigger>
                                      <ChevronRight className="mr-2 h-4 w-4" />
                                      Advance
                                    </DropdownMenuSubTrigger>
                                    <DropdownMenuSubContent>
                                      {transitions.map((t) => (
                                        <DropdownMenuItem key={t} onClick={() => onTransition(ticket, t)}>
                                          {ADVANCE_LABELS[t] ?? capitalize(t)}
                                        </DropdownMenuItem>
                                      ))}
                                    </DropdownMenuSubContent>
                                  </DropdownMenuSub>
                                )
                              )}

                              {/* Hold / Resume */}
                              {permissions.canHold && onHold && (
                                <DropdownMenuItem onClick={() => onHold(ticket)}>
                                  <Pause className="mr-2 h-4 w-4" />
                                  Hold
                                </DropdownMenuItem>
                              )}
                              {held && onResume && (
                                <DropdownMenuItem onClick={() => onResume(ticket)}>
                                  <Play className="mr-2 h-4 w-4" />
                                  Resume
                                </DropdownMenuItem>
                              )}

                              <DropdownMenuSeparator />

                              {permissions.canCancel && (
                                <DropdownMenuItem onClick={() => onCancel(ticket)} className="text-destructive">
                                  <XCircle className="mr-2 h-4 w-4" />
                                  Cancel
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </Card>
          </div>
        );
      })}
    </div>
  );
}
