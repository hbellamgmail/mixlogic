import type {
  DispatchProjectViewModel,
  DispatchTimeGroup,
  FleetSidebarSummaryViewModel,
  FleetSidebarTruckViewModel,
} from "@dcop/types";
import { DndContext, DragOverlay, type DragEndEvent, type DragStartEvent } from "@dnd-kit/core";
import { CheckCircle2, ChevronRight, ChevronsDownUp, ChevronsUpDown, Loader2, Truck } from "lucide-react";
import { useCallback, useMemo, useState } from "react";

import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { shouldIncludeFleetTruck } from "@/lib/dispatch/dispatch-selectors";
import { cn } from "@/lib/utils";
import { useDispatchProjects } from "@/hooks/use-dispatch-projects";

import { DispatchConfirmDialog, type DispatchDraftViewModel } from "./components/dispatch-confirm-dialog";
import { DispatchMetrics } from "./components/dispatch-metrics";
import { FleetSheet } from "./components/fleet-sheet";
import { FleetSidebar, TruckDragOverlay } from "./components/fleet-sidebar";
import { ProjectCard } from "./components/project-card";
import { OrderSidebar } from "./components/order-sidebar";
import { PlantCapacityStrip } from "./components/plant-capacity-strip";
import { TicketSidebar } from "./components/ticket-sidebar";
import { TruckSidebar } from "./components/truck-sidebar";

const timeGroupLabel: Record<DispatchTimeGroup, string> = {
  now: "Now",
  next_hour: "Next hour",
  later: "Later today",
  completed: "Completed",
};

const activeTimeGroupOrder: DispatchTimeGroup[] = ["now", "next_hour", "later"];

function groupByTime(projects: DispatchProjectViewModel[]) {
  return activeTimeGroupOrder
    .map((key) => ({
      key,
      label: timeGroupLabel[key],
      projects: projects.filter((project) => project.timeGroup === key),
    }))
    .filter((group) => group.projects.length > 0);
}

function summarizeFleet(trucks: FleetSidebarTruckViewModel[]): FleetSidebarSummaryViewModel {
  return {
    total: trucks.length,
    active: trucks.filter((truck) => truck.stage !== "idle" && truck.stage !== "down" && truck.stage !== "at_plant").length,
    idle: trucks.filter((truck) => truck.stage === "idle" || truck.stage === "at_plant").length,
    down: trucks.filter((truck) => truck.stage === "down").length,
    dotWarningCount: trucks.filter((truck) => truck.dotWarning).length,
  };
}

