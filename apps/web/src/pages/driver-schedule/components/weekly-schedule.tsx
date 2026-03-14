import type { DriverAssignmentViewModel, DriverProfileViewModel } from "@dcop/types";

import { SCHEDULE_WEEK_DATES } from "@/mocks/data";

import { cn } from "@/lib/utils";

import { WeeklyAssignmentCell } from "./weekly-assignment-cell";

const DAY_HEADERS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

interface WeeklyScheduleProps {
  assignments: DriverAssignmentViewModel[];
  profiles: DriverProfileViewModel[];
  selectedDate: string;
}

export function WeeklySchedule({ assignments, profiles, selectedDate }: WeeklyScheduleProps) {
  // Build a lookup: driverId -> date -> assignment
  const lookup = new Map<string, Map<string, DriverAssignmentViewModel>>();
  for (const a of assignments) {
    if (!lookup.has(a.driverId)) lookup.set(a.driverId, new Map());
    lookup.get(a.driverId)!.set(a.date, a);
  }

  // Coverage per day
  const coverage = SCHEDULE_WEEK_DATES.map((date) =>
    assignments.filter((a) => a.date === date && !a.isOff).length,
  );

  return (
    <div className="space-y-3 rounded-lg border bg-card p-4">
      <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
        Week of Mar 10 &ndash; Mar 16
      </h2>

      <div className="overflow-x-auto">
        <div className="min-w-[640px]">
          {/* Day headers */}
          <div className="mb-1 grid grid-cols-[140px_repeat(7,1fr)] gap-1 px-1 text-[11px] font-medium text-muted-foreground">
            <span>Driver</span>
            {DAY_HEADERS.map((d, i) => (
              <span
                key={d}
                className={cn(
                  "text-center",
                  SCHEDULE_WEEK_DATES[i] === selectedDate &&
                    "rounded bg-secondary font-semibold text-foreground",
                )}
              >
                {d}
              </span>
            ))}
          </div>

          {/* Driver rows */}
          <div className="divide-y">
            {profiles.map((profile) => {
              const driverMap = lookup.get(profile.id);
              return (
                <div
                  key={profile.id}
                  className="grid grid-cols-[140px_repeat(7,1fr)] gap-1 px-1 py-1"
                >
                  <span className="flex items-center truncate text-sm font-medium text-foreground">
                    {profile.name}
                  </span>
                  {SCHEDULE_WEEK_DATES.map((date) => (
                    <WeeklyAssignmentCell
                      key={date}
                      assignment={driverMap?.get(date)}
                      isSelectedDate={date === selectedDate}
                    />
                  ))}
                </div>
              );
            })}
          </div>

          {/* Coverage footer */}
          <div className="mt-2 grid grid-cols-[140px_repeat(7,1fr)] gap-1 border-t px-1 pt-2 text-[11px] font-medium">
            <span className="text-muted-foreground">Coverage</span>
            {coverage.map((count, i) => (
              <span
                key={i}
                className={cn(
                  "text-center",
                  count === 0
                    ? "text-danger"
                    : count < 6
                      ? "text-warning"
                      : "text-foreground",
                )}
              >
                {count}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
