import type { DriverAssignmentViewModel } from "@dcop/types";
import { ArrowRight, MoreHorizontal } from "lucide-react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface AssignmentRowProps {
  assignment: DriverAssignmentViewModel;
  plants: { id: string; name: string }[];
  startTimeOptions: { value: string; label: string }[];
  offReasonOptions: { value: string; label: string }[];
  onUpdate: (id: string, updates: { startTime?: string; deadheadPlantId?: string; assignedPlantId?: string }) => void;
  onToggleOff: (id: string, offReason: string) => void;
}

export function AssignmentRow({ assignment, plants, startTimeOptions, offReasonOptions, onUpdate, onToggleOff }: AssignmentRowProps) {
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
            {assignment.startTimeLabel}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            {startTimeOptions.map((opt) => (
              <DropdownMenuItem key={opt.value} onClick={() => onUpdate(assignment.id, { startTime: opt.value })}>
                {opt.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </span>

      {/* Deadhead plant dropdown */}
      <span className="w-24 shrink-0">
        <DropdownMenu>
          <DropdownMenuTrigger className="cursor-pointer truncate text-xs text-muted-foreground hover:text-foreground">
            {assignment.deadheadPlantName}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            {plants.map((plant) => (
              <DropdownMenuItem key={plant.id} onClick={() => onUpdate(assignment.id, { deadheadPlantId: plant.id })}>
                {plant.name}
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
            {assignment.assignedPlantName}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            {plants.map((plant) => (
              <DropdownMenuItem key={plant.id} onClick={() => onUpdate(assignment.id, { assignedPlantId: plant.id })}>
                {plant.name}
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

      {/* Actions menu */}
      <span className="w-6 shrink-0">
        <DropdownMenu>
          <DropdownMenuTrigger className="cursor-pointer text-muted-foreground hover:text-foreground">
            <MoreHorizontal className="h-4 w-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>Mark Off</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {offReasonOptions.map((opt) => (
              <DropdownMenuItem key={opt.value} onClick={() => onToggleOff(assignment.id, opt.value)}>
                {opt.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </span>
    </div>
  );
}