export function DispatchPage() {
  const {
    dispatchProjects,
    fleetSidebar,
    plantCapacity,
    plants,
    timezone,
    isLoading,
    dispatchLoad,
    isDispatching,
    availableDrivers,
    assignDriver,
    releaseOrder,
  } = useDispatchProjects();

  const [selectedPlantId, setSelectedPlantId] = useState<string | null>(null);
  const [activeTruck, setActiveTruck] = useState<FleetSidebarTruckViewModel | null>(null);
  const [completedExpanded, setCompletedExpanded] = useState(false);
  const [fleetSheetOpen, setFleetSheetOpen] = useState(false);
  const [sidebarOrderId, setSidebarOrderId] = useState<string | null>(null);
  const [sidebarTicketId, setSidebarTicketId] = useState<string | null>(null);
  const [sidebarTruckId, setSidebarTruckId] = useState<string | null>(null);
  const [dispatchDraft, setDispatchDraft] = useState<DispatchDraftViewModel | null>(null);
  const [expandOverrides, setExpandOverrides] = useState<Record<string, boolean>>({});

  const handleOrderClick = useCallback((id: string) => {
    setSidebarTruckId(null);
    setSidebarTicketId(null);
    setSidebarOrderId(id);
  }, []);

  const handleTicketClick = useCallback((id: string) => {
    setSidebarTruckId(null);
    setSidebarOrderId(null);
    setSidebarTicketId(id);
  }, []);

  const handleTruckClick = useCallback((id: string) => {
    setSidebarOrderId(null);
    setSidebarTicketId(null);
    setSidebarTruckId(id);
    setFleetSheetOpen(false);
  }, []);

  const filteredProjects = useMemo(() => {
    if (!selectedPlantId) return dispatchProjects;
    return dispatchProjects.filter((project) => project.orders.some((order) => order.plantId === selectedPlantId));
  }, [dispatchProjects, selectedPlantId]);

  const filteredPlantCapacity = useMemo(() => {
    if (!selectedPlantId) return plantCapacity;
    return plantCapacity.filter((plant) => plant.plantId === selectedPlantId);
  }, [plantCapacity, selectedPlantId]);

  const filteredFleet = useMemo(() => {
    if (!selectedPlantId) return fleetSidebar;
    return fleetSidebar.filter((truck) => shouldIncludeFleetTruck(truck, selectedPlantId));
  }, [fleetSidebar, selectedPlantId]);

  const filteredFleetSummary = useMemo(
    () => summarizeFleet(filteredFleet),
    [filteredFleet],
  );

  const selectedTruck = useMemo(
    () => fleetSidebar.find((truck) => truck.id === sidebarTruckId) ?? null,
    [fleetSidebar, sidebarTruckId],
  );

  const activeProjects = useMemo(
    () => filteredProjects.filter((project) => project.timeGroup !== "completed"),
    [filteredProjects],
  );
  const completedProjects = useMemo(
    () => filteredProjects.filter((project) => project.timeGroup === "completed"),
    [filteredProjects],
  );
  const groups = useMemo(() => groupByTime(activeProjects), [activeProjects]);
  const visibleActiveOrders = useMemo(() => {
    const orders = activeProjects.flatMap((project) => project.orders);
    if (!selectedPlantId) return orders;
    return orders.filter((order) => order.plantId === selectedPlantId);
  }, [activeProjects, selectedPlantId]);
  const visibleActiveTickets = useMemo(
    () => visibleActiveOrders.flatMap((order) => order.tickets),
    [visibleActiveOrders],
  );

  // Auto-expand danger/warning projects; user overrides persist across data refreshes
  const expandedMap = useMemo(() => {
    const map: Record<string, boolean> = {};
    for (const project of activeProjects) {
      const autoExpand = project.priority === "danger" || project.priority === "warning";
      map[project.id] = expandOverrides[project.id] ?? autoExpand;
    }
    return map;
  }, [activeProjects, expandOverrides]);

  const allExpanded = activeProjects.length > 0 && activeProjects.every((project) => expandedMap[project.id]);

  const expandAll = useCallback(() => {
    const next: Record<string, boolean> = {};
    for (const project of activeProjects) next[project.id] = true;
    setExpandOverrides(next);
  }, [activeProjects]);

  const collapseAll = useCallback(() => {
    const next: Record<string, boolean> = {};
    for (const project of activeProjects) next[project.id] = false;
    setExpandOverrides(next);
  }, [activeProjects]);

  const toggleProject = useCallback((id: string) => {
    setExpandOverrides((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  const draftByOrderId = useMemo(() => {
    const map = new Map<string, Omit<DispatchDraftViewModel, "presetTruckId">>();
    for (const project of dispatchProjects) {
      for (const order of project.orders) {
        if (!order.nextLoad) continue;
        map.set(order.id, {
          orderId: order.id,
          orderCode: order.code,
          customerName: project.customerName,
          projectCode: project.code === "Unassigned" ? null : project.code,
          mixDescription: order.nextLoad.mixLabel ?? order.mixDescription,
          plantName: order.plantName,
          nextLoad: order.nextLoad,
        });
      }
    }
    return map;
  }, [dispatchProjects]);

  const openDispatchDraft = useCallback((orderId: string, presetTruckId: string | null = null) => {
    const draft = draftByOrderId.get(orderId);
    if (!draft) return;
    setDispatchDraft({ ...draft, presetTruckId });
  }, [draftByOrderId]);

  const handleAssignTruck = useCallback((orderId: string) => {
    openDispatchDraft(orderId);
  }, [openDispatchDraft]);

  const availableDispatchTrucks = useMemo(
    () => filteredFleet.filter((truck) => truck.stage === "idle" || truck.stage === "at_plant"),
    [filteredFleet],
  );

  const handleDragStart = useCallback((event: DragStartEvent) => {
    const truck = event.active.data.current as FleetSidebarTruckViewModel;
    setActiveTruck(truck);
  }, []);

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    setActiveTruck(null);

    const { over } = event;
    if (!over) return;

    const droppableId = String(over.id);
    if (!droppableId.startsWith("order-")) return;

    const orderId = droppableId.slice("order-".length);
    const truckId = String(event.active.id);
    openDispatchDraft(orderId, truckId);
  }, [openDispatchDraft]);

  const handleDragCancel = useCallback(() => {
    setActiveTruck(null);
  }, []);

  const completedYards = useMemo(
    () => completedProjects.reduce((sum, project) => sum + project.orders.reduce((orderSum, order) => orderSum + order.deliveredYd, 0), 0),
    [completedProjects],
  );

  const inFlightCount = useMemo(() => {
    return visibleActiveTickets.filter((ticket) => ticket.stage !== "queued" && ticket.stage !== "complete").length;
  }, [visibleActiveTickets]);

  const lateCount = useMemo(
    () => visibleActiveTickets.filter((ticket) => ticket.stage === "queued" && ticket.tone === "warning").length,
    [visibleActiveTickets],
  );
  const needsTruckCount = useMemo(
    () => visibleActiveTickets.filter((ticket) => ticket.stage === "queued" && !ticket.truckId).length,
    [visibleActiveTickets],
  );
  const needsLoadsCount = useMemo(
    () => visibleActiveOrders.filter((order) => order.remainingYd > 0).length,
    [visibleActiveOrders],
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
            <div className="flex min-w-0 flex-1 flex-col">
              <div className="shrink-0 space-y-2 border-b px-4 py-3 md:px-6 lg:px-8">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h1 className="text-lg font-semibold text-foreground">Dispatch</h1>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Exception-first dispatch workflow with confirmed load creation.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={allExpanded ? collapseAll : expandAll}
                      className="h-8 text-xs"
                    >
                      {allExpanded ? (
                        <>
                          <ChevronsDownUp className="mr-1.5 h-3 w-3" />
                          Collapse all
                        </>
                      ) : (
                        <>
                          <ChevronsUpDown className="mr-1.5 h-3 w-3" />
                          Expand all
                        </>
                      )}
                    </Button>
                    <select
                      className="h-8 rounded border bg-background px-2 py-1 text-xs text-muted-foreground"
                      value={selectedPlantId ?? ""}
                      onChange={(event) => setSelectedPlantId(event.target.value || null)}
                    >
                      <option value="">All plants</option>
                      {plants.map((plant) => (
                        <option key={plant.id} value={plant.id}>{plant.name}</option>
                      ))}
                    </select>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 text-xs lg:hidden"
                      onClick={() => setFleetSheetOpen(true)}
                    >
                      <Truck className="mr-1.5 h-3.5 w-3.5" />
                      Fleet
                    </Button>
                  </div>
                </div>
                <DispatchMetrics
                  needsTruckCount={needsTruckCount}
                  lateCount={lateCount}
                  needsLoadsCount={needsLoadsCount}
                  inFlightCount={inFlightCount}
                />
                <PlantCapacityStrip plants={filteredPlantCapacity} />
              </div>

              <div className="flex-1 overflow-y-auto px-4 py-4 md:px-6 lg:px-8">
                {groups.length === 0 && completedProjects.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-center">
                    <p className="text-sm text-muted-foreground">No projects scheduled for today.</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Orders with today&apos;s delivery date will appear here.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    <section className="space-y-4">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <h2 className="text-sm font-semibold text-foreground">All Projects</h2>
                          <p className="mt-1 text-xs text-muted-foreground">
                            All projects grouped by timing with dispatch actions inline on each order.
                          </p>
                        </div>
                      </div>

                      {groups.map((group) => (
                        <div key={group.key}>
                          <div className="mb-2 flex items-center gap-2">
                            <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                              {group.label}
                            </h3>
                            <span className="text-xs text-muted-foreground">
                              ({group.projects.length} {group.projects.length === 1 ? "project" : "projects"})
                            </span>
                          </div>
                          <div className="space-y-2">
                            {group.projects.map((project) => (
                              <ProjectCard
                                key={project.id}
                                project={project}
                                expanded={!!expandedMap[project.id]}
                                onToggle={toggleProject}
                                onReleaseOrder={releaseOrder}
                                onAssignTruck={handleAssignTruck}
                                onOrderClick={handleOrderClick}
                                onTicketClick={handleTicketClick}
                                onTruckClick={handleTruckClick}
                              />
                            ))}
                          </div>
                        </div>
                      ))}
                    </section>

                    {completedProjects.length > 0 && (
                      <section>
                        <button
                          type="button"
                          onClick={() => setCompletedExpanded((prev) => !prev)}
                          className="mb-2 flex w-full items-center gap-2 text-left"
                        >
                          <ChevronRight
                            className={cn(
                              "h-3.5 w-3.5 text-muted-foreground transition-transform",
                              completedExpanded && "rotate-90",
                            )}
                          />
                          <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                          <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                            Completed
                          </h2>
                          <span className="text-xs text-muted-foreground">
                            ({completedProjects.length} {completedProjects.length === 1 ? "project" : "projects"}
                            {completedYards > 0 && ` · ${completedYards} yd`})
                          </span>
                        </button>
                        {completedExpanded && (
                          <div className="space-y-2 opacity-75">
                            {completedProjects.map((project) => (
                              <ProjectCard
                                key={project.id}
                                project={project}
                                expanded={!!expandedMap[project.id]}
                                onToggle={toggleProject}
                                onReleaseOrder={releaseOrder}
                                onAssignTruck={handleAssignTruck}
                                onOrderClick={handleOrderClick}
                                onTicketClick={handleTicketClick}
                                onTruckClick={handleTruckClick}
                                compact
                              />
                            ))}
                          </div>
                        )}
                      </section>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="hidden w-72 shrink-0 lg:block xl:w-80">
              <FleetSidebar
                trucks={filteredFleet}
                summary={filteredFleetSummary}
                availableDrivers={availableDrivers}
                onAssignDriver={assignDriver}
              />
            </div>
          </div>
        )}

        <DragOverlay dropAnimation={null}>
          {activeTruck ? <TruckDragOverlay truck={activeTruck} /> : null}
        </DragOverlay>
      </DndContext>

      <DispatchConfirmDialog
        open={!!dispatchDraft}
        draft={dispatchDraft}
        availableTrucks={availableDispatchTrucks}
        timezone={timezone}
        isSubmitting={isDispatching}
        onOpenChange={(open) => {
          if (!open) setDispatchDraft(null);
        }}
        onSubmit={dispatchLoad}
      />

      <FleetSheet
        open={fleetSheetOpen}
        onOpenChange={setFleetSheetOpen}
        trucks={filteredFleet}
        summary={filteredFleetSummary}
        availableDrivers={availableDrivers}
        onAssignDriver={assignDriver}
      />

      <OrderSidebar orderId={sidebarOrderId} onClose={() => setSidebarOrderId(null)} />
      <TicketSidebar ticketId={sidebarTicketId} onClose={() => setSidebarTicketId(null)} />
      <TruckSidebar truckId={sidebarTruckId} truck={selectedTruck} onClose={() => setSidebarTruckId(null)} />
    </AppShell>
  );
}
