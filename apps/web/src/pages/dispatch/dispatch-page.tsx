import type { DispatchJobViewModel, DispatchTimeGroup, FleetSidebarTruckViewModel } from "@dcop/types";
import { DndContext, DragOverlay, type DragEndEvent, type DragStartEvent } from "@dnd-kit/core";
import { CheckCircle2, ChevronRight, ChevronsDownUp, ChevronsUpDown, Loader2 } from "lucide-react";
import { useCallback, useMemo, useState } from "react";

import { AppShell } from "@/components/app-shell";
import { useDispatchJobs } from "@/hooks/use-dispatch-jobs";

import { DispatchMetrics } from "./components/dispatch-metrics";
import { FleetSidebar, TruckDragOverlay } from "./components/fleet-sidebar";
import { JobCard } from "./components/job-card";
import { OrderSidebar } from "./components/order-sidebar";
import { PlantCapacityStrip } from "./components/plant-capacity-strip";
import { TicketSidebar } from "./components/ticket-sidebar";

const timeGroupLabel: Record<DispatchTimeGroup, string> = {
  now: "Now",
  next_hour: "Next hour",
  later: "Later today",
  completed: "Completed",
};

/** Active (non-completed) time groups in display order */
const activeTimeGroupOrder: DispatchTimeGroup[] = ["now", "next_hour", "later"];

function groupByTime(jobs: DispatchJobViewModel[]) {
  return activeTimeGroupOrder
    .map((key) => ({
      key,
      label: timeGroupLabel[key],
      jobs: jobs.filter((j) => j.timeGroup === key),
    }))
    .filter((g) => g.jobs.length > 0);
}

