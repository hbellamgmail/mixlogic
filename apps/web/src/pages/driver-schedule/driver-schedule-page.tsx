import { useMemo, useState } from "react";

import { AppShell } from "@/components/app-shell";
import { useSchedule, START_TIME_OPTIONS, OFF_REASON_OPTIONS } from "@/hooks/use-schedule";
import { getToday } from "@/lib/date-utils";
import { cn } from "@/lib/utils";

import { AssignmentGroup } from "./components/assignment-group";
import { CopyDayDialog } from "./components/copy-day-dialog";
import { GenerateDialog } from "./components/generate-dialog";
import { OffGroup } from "./components/off-group";
import { PlantCoverageStrip } from "./components/plant-coverage-strip";
import { ScheduleDateNav } from "./components/schedule-date-nav";
import { ShiftTemplatesTab } from "./components/shift-templates-tab";
import { DemandGrid } from "./components/demand-grid";
import { UnassignedPool } from "./components/unassigned-pool";
import { WeeklySchedule } from "./components/weekly-schedule";

type Tab = "day" | "week" | "templates";

export function DriverSchedulePage() {
  const [tab, setTab] = useState<Tab>("day");
  const [selectedDate, setSelectedDate] = useState(getToday);
  const [generateOpen, setGenerateOpen] = useState(false);
  const [copyDayOpen, setCopyDayOpen] = useState(false);

  const schedule = useSchedule({ selectedDate });

  // Day-filtered assignments
  const dayAssignments = useMemo(
    () => schedule.assignments.filter((a) => a.date === selectedDate),
    [schedule.assignments, selectedDate],
  );

  // Group by assigned plant
  const plantGroups = useMemo(() => {
    return schedule.plants.map((plant) => ({
      plantId: plant.id,
      plantName: plant.name,
      assignments: dayAssignments.filter((a) => !a.isOff && a.assignedPlantId === plant.id),
      needed: schedule.coverage.find((c) => c.plantId === plant.id)?.driversNeeded ?? 0,
    }));
  }, [dayAssignments, schedule.plants, schedule.coverage]);

  const offDrivers = useMemo(() => dayAssignments.filter((a) => a.isOff), [dayAssignments]);

  const unassignedDrivers = useMemo(() => {
    const assignedIds = new Set(dayAssignments.map((a) => a.driverId));
    return schedule.profiles.filter((p) => !assignedIds.has(p.id));
  }, [dayAssignments, schedule.profiles]);

  // Mutation handlers
  const handleUpdateAssignment = (id: string, updates: { startTime?: string; deadheadPlantId?: string; assignedPlantId?: string }) => {
    schedule.updateAssignment(id, updates);
  };

  const handleToggleOffFromRow = (id: string, offReason: string) => {
    schedule.toggleOff(id, true, offReason);
  };

  const handleToggleOnFromOffGroup = (id: string) => {
    schedule.toggleOff(id, false);
  };

  const handleAssignDriver = (driverId: string) => {
    schedule.assignDriver(driverId, selectedDate);
  };

  const handleEditDemand = (plantId: string, workersNeeded: number) => {
    schedule.upsertDemand(plantId, selectedDate, workersNeeded);
  };

  if (schedule.isLoading) {
    return (
      <AppShell>
        <div className="flex items-center justify-center py-20">
          <p className="text-sm text-muted-foreground">Loading schedule...</p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header row: title + date nav + actions + tab toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <h1 className="text-xl font-semibold tracking-tight text-foreground">Driver Schedule</h1>
            {tab !== "templates" && (
              <ScheduleDateNav selectedDate={selectedDate} onDateChange={setSelectedDate} />
            )}
          </div>
          <div className="flex items-center gap-2">
            {tab !== "templates" && (
              <>
                <button
                  className="rounded-md border px-3 py-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                  onClick={() => setGenerateOpen(true)}
                >
                  Generate
                </button>
                {tab === "day" && (
                  <button
                    className="rounded-md border px-3 py-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                    onClick={() => setCopyDayOpen(true)}
                  >
                    Copy Day
                  </button>
                )}
              </>
            )}
            <div className="flex gap-1 rounded-lg border bg-muted p-0.5">
              {(["day", "week", "templates"] as Tab[]).map((t) => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  className={cn(
                    "rounded-md px-3 py-1 text-xs font-medium transition-colors",
                    tab === t
                      ? "bg-secondary text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {t === "day" ? "Day" : t === "week" ? "Week" : "Templates"}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Tab content */}
        {tab === "templates" ? (
          <ShiftTemplatesTab plants={schedule.plants} />
        ) : (
          <>
            {/* Plant coverage — visible in day/week */}
            <PlantCoverageStrip
              coverage={schedule.coverage}
              onEditDemand={handleEditDemand}
            />

            {tab === "day" ? (
              <div className="space-y-1 rounded-lg border bg-card p-4">
                {/* Column headers */}
                <div className="flex items-center gap-3 px-2 text-[11px] font-medium text-muted-foreground">
                  <span className="w-32 shrink-0">Driver</span>
                  <span className="w-16 shrink-0">Start</span>
                  <span className="w-24 shrink-0">Deadhead</span>
                  <span className="w-3 shrink-0" />
                  <span className="w-24 shrink-0">Plant</span>
                  <span className="w-6 shrink-0" />
                  <span className="w-6 shrink-0" />
                </div>

                {plantGroups.map((group) => (
                  <AssignmentGroup
                    key={group.plantId}
                    plantId={group.plantId}
                    plantName={group.plantName}
                    assignments={group.assignments}
                    driversNeeded={group.needed}
                    plants={schedule.plants}
                    startTimeOptions={START_TIME_OPTIONS}
                    offReasonOptions={OFF_REASON_OPTIONS}
                    onUpdateAssignment={handleUpdateAssignment}
                    onToggleOff={handleToggleOffFromRow}
                  />
                ))}

                <OffGroup
                  assignments={offDrivers}
                  onToggleOff={handleToggleOnFromOffGroup}
                  isTogglingOff={schedule.isTogglingOff}
                />
                <UnassignedPool
                  drivers={unassignedDrivers}
                  onAssign={handleAssignDriver}
                  isAssigning={schedule.isAssigning}
                />
              </div>
            ) : (
              <>
                <WeeklySchedule
                  assignments={schedule.assignments}
                  profiles={schedule.profiles}
                  selectedDate={selectedDate}
                  weekDates={schedule.weekDates}
                />
                <DemandGrid
                  plants={schedule.plants}
                  weekDates={schedule.weekDates}
                  demandsByPlantDate={schedule.demandsByPlantDate}
                  onUpsertDemand={schedule.upsertDemand}
                />
              </>
            )}
          </>
        )}
      </div>

      {/* Dialogs */}
      <GenerateDialog
        open={generateOpen}
        onOpenChange={setGenerateOpen}
        onGenerate={schedule.generateFromTemplate}
        isGenerating={schedule.isGenerating}
      />
      <CopyDayDialog
        open={copyDayOpen}
        onOpenChange={setCopyDayOpen}
        sourceDate={selectedDate}
        dayAssignments={dayAssignments}
        onCopy={schedule.bulkUpsert}
        isCopying={schedule.isCopying}
        onNavigate={setSelectedDate}
      />
    </AppShell>
  );
}
