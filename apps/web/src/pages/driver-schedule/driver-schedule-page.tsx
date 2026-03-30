import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { AppShell } from "@/components/app-shell";
import { useTenantSettings } from "@/hooks/use-tenant-settings";
import { useSchedule, START_TIME_OPTIONS, OFF_REASON_OPTIONS } from "@/hooks/use-schedule";
import { getToday } from "@/lib/date-utils";
import { localDateStr } from "@/lib/format";
import { cn } from "@/lib/utils";

import { ApplyDemandTemplateDialog } from "./components/apply-demand-template-dialog";
import { AssignmentGroup } from "./components/assignment-group";
import { AssignDriverDialog } from "./components/assign-driver-dialog";
import { CopyDayDialog } from "./components/copy-day-dialog";
import { DemandGrid } from "./components/demand-grid";
import { GenerateDialog } from "./components/generate-dialog";
import { OffGroup } from "./components/off-group";
import { PlantCoverageStrip } from "./components/plant-coverage-strip";
import { ScheduleDateNav } from "./components/schedule-date-nav";
import { ShiftTemplatesTab } from "./components/shift-templates-tab";
import { UnassignedPool } from "./components/unassigned-pool";
import { WeeklyAssignmentDialog } from "./components/weekly-assignment-dialog";
import { WeeklySchedule } from "./components/weekly-schedule";

type Tab = "daily" | "weekly" | "templates";

const tabLabels: Record<Tab, string> = {
  daily: "Daily Ops",
  weekly: "Weekly Planning",
  templates: "Templates",
};

function normalizeTab(value: string | null): Tab {
  if (value === "day") return "daily";
  if (value === "week") return "weekly";
  if (value === "daily" || value === "weekly" || value === "templates") return value;
  return "daily";
}

