import type { DispatchJobViewModel, DispatchTimeGroup } from "@dcop/types";
import { ChevronsDownUp, ChevronsUpDown } from "lucide-react";
import { useCallback, useMemo, useState } from "react";

import { AppShell } from "@/components/app-shell";
import { useMockData } from "@/hooks/use-mock-data";

import { DispatchMetrics } from "./components/dispatch-metrics";
import { FleetSidebar } from "./components/fleet-sidebar";
import { JobCard } from "./components/job-card";
import { PlantCapacityStrip } from "./components/plant-capacity-strip";

const timeGroupLabel: Record<DispatchTimeGroup, string> = {
  now: "Now",
  next_hour: "Next hour",
  later: "Later today",
};

const timeGroupOrder: DispatchTimeGroup[] = ["now", "next_hour", "later"];

function groupByTime(jobs: DispatchJobViewModel[]) {
  return timeGroupOrder
    .map((key) => ({
      key,
      label: timeGroupLabel[key],
      jobs: jobs.filter((j) => j.timeGroup === key),
    }))
    .filter((g) => g.jobs.length > 0);
}

export function DispatchPage() {
  const data = useMockData();
  const groups = groupByTime(data.dispatchJobs);

  // Track which jobs are expanded — urgent jobs start expanded
  const defaultExpanded = useMemo(() => {
    const map: Record<string, boolean> = {};
    for (const job of data.dispatchJobs) {
      map[job.id] = job.priority === "danger" || job.priority === "warning";
    }
    return map;
  }, [data.dispatchJobs]);

  const [expandedMap, setExpandedMap] = useState<Record<string, boolean>>(defaultExpanded);

  const allExpanded = data.dispatchJobs.every((j) => expandedMap[j.id]);
  const allCollapsed = data.dispatchJobs.every((j) => !expandedMap[j.id]);

  const expandAll = useCallback(() => {
    const map: Record<string, boolean> = {};
    for (const job of data.dispatchJobs) map[job.id] = true;
    setExpandedMap(map);
  }, [data.dispatchJobs]);

  const collapseAll = useCallback(() => {
    setExpandedMap({});
  }, []);

  const toggleJob = useCallback((id: string) => {
    setExpandedMap((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  return (
    <AppShell flush>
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
                <select className="rounded border bg-background px-2 py-1 text-xs text-muted-foreground">
                  <option>All plants</option>
                  <option>North Yard</option>
                  <option>River Batch</option>
                  <option>South Gate</option>
                </select>
              </div>
            </div>
            <DispatchMetrics jobs={data.dispatchJobs} />
            <PlantCapacityStrip plants={data.plantCapacity} />
          </div>

          {/* Scrollable job list */}
          <div className="flex-1 overflow-y-auto px-4 py-4 md:px-6 lg:px-8">
            <div className="space-y-6">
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
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>

        {/* Fleet sidebar */}
        <div className="hidden w-56 shrink-0 lg:block xl:w-64">
          <FleetSidebar trucks={data.fleetSidebar} summary={data.fleetSidebarSummary} />
        </div>
      </div>
    </AppShell>
  );
}
