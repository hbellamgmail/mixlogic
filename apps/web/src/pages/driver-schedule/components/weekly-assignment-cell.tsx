import type { DriverAssignmentViewModel } from "@dcop/types";

import { cn } from "@/lib/utils";

const PLANT_ABBR: Record<string, string> = {
  "North Yard": "North",
  "River Batch": "River",
  "South Gate": "South",
};

interface WeeklyAssignmentCellProps {
  assignment: DriverAssignmentViewModel | undefined;
  isSelectedDate: boolean;
}

export function WeeklyAssignmentCell({ assignment, isSelectedDate }: WeeklyAssignmentCellProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded px-1 py-1 text-center",
        isSelectedDate && "bg-secondary",
      )}
    >
      {!assignment ? (
        <span className="text-[11px] text-muted-foreground">&mdash;</span>
      ) : assignment.isOff ? (
        <span className="text-[11px] text-muted-foreground">OFF</span>
      ) : (
        <>
          <span className="text-xs font-medium text-foreground">
            {assignment.startTime.replace(":00 ", "")}
          </span>
          <span
            className={cn(
              "text-[10px]",
              assignment.isModified ? "text-info" : "text-muted-foreground",
            )}
          >
            {PLANT_ABBR[assignment.assignedPlant] ?? assignment.assignedPlant}
          </span>
        </>
      )}
    </div>
  );
}