function isIsoDate(value: string | null): value is string {
  return !!value && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function DriverSchedulePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { tenantSettings } = useTenantSettings();
  const timezone = tenantSettings?.timezone ?? null;
  const tab = normalizeTab(searchParams.get("mode"));
  const dateParam = searchParams.get("date");
  const selectedDate = isIsoDate(dateParam)
    ? dateParam
    : timezone
      ? localDateStr(timezone)
      : getToday();

  const [applyRosterOpen, setApplyRosterOpen] = useState(false);
  const [applyDemandOpen, setApplyDemandOpen] = useState(false);
  const [copyDayOpen, setCopyDayOpen] = useState(false);
  const [highlightAssignmentId, setHighlightAssignmentId] = useState<string | null>(null);
  const [assignDriverId, setAssignDriverId] = useState<string | null>(null);
  const [weeklyEditor, setWeeklyEditor] = useState<{
    driverId: string;
    date: string;
    assignmentId?: string;
  } | null>(null);
  const syncedTenantDate = useRef(false);

  const schedule = useSchedule({ selectedDate });

  const updateParams = (updates: Record<string, string | null>) => {
    const nextParams = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(updates)) {
      if (!value) nextParams.delete(key);
      else nextParams.set(key, value);
    }
    setSearchParams(nextParams, { replace: true });
  };

  useEffect(() => {
    if (searchParams.get("mode")) return;
    updateParams({ mode: "daily" });
  }, [searchParams]);

  useEffect(() => {
    if (!timezone || syncedTenantDate.current || isIsoDate(searchParams.get("date"))) return;
    updateParams({ date: localDateStr(timezone) });
    syncedTenantDate.current = true;
  }, [searchParams, timezone]);

  useEffect(() => {
    if (!highlightAssignmentId) return;
    const timeout = window.setTimeout(() => setHighlightAssignmentId(null), 2500);
    return () => window.clearTimeout(timeout);
  }, [highlightAssignmentId]);

  const dayAssignments = useMemo(
    () => schedule.assignments.filter((assignment) => assignment.date === selectedDate),
    [schedule.assignments, selectedDate],
  );

  const plantGroups = useMemo(
    () =>
      schedule.plants.map((plant) => ({
        plantId: plant.id,
        plantName: plant.name,
        assignments: dayAssignments.filter((assignment) => !assignment.isOff && assignment.assignedPlantId === plant.id),
        needed: schedule.coverage.find((coverage) => coverage.plantId === plant.id)?.driversNeeded ?? 0,
      })),
    [dayAssignments, schedule.coverage, schedule.plants],
  );

  const offDrivers = useMemo(
    () => dayAssignments.filter((assignment) => assignment.isOff),
    [dayAssignments],
  );

  const unassignedDrivers = useMemo(() => {
    const assignedIds = new Set(dayAssignments.map((assignment) => assignment.driverId));
    return schedule.profiles.filter((profile) => !assignedIds.has(profile.id));
  }, [dayAssignments, schedule.profiles]);

  const selectedAssignDriver = useMemo(
    () => schedule.profiles.find((profile) => profile.id === assignDriverId) ?? null,
    [assignDriverId, schedule.profiles],
  );

  const weeklyEditorAssignment = useMemo(
    () => schedule.assignments.find((assignment) => assignment.id === weeklyEditor?.assignmentId),
    [schedule.assignments, weeklyEditor?.assignmentId],
  );

  const weeklyEditorDriver = useMemo(
    () => schedule.profiles.find((profile) => profile.id === weeklyEditor?.driverId) ?? null,
    [schedule.profiles, weeklyEditor?.driverId],
  );

  const handleUpdateAssignment = (assignmentId: string, updates: { startTime?: string; assignedPlantId?: string }) => {
    schedule.updateAssignment(assignmentId, updates);
  };

  const handleToggleOffFromRow = (assignmentId: string, offReason: string) => {
    schedule.toggleOff(assignmentId, true, offReason);
  };

  const handleToggleOnFromOffGroup = (assignmentId: string) => {
    schedule.toggleOff(assignmentId, false);
  };

  const handleAssignDriver = async (driverId: string, plantId: string, startTime: string) => {
    try {
      const assignment = await schedule.assignDriver(driverId, selectedDate, plantId, startTime);
      const targetPlantId = assignment.assignedPlantId;
      setHighlightAssignmentId(assignment.id);

      if (targetPlantId) {
        window.requestAnimationFrame(() => {
          document
            .getElementById(`schedule-plant-${targetPlantId}`)
            ?.scrollIntoView({ behavior: "smooth", block: "center" });
        });
      }
    } catch {
      // Mutation hook already handles the toast.
    }
  };

  const handleWeeklyWorkingSave = async (input: {
    driverId: string;
    assignmentId?: string;
    date: string;
    plantId: string;
    startTime: string;
  }) => {
    if (input.assignmentId) {
      await schedule.updateAssignment(input.assignmentId, {
        isOff: false,
        offReason: null,
        startTime: input.startTime,
        assignedPlantId: input.plantId,
      });
      return;
    }

    await schedule.createAssignment({
      workerId: input.driverId,
      date: input.date,
      assignedPlantId: input.plantId,
      startTime: input.startTime,
    });
  };

  const handleWeeklyOffSave = async (input: {
    driverId: string;
    assignmentId?: string;
    date: string;
    offReason: string;
  }) => {
    if (input.assignmentId) {
      await schedule.toggleOff(input.assignmentId, true, input.offReason);
      return;
    }

    await schedule.createAssignment({
      workerId: input.driverId,
      date: input.date,
      isOff: true,
      offReason: input.offReason,
    });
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

  if (schedule.error) {
    return (
      <AppShell>
        <div className="rounded-lg border border-dashed p-8 text-center">
          <p className="text-sm font-medium text-foreground">Scheduling unavailable</p>
          <p className="mt-1 text-sm text-muted-foreground">{schedule.error.message}</p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <h1 className="text-xl font-semibold tracking-tight text-foreground">Scheduling</h1>
            {tab !== "templates" && (
              <ScheduleDateNav
                mode={tab}
                selectedDate={selectedDate}
                timezone={timezone}
                onDateChange={(date) => updateParams({ date })}
              />
            )}
          </div>

          <div className="flex items-center gap-2">
            {tab === "weekly" && (
              <>
                <button
                  className="rounded-md border px-3 py-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                  onClick={() => setApplyDemandOpen(true)}
                >
                  Apply Demand Template
                </button>
                <button
                  className="rounded-md border px-3 py-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                  onClick={() => setApplyRosterOpen(true)}
                >
                  Apply Roster Templates
                </button>
              </>
            )}
            {tab === "daily" && (
              <button
                className="rounded-md border px-3 py-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                onClick={() => setCopyDayOpen(true)}
              >
                Copy Day
              </button>
            )}

            <div className="flex gap-1 rounded-lg border bg-muted p-0.5">
              {(["daily", "weekly", "templates"] as Tab[]).map((nextTab) => (
                <button
                  key={nextTab}
                  onClick={() => updateParams({ mode: nextTab })}
                  className={cn(
                    "rounded-md px-3 py-1 text-xs font-medium transition-colors",
                    tab === nextTab
                      ? "bg-secondary text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {tabLabels[nextTab]}
                </button>
              ))}
            </div>
          </div>
        </div>

        {tab === "templates" ? (
          <ShiftTemplatesTab plants={schedule.plants} />
        ) : tab === "daily" ? (
          <div className="space-y-4 rounded-lg border bg-card p-4">
            <PlantCoverageStrip
              coverage={schedule.coverage}
              plants={schedule.plants}
              onEditDemand={handleEditDemand}
            />

            <div className="flex items-center gap-3 px-2 text-xs font-medium text-muted-foreground">
              <span className="w-32 shrink-0">Driver</span>
              <span className="w-16 shrink-0">Start</span>
              <span className="w-24 shrink-0">Plant</span>
              <span className="w-6 shrink-0" />
              <span className="w-6 shrink-0" />
            </div>

            {plantGroups.map((group) => (
              <AssignmentGroup
                key={group.plantId}
                groupId={`schedule-plant-${group.plantId}`}
                plantId={group.plantId}
                plantName={group.plantName}
                assignments={group.assignments}
                driversNeeded={group.needed}
                plants={schedule.plants}
                startTimeOptions={START_TIME_OPTIONS}
                offReasonOptions={OFF_REASON_OPTIONS}
                highlightAssignmentId={highlightAssignmentId}
                onUpdateAssignment={handleUpdateAssignment}
                onToggleOff={handleToggleOffFromRow}
                onClearAssignment={schedule.deleteAssignment}
              />
            ))}

            <OffGroup
              assignments={offDrivers}
              onToggleOff={handleToggleOnFromOffGroup}
              isTogglingOff={schedule.isTogglingOff}
            />

            <UnassignedPool
              drivers={unassignedDrivers}
              onAssign={setAssignDriverId}
              isAssigning={schedule.isAssigning}
            />
          </div>
        ) : (
          <div className="space-y-4">
            <DemandGrid
              plants={schedule.plants}
              weekDates={schedule.weekDates}
              demandsByPlantDate={schedule.demandsByPlantDate}
              assignedByPlantDate={schedule.assignedByPlantDate}
              onUpsertDemand={schedule.upsertDemand}
            />

            <WeeklySchedule
              assignments={schedule.assignments}
              profiles={schedule.profiles}
              selectedDate={selectedDate}
              weekDates={schedule.weekDates}
              onEditAssignment={(driverId, date, assignment) =>
                setWeeklyEditor({ driverId, date, assignmentId: assignment?.id })}
            />
          </div>
        )}
      </div>

      <GenerateDialog
        open={applyRosterOpen}
        onOpenChange={setApplyRosterOpen}
        onGenerate={schedule.applyRosterTemplates}
        isGenerating={schedule.isApplyingRosterTemplates}
      />

      <ApplyDemandTemplateDialog
        open={applyDemandOpen}
        onOpenChange={setApplyDemandOpen}
        onApply={schedule.applyDemandTemplate}
        isApplying={schedule.isApplyingDemandTemplate}
      />

      <CopyDayDialog
        open={copyDayOpen}
        onOpenChange={setCopyDayOpen}
        sourceDate={selectedDate}
        dayAssignments={dayAssignments}
        onCopy={schedule.bulkUpsert}
        isCopying={schedule.isCopying}
        onNavigate={(date) => updateParams({ date })}
      />

      <AssignDriverDialog
        open={!!selectedAssignDriver}
        onOpenChange={(open) => { if (!open) setAssignDriverId(null); }}
        driver={selectedAssignDriver}
        date={selectedDate}
        plants={schedule.plants}
        startTimeOptions={START_TIME_OPTIONS}
        isPending={schedule.isAssigning}
        onAssign={handleAssignDriver}
      />

      <WeeklyAssignmentDialog
        open={!!weeklyEditor}
        onOpenChange={(open) => { if (!open) setWeeklyEditor(null); }}
        driver={weeklyEditorDriver}
        date={weeklyEditor?.date ?? selectedDate}
        assignment={weeklyEditorAssignment}
        plants={schedule.plants}
        startTimeOptions={START_TIME_OPTIONS}
        offReasonOptions={OFF_REASON_OPTIONS}
        isPending={schedule.isUpdating || schedule.isAssigning || schedule.isTogglingOff}
        isClearing={schedule.isDeletingAssignment}
        onSaveWorking={handleWeeklyWorkingSave}
        onSaveOff={handleWeeklyOffSave}
        onClear={schedule.deleteAssignment}
      />
    </AppShell>
  );
}
