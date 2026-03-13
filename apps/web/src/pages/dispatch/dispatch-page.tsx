import { useState } from "react";
import { Link } from "react-router-dom";

import { AppShell } from "@/components/app-shell";
import {
  FleetSnapshot,
  MetricGrid,
  PlantSnapshot,
  RecommendationCard,
  SectionHeader,
} from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useCopilotDecisions } from "@/hooks/use-copilot-decisions";
import { useMockData } from "@/hooks/use-mock-data";

import { DispatchJobTable } from "./components/dispatch-job-table";
import { SelectedJobPanel } from "./components/selected-job-panel";

export function DispatchPage() {
  const data = useMockData();
  const { pendingInbox, handleDecision } = useCopilotDecisions(data.suggestions);
  const [selectedJobId, setSelectedJobId] = useState(data.jobs[0]?.id ?? "");

  const selectedJob = data.jobs.find((j) => j.id === selectedJobId) ?? data.jobs[0];

  return (
    <AppShell
      activeNav="dispatch"
      dateLabel={data.dateLabel}
      description="Active jobs, load timing, and inline AI support."
      pageActions={
        <>
          <Button asChild variant="outline">
            <Link to="/jobs">View jobs</Link>
          </Button>
          <Button asChild>
            <Link to="/copilot">Open inbox</Link>
          </Button>
        </>
      }
      pendingApprovals={pendingInbox.length}
      tenantName={data.tenant.name}
      title="Dispatch board"
      workspaceName={data.tenant.workspace}
    >
      <div className="space-y-6">
        <MetricGrid metrics={data.dispatchMetrics} />

        <div className="grid gap-6 xl:grid-cols-[1.4fr_0.9fr]">
          <Card>
            <CardHeader>
              <SectionHeader
                title="Active jobs"
                description="Jobs stay primary, with load detail nested underneath."
              />
            </CardHeader>
            <CardContent>
              <DispatchJobTable
                jobs={data.jobs}
                selectedJobId={selectedJobId}
                onSelectJob={setSelectedJobId}
              />
            </CardContent>
          </Card>

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <SectionHeader title="Selected job" description="Focused detail panel with load-level context." />
              </CardHeader>
              <CardContent>
                {selectedJob ? <SelectedJobPanel job={selectedJob} /> : null}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <SectionHeader title="Inline recommendations" description="AI stays visible in context." />
              </CardHeader>
              <CardContent className="space-y-4">
                {pendingInbox.slice(0, 2).map((item) => (
                  <RecommendationCard key={item.id} item={item} onDecision={handleDecision} />
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <SectionHeader title="Operational context" description="Plants and fleet within reach." />
              </CardHeader>
              <CardContent className="space-y-4">
                {data.plants.slice(0, 2).map((plant) => (
                  <PlantSnapshot key={plant.id} plant={plant} />
                ))}
                <Separator />
                {data.fleet.slice(0, 2).map((truck) => (
                  <FleetSnapshot key={truck.id} truck={truck} />
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
