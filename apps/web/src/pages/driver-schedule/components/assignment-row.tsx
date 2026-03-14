import type { DriverAssignmentViewModel, SchedulePlantName, ScheduleStartTime } from "@dcop/types";
import { ArrowRight } from "lucide-react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const START_TIMES: ScheduleStartTime[] = ["4:00 AM", "5:00 AM", "6:00 AM", "7:00 AM"];
const PLANTS: SchedulePlantName[] = ["North Yard", "River Batch", "South Gate"];

interface AssignmentRowProps {
  assignment: DriverAssignmentViewModel;
  onUpdate: (id: string, updates: Partial<DriverAssignmentViewModel>) => void;
}

export function AssignmentRow({ assignment, onUpdate }: AssignmentRowProps) {
  return (
    <div className="flex items-center gap-3 px-2 py-2 text-sm">
      {/* Avatar + Name */}
      <span className="flex w-32 shrink-0 items-center gap-2">
        <Avatar className="h-6 w-6">
          <AvatarFallback className="text-[10px]">{assignment.driverInitials}</AvatarFallback>
        </Avatar>
        <span className="truncate font-medium text-foreground">{assignment.driverName}</span>
      </span>

      {/* Start time dropdown */}
      <span className="w-16 shrink-0">
        <DropdownMenu>
          <DropdownMenuTrigger className="cursor-pointer text-xs text-foreground hover:text-info">
            {assignment.startTime}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            {START_TIMES.map((time) => (
              <DropdownMenuItem key={time} onClick={() => onUpdate(assignment.id, { startTime: time })}>
                {time}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </span>

      {/* Deadhead plant dropdown */}
      <span className="w-24 shrink-0">
        <DropdownMenu>
          <DropdownMenuTrigger className="cursor-pointer truncate text-xs text-muted-foreground hover:text-foreground">
            {assignment.deadheadPlant}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            {PLANTS.map((plant) => (
              <DropdownMenuItem key={plant} onClick={() => onUpdate(assignment.id, { deadheadPlant: plant })}>
                {plant}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </span>

      {/* Arrow */}
      <ArrowRight className="h-3 w-3 shrink-0 text-muted-foreground" />

      {/* Assigned plant dropdown */}
      <span className="w-24 shrink-0">
        <DropdownMenu>
          <DropdownMenuTrigger className="cursor-pointer truncate text-xs text-foreground hover:text-info">
            {assignment.assignedPlant}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            {PLANTS.map((plant) => (
              <DropdownMenuItem key={plant} onClick={() => onUpdate(assignment.id, { assignedPlant: plant })}>
                {plant}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </span>

      {/* Modified indicator */}
      <span className="w-6 shrink-0 text-center">
        {assignment.isModified && (
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-info" title="Modified from default" />
        )}
      </span>
    </div>
  );
}
