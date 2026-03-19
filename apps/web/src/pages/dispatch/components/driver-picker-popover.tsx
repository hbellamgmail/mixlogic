import { useState } from "react";
import { Search, UserMinus } from "lucide-react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export interface DriverOption {
  id: string;
  name: string;
  initials: string;
  assigned: boolean;
  assignedTruckName: string | null;
  /** True when driver is on an active truck (loading, en_route, etc.) — cannot reassign */
  locked: boolean;
}

interface DriverPickerPopoverProps {
  truckId: string;
  currentDriverId: string | null;
  drivers: DriverOption[];
  onSelect: (truckId: string, driverId: string | null) => void;
  children: React.ReactNode;
}

export function DriverPickerPopover({
  truckId,
  currentDriverId,
  drivers,
  onSelect,
  children,
}: DriverPickerPopoverProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const filtered = drivers.filter((d) =>
    d.name.toLowerCase().includes(search.toLowerCase()),
  );

  function handleSelect(driverId: string | null) {
    onSelect(truckId, driverId);
    setOpen(false);
    setSearch("");
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent
        side="left"
        align="start"
        className="w-56 p-0"
        // Stop pointer events from leaking to the DndContext drag listeners
        onPointerDown={(e) => e.stopPropagation()}
        onPointerDownOutside={() => setOpen(false)}
      >
        {/* Search input */}
        <div className="flex items-center gap-2 border-b px-3 py-2">
          <Search className="h-3 w-3 shrink-0 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search drivers…"
            className="w-full bg-transparent text-xs outline-none placeholder:text-muted-foreground"
            autoFocus
          />
        </div>

        {/* Driver list */}
        <div className="max-h-48 overflow-y-auto py-1">
          {filtered.length === 0 ? (
            <p className="px-3 py-2 text-xs text-muted-foreground">No drivers found.</p>
          ) : (
            filtered.map((driver) => {
              const isCurrent = driver.id === currentDriverId;
              return (
                <button
                  key={driver.id}
                  type="button"
                  disabled={driver.locked && !isCurrent}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    if (driver.locked && !isCurrent) return;
                    handleSelect(driver.id);
                  }}
                  className={cn(
                    "flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs transition-colors",
                    driver.locked && !isCurrent
                      ? "cursor-not-allowed opacity-40"
                      : "hover:bg-muted/60",
                    isCurrent && "bg-muted/40",
                  )}
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-medium text-muted-foreground">
                    {driver.initials}
                  </span>
                  <span className={cn("truncate", driver.assigned && !isCurrent && "text-muted-foreground")}>
                    {driver.name}
                  </span>
                  {driver.locked && !isCurrent && driver.assignedTruckName && (
                    <span className="ml-auto shrink-0 text-[10px] text-danger">
                      {driver.assignedTruckName} active
                    </span>
                  )}
                  {!driver.locked && driver.assigned && driver.assignedTruckName && !isCurrent && (
                    <span className="ml-auto shrink-0 text-[10px] text-muted-foreground">
                      on {driver.assignedTruckName}
                    </span>
                  )}
                  {isCurrent && (
                    <span className="ml-auto shrink-0 text-[10px] text-primary">current</span>
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Remove driver option */}
        {currentDriverId && (
          <div className="border-t py-1">
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                handleSelect(null);
              }}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-danger transition-colors hover:bg-muted/60"
            >
              <UserMinus className="h-3 w-3" />
              Remove driver
            </button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
