import type { DriverAssignmentViewModel, SchedulePlantName } from "@dcop/types";

import { cn } from "@/lib/utils";

import { AssignmentRow } from "./assignment-row";

interface AssignmentGroupProps {
  plantName: SchedulePlantName;
  assignments: DriverAssignmentViewModel[];
  driversNeeded: number;
  onUpdateAssignment: (id: string, updates: Partial<DriverAssignmentViewModel>) => void;
}

export function AssignmentGroup({
  plantName,
  assignments,
  driversNeeded,
  onUpdateAssignment,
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
          <AssignmentRow key={a.id} assignment={a} onUpdate={onUpdateAssignment} />
        ))}
        {assignments.length === 0 && (
          <p className="px-2 py-2 text-xs text-muted-foreground">No drivers assigned</p>
        )}
      </div>
    </div>
  );
}
