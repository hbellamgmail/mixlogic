import type { FleetSidebarSummaryViewModel, FleetSidebarTruckViewModel } from "@dcop/types";
import { useDraggable } from "@dnd-kit/core";
import { Truck, UserPlus } from "lucide-react";
import { memo } from "react";

import { cn } from "@/lib/utils";

import type { DriverOption } from "./driver-picker-popover";
import { DriverPickerPopover } from "./driver-picker-popover";
import { FleetSummaryBar } from "./fleet-summary-bar";

const toneDot: Record<string, string> = {
  danger: "bg-danger",
  warning: "bg-warning",
  info: "bg-info",
  success: "bg-success",
  neutral: "bg-muted-foreground",
};

interface FleetGroup {
  label: string;
  trucks: FleetSidebarTruckViewModel[];
}

function groupTrucks(trucks: FleetSidebarTruckViewModel[]): FleetGroup[] {
  const order: { key: string; label: string }[] = [
    { key: "idle", label: "Available" },
    { key: "in_transit", label: "En route" },
    { key: "loading", label: "Loading" },
    { key: "at_plant", label: "At plant" },
    { key: "at_site", label: "At site" },
    { key: "pouring", label: "Pouring" },
    { key: "returning", label: "Returning" },
    { key: "down", label: "Down" },
  ];

  return order
    .map(({ key, label }) => ({
      label,
      trucks: trucks.filter((t) => t.stage === key),
    }))
    .filter((g) => g.trucks.length > 0);
}

const DRAGGABLE_STAGES = new Set(["idle", "at_plant"]);

function TruckRow({
  truck,
  availableDrivers,
  onAssignDriver,
}: {
  truck: FleetSidebarTruckViewModel;
  availableDrivers: DriverOption[];
  onAssignDriver: (truckId: string, driverId: string | null) => void;
}) {
  const isDraggable = DRAGGABLE_STAGES.has(truck.stage);
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: truck.id,
    data: truck,
    disabled: !isDraggable,
  });

  return (
    <div
      ref={setNodeRef}
      {...(isDraggable ? { ...attributes, ...listeners } : {})}
      className={cn(
        "flex items-center gap-1.5 rounded px-2 py-1 transition-colors hover:bg-muted/50",
        isDraggable && "cursor-grab active:cursor-grabbing",
        isDragging && "opacity-40",
      )}
    >
      {/* Status dot */}
      <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", toneDot[truck.tone])} />

      <span className="shrink-0 text-xs font-medium text-foreground" title={`${truck.statusLabel} · ${truck.locationLabel}`}>
        {truck.name}
      </span>

      {/* Driver name or "No driver" picker */}
      {truck.driverName ? (
        <DriverPickerPopover
          truckId={truck.id}
          currentDriverId={truck.driverId}
          drivers={availableDrivers}
          onSelect={onAssignDriver}
        >
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            className="min-w-0 truncate text-xs text-muted-foreground transition-colors hover:text-foreground"
            title={truck.driverName}
          >
            {truck.driverName}
          </button>
        </DriverPickerPopover>
      ) : (
        <DriverPickerPopover
          truckId={truck.id}
          currentDriverId={null}
          drivers={availableDrivers}
          onSelect={onAssignDriver}
        >
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            className="inline-flex shrink-0 items-center gap-1 rounded border border-dashed border-warning px-1 py-0.5 text-xs text-warning transition-colors hover:text-warning"
          >
            <UserPlus className="h-2.5 w-2.5" />
            No driver
          </button>
        </DriverPickerPopover>
      )}

      {/* DOT warning */}
      {truck.dotWarning && (
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-warning" title="Approaching DOT hours limit" />
      )}

      {truck.assignedProjectCode && (
        <span className="text-xs text-muted-foreground">{truck.assignedProjectCode}</span>
      )}

      <span className="ml-auto shrink-0 text-xs text-muted-foreground">{truck.metricLabel}</span>
    </div>
  );
}

/** Floating overlay shown while dragging a truck. */
export function TruckDragOverlay({ truck }: { truck: FleetSidebarTruckViewModel }) {
  return (
    <div className="flex items-center gap-2 rounded border bg-card px-3 py-1.5 shadow-lg">
      <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", toneDot[truck.tone])} />
      <span className="text-xs font-medium text-foreground">{truck.name}</span>
      <span className="text-xs text-muted-foreground">{truck.driverName ?? truck.driverInitial}</span>
    </div>
  );
}

interface FleetSidebarProps {
  trucks: FleetSidebarTruckViewModel[];
  summary?: FleetSidebarSummaryViewModel;
  availableDrivers: DriverOption[];
  onAssignDriver: (truckId: string, driverId: string | null) => void;
  className?: string;
}

export const FleetSidebar = memo(function FleetSidebar({
  trucks,
  summary,
  availableDrivers,
  onAssignDriver,
  className,
}: FleetSidebarProps) {
  const groups = groupTrucks(trucks);

  return (
    <div className={cn("flex h-full flex-col border-l bg-card", className)}>
      {/* Header */}
      <div className="flex items-center gap-2 border-b px-3 py-2.5">
        <Truck className="h-3.5 w-3.5 text-muted-foreground" />
        <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Fleet
        </span>
        <span className="text-xs text-muted-foreground">({trucks.length})</span>
      </div>

      {/* Summary bar */}
      {summary && <FleetSummaryBar summary={summary} />}

      {/* Truck groups */}
      <div className="flex-1 space-y-3 overflow-y-auto px-2 py-3">
        {groups.map((group) => (
          <div key={group.label}>
            <p className="mb-1 px-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              {group.label} ({group.trucks.length})
            </p>
            {group.trucks.map((truck) => (
              <TruckRow
                key={truck.id}
                truck={truck}
                availableDrivers={availableDrivers}
                onAssignDriver={onAssignDriver}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
});
