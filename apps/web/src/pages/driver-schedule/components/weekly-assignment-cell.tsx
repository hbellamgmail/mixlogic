import type { DriverAssignmentViewModel } from "@dcop/types";

import { cn } from "@/lib/utils";

interface WeeklyAssignmentCellProps {
  assignment: DriverAssignmentViewModel | undefined;
  isSelectedDate: boolean;
  onClick: () => void;
}

export function WeeklyAssignmentCell({ assignment, isSelectedDate, onClick }: WeeklyAssignmentCellProps) {
  // Abbreviate plant name: first word (e.g. "North Yard" → "North")
  const plantAbbr = assignment?.assignedPlantName.split(" ")[0] ?? "";

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex min-h-14 w-full flex-col items-center justify-center rounded border border-transparent px-1 py-1 text-center transition-colors hover:border-stroke-subtle hover:bg-muted/40",
        isSelectedDate && "bg-secondary",
      )}
    >
      {!assignment ? (
        <span className="text-xs text-muted-foreground">&mdash;</span>
      ) : assignment.isOff ? (
        <span className="text-xs text-muted-foreground">OFF</span>
      ) : (
        <>
          <span className="text-xs font-medium text-foreground">
            {assignment.startTimeLabel.replace(":00 ", " ")}
          </span>
          <span
            className={cn(
              "text-xs",
              assignment.isModified ? "text-info" : "text-muted-foreground",
            )}
          >
            {plantAbbr}
          </span>
        </>
      )}
    </button>
  );
}
