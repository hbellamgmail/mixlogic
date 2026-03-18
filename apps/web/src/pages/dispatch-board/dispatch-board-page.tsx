import { Clock, Loader2, Truck as TruckIcon, AlertCircle } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { useDispatchBoard, type TruckGroup } from "@/hooks/use-dispatch-board";

import { TruckGroupSection } from "./components/truck-group-section";
import { UpcomingQueuePanel } from "./components/upcoming-queue-panel";
import { DispatchSummaryBar } from "./components/dispatch-summary-bar";

export function DispatchBoardPage() {
  const board = useDispatchBoard();

  if (board.isLoading) {
    return (
      <AppShell>
        <div className="flex h-96 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      </AppShell>
    );
  }

  if (board.error) {
    return (
      <AppShell>
        <div className="flex h-96 items-center justify-center gap-2 text-danger">
          <AlertCircle className="h-5 w-5" />
          <span>Failed to load dispatch board.</span>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell flush>
      <div className="flex h-[calc(100vh-var(--app-topbar-height))]">
        {/* Main column — truck groups */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Header */}
          <div className="shrink-0 space-y-3 border-b px-4 py-3 md:px-6 lg:px-8">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TruckIcon className="h-5 w-5 text-muted-foreground" />
                <h1 className="text-lg font-semibold text-foreground">Dispatch Board</h1>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Clock className="h-3.5 w-3.5" />
                <span>Auto-refreshes every 30s</span>
              </div>
            </div>
            <DispatchSummaryBar summary={board.summary} />
          </div>

          {/* Truck groups */}
          <div className="flex-1 overflow-y-auto px-4 py-4 md:px-6 lg:px-8">
            <div className="space-y-6">
              {board.truckGroups.map((group: TruckGroup) => (
                <TruckGroupSection
                  key={group.key}
                  group={group}
                  onTransition={board.transitionTicket}
                  isTransitioning={board.isTransitioning}
                />
              ))}
              {board.truckGroups.length === 0 && (
                <div className="py-12 text-center text-sm text-muted-foreground">
                  No trucks found.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Sidebar — upcoming queue + needs loads */}
        <div className="hidden w-80 shrink-0 lg:block xl:w-96">
          <UpcomingQueuePanel
            upcomingQueue={board.upcomingQueue}
            needsLoadsOrders={board.needsLoadsOrders}
          />
        </div>
      </div>
    </AppShell>
  );
}
