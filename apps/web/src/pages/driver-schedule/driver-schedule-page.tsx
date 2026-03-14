import type { DriverAssignmentViewModel, SchedulePlantName } from "@dcop/types";
import { useCallback, useMemo, useState } from "react";

import { AppShell } from "@/components/app-shell";
import { useMockData } from "@/hooks/use-mock-data";

import { cn } from "@/lib/utils";

import { AssignmentGroup } from "./components/assignment-group";
import { OffGroup } from "./components/off-group";
import { PlantCoverageStrip } from "./components/plant-coverage-strip";
import { ScheduleDateNav } from "./components/schedule-date-nav";
import { UnassignedPool } from "./components/unassigned-pool";
import { WeeklySchedule } from "./components/weekly-schedule";

type Tab = "day" | "week";

const PLANT_ORDER: SchedulePlantName[] = ["North Yard", "River Batch", "South Gate"];

export function DriverSchedulePage() {
  const data = useMockData();
  const [tab, setTab] = useState<Tab>("day");
  const [selectedDate, setSelectedDate] = useState("2026-03-14"); // Tomorrow (Friday)
  const [assignments, setAssignments] = useState(data.driverAssignments);

  // Derived data
  const dayCoverage = data.computePlantCoverage(assignments, selectedDate);
  const dayAssignments = useMemo(
    () => assignments.filter((a) => a.date === selectedDate),
    [assignments, selectedDate],
  );

  // Group by assigned plant
  const plantGroups = useMemo(() => {
    return PLANT_ORDER.map((plant) => ({
      plantName: plant,
      assignments: dayAssignments.filter((a) => !a.isOff && a.assignedPlant === plant),
      needed: dayCoverage.find((c) => c.plantName === plant)?.driversNeeded ?? 0,
    }));
  }, [dayAssignments, dayCoverage]);

  const offDrivers = useMemo(() => dayAssignments.filter((a) => a.isOff), [dayAssignments]);

  const unassignedDrivers = useMemo(() => {
    const assignedIds = new Set(dayAssignments.map((a) => a.driverId));
    return data.driverProfiles.filter((p) => !assignedIds.has(p.id));
  }, [dayAssignments, data.driverProfiles]);

  // Editing callbacks
  const handleUpdateAssignment = useCallback(
    (id: string, updates: Partial<DriverAssignmentViewModel>) => {
      setAssignments((prev) =>
        prev.map((a) => {
          if (a.id !== id) return a;
          const updated = { ...a, ...updates };
          const profile = data.driverProfiles.find((p) => p.id === a.driverId);
          if (profile) {
            updated.isModified =
              updated.deadheadPlant !== profile.homePlant ||
              updated.assignedPlant !== profile.homePlant;
          }
          return updated;
        }),
      );
    },
    [data.driverProfiles],
  );

  const handleToggleOff = useCallback(
    (id: string) => {
      setAssignments((prev) =>
        prev.map((a) => {
          if (a.id !== id) return a;
          if (a.isOff) {
            // Restore defaults
            const profile = data.driverProfiles.find((p) => p.id === a.driverId);
            if (profile) {
              return {
                ...a,
                isOff: false,
                startTime: profile.defaultStartTime,
                deadheadPlant: profile.homePlant,
                assignedPlant: profile.homePlant,
                isModified: false,
              };
            }
          }
          return { ...a, isOff: !a.isOff };
        }),
      );
    },
    [data.driverProfiles],
  );

  const handleAssignDriver = useCallback(
    (driverId: string) => {
      const profile = data.driverProfiles.find((p) => p.id === driverId);
      if (!profile) return;
      const newAssignment: DriverAssignmentViewModel = {
        id: `asgn-${driverId}-${selectedDate}`,
        driverId,
        driverName: profile.name,
        driverInitials: profile.initials,
        date: selectedDate,
        startTime: profile.defaultStartTime,
        deadheadPlant: profile.homePlant,
        assignedPlant: profile.homePlant,
        isOff: false,
        isModified: false,
      };
      setAssignments((prev) => [...prev, newAssignment]);
    },
    [data.driverProfiles, selectedDate],
  );

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header row: title + date nav + tab toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <h1 className="text-xl font-semibold tracking-tight text-foreground">Driver Schedule</h1>
            <ScheduleDateNav selectedDate={selectedDate} onDateChange={setSelectedDate} />
          </div>
          <div className="flex gap-1 rounded-lg border bg-muted p-0.5">
            {(["day", "week"] as Tab[]).map((t) => (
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
                {t === "day" ? "Day" : "Week"}
              </button>
            ))}
          </div>
        </div>

        {/* Plant coverage — always visible */}
        <PlantCoverageStrip coverage={dayCoverage} />

        {/* Tab content */}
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
            </div>

            {plantGroups.map((group) => (
              <AssignmentGroup
                key={group.plantName}
                plantName={group.plantName}
                assignments={group.assignments}
                driversNeeded={group.needed}
                onUpdateAssignment={handleUpdateAssignment}
              />
            ))}

            <OffGroup assignments={offDrivers} onToggleOff={handleToggleOff} />
            <UnassignedPool drivers={unassignedDrivers} onAssign={handleAssignDriver} />
          </div>
        ) : (
          <WeeklySchedule
            assignments={assignments}
            profiles={data.driverProfiles}
            selectedDate={selectedDate}
          />
        )}
      </div>
    </AppShell>
  );
}
