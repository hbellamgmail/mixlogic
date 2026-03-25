import type { FleetSidebarSummaryViewModel, FleetSidebarTruckViewModel } from "@dcop/types";

import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

import type { DriverOption } from "./driver-picker-popover";
import { FleetSidebar } from "./fleet-sidebar";

interface FleetSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trucks: FleetSidebarTruckViewModel[];
  summary?: FleetSidebarSummaryViewModel;
  availableDrivers: DriverOption[];
  onAssignDriver: (truckId: string, driverId: string | null) => void;
}

export function FleetSheet({
  open,
  onOpenChange,
  trucks,
  summary,
  availableDrivers,
  onAssignDriver,
}: FleetSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full p-0 sm:max-w-md">
        <SheetHeader className="sr-only">
          <SheetTitle>Fleet</SheetTitle>
        </SheetHeader>
        <FleetSidebar
          trucks={trucks}
          summary={summary}
          availableDrivers={availableDrivers}
          onAssignDriver={onAssignDriver}
          className="border-l-0"
        />
      </SheetContent>
    </Sheet>
  );
}
