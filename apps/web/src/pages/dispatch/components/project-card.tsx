import type { DispatchProjectViewModel } from "@dcop/types";
import { ChevronDown, ChevronRight } from "lucide-react";
import { memo, useCallback } from "react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

import { CopilotInline } from "./copilot-inline";
import { OrderCard } from "./order-card";

const toneDot: Record<string, string> = {
  danger: "bg-danger",
  warning: "bg-warning",
  info: "bg-info",
  success: "bg-success",
  neutral: "bg-muted-foreground",
};

const toneBadge: Record<string, string> = {
  danger: "bg-danger/15 text-danger",
  warning: "bg-warning/15 text-warning",
  info: "bg-info/15 text-info",
  success: "bg-success/15 text-success",
  neutral: "bg-muted text-muted-foreground",
};

interface ProjectCardProps {
  project: DispatchProjectViewModel;
  expanded: boolean;
  onToggle: (projectId: string) => void;
  onReleaseOrder?: (orderId: string) => void;
  onAssignTruck?: (orderId: string) => void;
  onOrderClick?: (orderId: string) => void;
  onTicketClick?: (ticketId: string) => void;
  onTruckClick?: (truckId: string) => void;
  /** Compact mode hides ticket details in order cards (used for completed projects) */
  compact?: boolean;
}

export const ProjectCard = memo(function ProjectCard({
  project,
  expanded,
  onToggle,
  onReleaseOrder,
  onAssignTruck,
  onOrderClick,
  onTicketClick,
  onTruckClick,
  compact,
}: ProjectCardProps) {
  const totalOrders = project.orders.length;
  const totalTickets = project.orders.reduce((sum, o) => sum + o.tickets.length, 0);
  const handleToggle = useCallback(() => onToggle(project.id), [onToggle, project.id]);

  return (
    <div className="rounded-lg border bg-card">
      {/* Project header — always visible */}
      <button
        type="button"
        onClick={handleToggle}
        className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/30"
      >
        <span className={cn("h-2 w-2 shrink-0 rounded-full", toneDot[project.priority])} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <Link
              to={`/projects/${project.id}`}
              className="text-sm font-medium text-foreground underline-offset-2 hover:underline"
              onClick={(e) => e.stopPropagation()}
            >
              {project.code}
            </Link>
            <span className="text-sm text-muted-foreground">&middot;</span>
            <span className="truncate text-sm text-foreground">{project.customerName}</span>
            <span
              className={cn(
                "inline-flex shrink-0 rounded px-1.5 py-0.5 text-xs font-medium",
                toneBadge[project.priority],
              )}
            >
              {project.stageLabel}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {project.siteAddress} &middot; {totalOrders} {totalOrders === 1 ? "order" : "orders"} &middot; {totalTickets} tickets
          </p>
          {project.stageReason && (
            <p className={cn("mt-0.5 text-xs italic", project.priority === "danger" ? "text-danger/80" : "text-warning/80")}>
              {project.stageReason}
            </p>
          )}
        </div>
        {project.urgencyLabel && (
          <span className={cn("shrink-0 text-xs font-medium", project.priority === "danger" ? "text-danger" : "text-warning")}>
            {project.urgencyLabel}
          </span>
        )}
        {expanded ? (
          <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
        ) : (
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
        )}
      </button>

      {/* Expanded content */}
      {expanded && (
        <div className="space-y-2 border-t px-4 py-3">
          {project.orders.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              onRelease={onReleaseOrder}
              onAssignTruck={onAssignTruck}
              onOrderClick={onOrderClick}
              onTicketClick={onTicketClick}
              onTruckClick={onTruckClick}
              compact={compact}
            />
          ))}
          {project.suggestions.map((s) => (
            <CopilotInline key={s.id} suggestion={s} />
          ))}
        </div>
      )}
    </div>
  );
});
