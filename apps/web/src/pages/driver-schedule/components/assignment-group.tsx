import type { DriverAssignmentViewModel } from "@dcop/types";

import { cn } from "@/lib/utils";

import { AssignmentRow } from "./assignment-row";

interface AssignmentGroupProps {
  plantId: string;
  plantName: string;
  assignments: DriverAssignmentViewModel[];
  driversNeeded: number;
  plants: { id: string; name: string }[];
  startTimeOptions: { value: string; label: string }[];
  offReasonOptions: { value: string; label: string }[];
  onUpdateAssignment: (id: string, updates: { startTime?: string; deadheadPlantId?: string; assignedPlantId?: string }) => void;
  onToggleOff: (id: string, offReason: string) => void;
}

export function AssignmentGroup({
  plantName,
  assignments,
  driversNeeded,
  plants,
  startTimeOptions,
  offReasonOptions,
  onUpdateAssignment,
  onToggleOff,
}: AssignmentGroupProps) {
  const count = assignments.length;
  const gap = count - driversNeeded;

  return (
    <div>
      {/* Group header */}
      <div className="flex items-center gap-2 py-2">
        <div className="h-px flex-1 bg-border" />
        <span className="text-xs font-medium text-muted-foreground">
          {plantName}{" "}
          <span
            className={cn(
              gap >= 0 ? "text-success" : gap >= -1 ? "text-warning" : "text-danger",
            )}
          >
            ({count} / {driversNeeded})
          </span>
        </span>
        <div className="h-px flex-1 bg-border" />
      </div>

      {/* Assignment rows */}
      <div className="divide-y">
        {assignments.map((a) => (
          <AssignmentRow
            key={a.id}
            assignment={a}
            plants={plants}
            startTimeOptions={startTimeOptions}
            offReasonOptions={offReasonOptions}
            onUpdate={onUpdateAssignment}
            onToggleOff={onToggleOff}
          />
        ))}
        {assignments.length === 0 && (
          <p className="px-2 py-2 text-xs text-muted-foreground">No drivers assigned</p>
        )}
      </div>
    </div>
  );
}
