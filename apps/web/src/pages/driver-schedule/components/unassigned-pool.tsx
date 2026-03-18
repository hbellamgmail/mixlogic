import type { DriverProfileViewModel } from "@dcop/types";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";

interface UnassignedPoolProps {
  drivers: DriverProfileViewModel[];
  onAssign: (driverId: string) => void;
  isAssigning?: boolean;
}

export function UnassignedPool({ drivers, onAssign, isAssigning }: UnassignedPoolProps) {
  return (
    <div>
      {/* Group header */}
      <div className="flex items-center gap-2 py-2">
        <div className="h-px flex-1 bg-border" />
        <span className="text-xs font-medium text-muted-foreground">
          Unassigned ({drivers.length})
        </span>
        <div className="h-px flex-1 bg-border" />
      </div>

      {drivers.length === 0 ? (
        <p className="px-2 py-2 text-xs text-muted-foreground">All drivers assigned</p>
      ) : (
        <div className="divide-y">
          {drivers.map((d) => (
            <div key={d.id} className="flex items-center gap-3 px-2 py-2 text-sm">
              <Avatar className="h-6 w-6">
                <AvatarFallback className="text-[10px]">{d.initials}</AvatarFallback>
              </Avatar>
              <span className="font-medium text-muted-foreground">{d.name}</span>
              <span className="text-xs text-muted-foreground">{d.homePlantName}</span>
              <Button
                variant="outline"
                size="sm"
                className="ml-auto h-7 text-xs"
                disabled={isAssigning}
                onClick={() => onAssign(d.id)}
              >
                Assign
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
