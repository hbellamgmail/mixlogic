import type { OrderListViewModel } from "@dcop/types";
import { Link } from "react-router-dom";
import { MoreHorizontal, Pencil, Pause, Play, XCircle, PhoneForwarded } from "lucide-react";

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
import { capitalize, localDateStr, offsetDateStr } from "@/lib/format";
import {
  orderStatusBadgeVariant as statusBadgeVariant,
  orderPriorityBadgeVariant as priorityBadgeVariant,
  priorityLabels,
  fillPctColorClass,
} from "@/lib/status-maps";
import { useTenantSettings } from "@/hooks/use-tenant-settings";

/**
 * Format a YYYY-MM-DD delivery date as a human-friendly group header.
 * Uses tenant timezone to determine "Today" / "Tomorrow" accurately.
 */
function formatDateHeader(dateStr: string, timezone?: string | null): string {
  const todayStr = localDateStr(timezone);
  const tomorrowStr = offsetDateStr(1, timezone);

  if (dateStr === todayStr) return "Today";
  if (dateStr === tomorrowStr) return "Tomorrow";

  // Parse the YYYY-MM-DD at noon to avoid any edge-case date shift
  const d = new Date(dateStr + "T12:00:00");
  return d.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

interface OrderQueueTableProps {
  orders: OrderListViewModel[];
  canWrite?: boolean;
  onEdit: (order: OrderListViewModel) => void;
  onCancel: (order: OrderListViewModel) => void;
  onHold: (order: OrderListViewModel) => void;
  onResume: (order: OrderListViewModel) => void;
  onRelease?: (order: OrderListViewModel) => void;
}

export function OrderQueueTable({
  orders,
  canWrite = true,
  onEdit,
  onCancel,
  onHold,
  onResume,
  onRelease,
}: OrderQueueTableProps) {
  const { tenantSettings } = useTenantSettings();
  const tz = tenantSettings?.timezone ?? null;

  // Group by deliveryDate
  const grouped = new Map<string, OrderListViewModel[]>();
  for (const order of orders) {
    const key = order.deliveryDate;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key)!.push(order);
  }

  // Sort groups by date ascending
  const sortedGroups = [...grouped.entries()].sort(([a], [b]) => a.localeCompare(b));

  return (
    <div className="space-y-4">
      {sortedGroups.map(([date, dateOrders]) => (
        <div key={date}>
          <div className="mb-2 flex items-center gap-2">
            <h3 className="text-sm font-semibold">{formatDateHeader(date, tz)}</h3>
            <span className="text-xs text-muted-foreground">
              {dateOrders.length} order{dateOrders.length !== 1 ? "s" : ""}
            </span>
          </div>
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order #</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead className="hidden sm:table-cell">Project</TableHead>
                  <TableHead className="hidden md:table-cell">Mix</TableHead>
                  <TableHead className="text-right">Fulfilled</TableHead>
                  <TableHead className="hidden lg:table-cell text-right">Fulfillment %</TableHead>
                  <TableHead className="hidden sm:table-cell">Time</TableHead>
                  <TableHead className="hidden md:table-cell">Priority</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-12" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {dateOrders.map((o) => (
                  <TableRow key={o.id}>
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        <Link to={`/orders/${o.id}`} className="font-medium hover:underline">
                          {o.orderNumber}
                        </Link>
                        {o.orderType === "will_call" && (
                          <Badge variant="warning" className="text-[10px] px-1 py-0">Will Call</Badge>
                        )}
                        {o.heldAt && (
                          <Badge variant="warning" className="text-[10px] px-1 py-0">Held</Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>{o.customerName}</TableCell>
                    <TableCell className="hidden sm:table-cell text-muted-foreground">
                      {o.projectCode ?? "\u2014"}
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-muted-foreground text-xs">
                      {o.primaryMixName ?? "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      <span className="font-medium">{o.quantityDelivered}</span>
                      <span className="text-muted-foreground">/{o.quantityOrdered}</span>
                      <span className="ml-1 text-xs text-muted-foreground">{o.quantityUnit}</span>
                    </TableCell>
                    <TableCell className="hidden lg:table-cell text-right">
                      <span className={fillPctColorClass(o.fillPct)}>
                        {o.fillPctLabel}
                      </span>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell text-muted-foreground">
                      {o.requestedTimeLabel}
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      {o.priority !== "normal" && (
                        <Badge variant={priorityBadgeVariant[o.priority]}>
                          {priorityLabels[o.priority]}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={statusBadgeVariant[o.status]}>{capitalize(o.status)}</Badge>
                    </TableCell>
                    {canWrite && (
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {o.orderType === "will_call" &&
                              !o.releasedAt &&
                              o.status !== "cancelled" &&
                              o.status !== "completed" &&
                              o.status !== "invoiced" &&
                              onRelease && (
                                <DropdownMenuItem onClick={() => onRelease(o)}>
                                  <PhoneForwarded className="mr-2 h-4 w-4" />
                                  Release
                                </DropdownMenuItem>
                              )}
                            <DropdownMenuItem onClick={() => onEdit(o)}>
                              <Pencil className="mr-2 h-4 w-4" />
                              Edit
                            </DropdownMenuItem>
                            {o.heldAt ? (
                              <DropdownMenuItem onClick={() => onResume(o)}>
                                <Play className="mr-2 h-4 w-4" />
                                Resume
                              </DropdownMenuItem>
                            ) : (
                              o.status !== "cancelled" &&
                              o.status !== "completed" &&
                              o.status !== "invoiced" && (
                                <DropdownMenuItem onClick={() => onHold(o)}>
                                  <Pause className="mr-2 h-4 w-4" />
                                  Hold
                                </DropdownMenuItem>
                              )
                            )}
                            {o.status !== "cancelled" &&
                              o.status !== "completed" &&
                              o.status !== "invoiced" && (
                                <DropdownMenuItem onClick={() => onCancel(o)}>
                                  <XCircle className="mr-2 h-4 w-4" />
                                  Cancel
                                </DropdownMenuItem>
                              )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </div>
      ))}
    </div>
  );
}