export function DispatchPage() {
  const {
    dispatchJobs,
    fleetSidebar,
    fleetSidebarSummary,
    plantCapacity,
    plants,
    isLoading,
    dispatchLoad,
    availableDrivers,
    assignDriver,
    releaseOrder,
  } = useDispatchJobs();

  // Plant filter
  const [selectedPlantId, setSelectedPlantId] = useState<string | null>(null);

  // Drag state
  const [activeTruck, setActiveTruck] = useState<FleetSidebarTruckViewModel | null>(null);

  // Completed section toggle — collapsed by default
  const [completedExpanded, setCompletedExpanded] = useState(false);

  // Sidebars — mutual exclusion: only one open at a time
  const [sidebarOrderId, setSidebarOrderId] = useState<string | null>(null);
  const [sidebarTicketId, setSidebarTicketId] = useState<string | null>(null);

  const handleOrderClick = useCallback((id: string) => {
    setSidebarTicketId(null);
    setSidebarOrderId(id);
  }, []);

  const handleTicketClick = useCallback((id: string) => {
    setSidebarOrderId(null);
    setSidebarTicketId(id);
  }, []);

  const filteredJobs = useMemo(() => {
    if (!selectedPlantId) return dispatchJobs;
    return dispatchJobs.filter((j) => j.orders.some((o) => o.plantId === selectedPlantId));
  }, [dispatchJobs, selectedPlantId]);

  const filteredPlantCapacity = useMemo(() => {
    if (!selectedPlantId) return plantCapacity;
    return plantCapacity.filter((p) => p.plantId === selectedPlantId);
  }, [plantCapacity, selectedPlantId]);

  const filteredFleet = useMemo(() => {
    // No plant filter for fleet — show all trucks
    return fleetSidebar;
  }, [fleetSidebar]);

  // Separate active jobs from completed
  const activeJobs = useMemo(
    () => filteredJobs.filter((j) => j.timeGroup !== "completed"),
    [filteredJobs],
  );
  const completedJobs = useMemo(
    () => filteredJobs.filter((j) => j.timeGroup === "completed"),
    [filteredJobs],
  );

  const groups = groupByTime(activeJobs);

  // Track which jobs are expanded — urgent jobs start expanded
  const defaultExpanded = useMemo(() => {
    const map: Record<string, boolean> = {};
    for (const job of activeJobs) {
      map[job.id] = job.priority === "danger" || job.priority === "warning";
    }
    return map;
  }, [activeJobs]);

  const [expandedMap, setExpandedMap] = useState<Record<string, boolean>>(defaultExpanded);

  const allExpanded = activeJobs.length > 0 && activeJobs.every((j) => expandedMap[j.id]);

  const expandAll = useCallback(() => {
    const map: Record<string, boolean> = {};
    for (const job of activeJobs) map[job.id] = true;
    setExpandedMap(map);
  }, [activeJobs]);

  const collapseAll = useCallback(() => {
    setExpandedMap({});
  }, []);

  const toggleJob = useCallback((id: string) => {
    setExpandedMap((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  // ── Drag-and-drop handlers ──────────────────────────────────────────

  const handleDragStart = useCallback((event: DragStartEvent) => {
    const truck = event.active.data.current as FleetSidebarTruckViewModel;
    setActiveTruck(truck);
  }, []);

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      setActiveTruck(null);

      const { over } = event;
      if (!over) return;

      // Droppable IDs are prefixed with "order-"
      const droppableId = String(over.id);
      if (!droppableId.startsWith("order-")) return;

      const orderId = droppableId.slice("order-".length);
      const truckId = String(event.active.id);

      dispatchLoad(orderId, truckId);
    },
    [dispatchLoad],
  );

  const handleDragCancel = useCallback(() => {
    setActiveTruck(null);
  }, []);

  // Total delivered yards across completed jobs
  const completedYards = useMemo(
    () => completedJobs.reduce((sum, j) => sum + j.orders.reduce((s, o) => s + o.deliveredYd, 0), 0),
    [completedJobs],
  );

  return (
    <AppShell flush>
      <DndContext onDragStart={handleDragStart} onDragEnd={handleDragEnd} onDragCancel={handleDragCancel}>
        {isLoading ? (
          <div className="flex h-[calc(100vh-var(--app-topbar-height))] items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : (
        <div className="flex h-[calc(100vh-var(--app-topbar-height))]">
          {/* Main dispatch column */}
          <div className="flex min-w-0 flex-1 flex-col">
            {/* Fixed header: title + metrics + plant capacity */}
            <div className="shrink-0 space-y-2 border-b px-4 py-3 md:px-6 lg:px-8">
              <div className="flex items-center justify-between">
                <h1 className="text-lg font-semibold text-foreground">Dispatch</h1>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={allExpanded ? collapseAll : expandAll}
                    className="inline-flex items-center gap-1 rounded border bg-background px-2 py-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {allExpanded ? (
                      <>
                        <ChevronsDownUp className="h-3 w-3" />
                        Collapse all
                      </>
                    ) : (
                      <>
                        <ChevronsUpDown className="h-3 w-3" />
                        Expand all
                      </>
                    )}
                  </button>
                  <select
                    className="rounded border bg-background px-2 py-1 text-xs text-muted-foreground"
                    value={selectedPlantId ?? ""}
                    onChange={(e) => setSelectedPlantId(e.target.value || null)}
                  >
                    <option value="">All plants</option>
                    {plants.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <DispatchMetrics jobs={activeJobs} />
              <PlantCapacityStrip plants={filteredPlantCapacity} />
            </div>

            {/* Scrollable job list */}
            <div className="flex-1 overflow-y-auto px-4 py-4 md:px-6 lg:px-8">
              {groups.length === 0 && completedJobs.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <p className="text-sm text-muted-foreground">No jobs scheduled for today.</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Orders with today's delivery date will appear here.
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Active time groups */}
                  {groups.map((group) => (
                    <div key={group.key}>
                      <div className="mb-2 flex items-center gap-2">
                        <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                          {group.label}
                        </h2>
                        <span className="text-xs text-muted-foreground">
                          ({group.jobs.length} {group.jobs.length === 1 ? "job" : "jobs"})
                        </span>
                      </div>
                      <div className="space-y-2">
                        {group.jobs.map((job) => (
                          <JobCard
                            key={job.id}
                            job={job}
                            expanded={!!expandedMap[job.id]}
                            onToggle={() => toggleJob(job.id)}
                            onReleaseOrder={releaseOrder}
                            onOrderClick={handleOrderClick}
                            onTicketClick={handleTicketClick}
                          />
                        ))}
                      </div>
                    </div>
                  ))}

                  {/* Completed section — collapsed by default */}
                  {completedJobs.length > 0 && (
                    <div>
                      <button
                        type="button"
                        onClick={() => setCompletedExpanded((prev) => !prev)}
                        className="mb-2 flex w-full items-center gap-2 text-left"
                      >
                        <ChevronRight
                          className={`h-3.5 w-3.5 text-muted-foreground transition-transform ${
                            completedExpanded ? "rotate-90" : ""
                          }`}
                        />
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                        <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                          Completed
                        </h2>
                        <span className="text-xs text-muted-foreground">
                          ({completedJobs.length} {completedJobs.length === 1 ? "job" : "jobs"}
                          {completedYards > 0 && ` \u00B7 ${completedYards} yd`})
                        </span>
                      </button>
                      {completedExpanded && (
                        <div className="space-y-2 opacity-75">
                          {completedJobs.map((job) => (
                            <JobCard
                              key={job.id}
                              job={job}
                              expanded={!!expandedMap[job.id]}
                              onToggle={() => toggleJob(job.id)}
                              onReleaseOrder={releaseOrder}
                              onOrderClick={handleOrderClick}
                              onTicketClick={handleTicketClick}
                              compact
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

          </div>

          {/* Fleet sidebar */}
          <div className="hidden w-56 shrink-0 lg:block xl:w-64">
            <FleetSidebar
              trucks={filteredFleet}
              summary={fleetSidebarSummary}
              availableDrivers={availableDrivers}
              onAssignDriver={assignDriver}
            />
          </div>
        </div>
        )}

        {/* Drag overlay — floating truck chip that follows the cursor */}
        <DragOverlay dropAnimation={null}>
          {activeTruck ? <TruckDragOverlay truck={activeTruck} /> : null}
        </DragOverlay>
      </DndContext>

      {/* Order detail sidebar */}
      <OrderSidebar orderId={sidebarOrderId} onClose={() => setSidebarOrderId(null)} />
      <TicketSidebar ticketId={sidebarTicketId} onClose={() => setSidebarTicketId(null)} />
    </AppShell>
  );
}
