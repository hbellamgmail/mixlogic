import type { DriverAssignmentViewModel } from "@dcop/types";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";

interface OffGroupProps {
  assignments: DriverAssignmentViewModel[];
  onToggleOff: (id: string) => void;
}

export function OffGroup({ assignments, onToggleOff }: OffGroupProps) {
  if (assignments.length === 0) return null;

  return (
    <div>
      {/* Group header */}
      <div className="flex items-center gap-2 py-2">
        <div className="h-px flex-1 bg-border" />
        <span className="text-xs font-medium text-muted-foreground">
          Off ({assignments.length})
        </span>
        <div className="h-px flex-1 bg-border" />
      </div>

      {/* Off driver rows */}
      <div className="divide-y">
        {assignments.map((a) => (
          <div key={a.id} className="flex items-center gap-3 px-2 py-2 text-sm">
            <Avatar className="h-6 w-6">
              <AvatarFallback className="text-[10px]">{a.driverInitials}</AvatarFallback>
            </Avatar>
            <span className="font-medium text-muted-foreground">{a.driverName}</span>
            <Badge variant="secondary">OFF</Badge>
            <button
              className="ml-auto text-xs text-info hover:underline"
              onClick={() => onToggleOff(a.id)}
            >
              Assign
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
