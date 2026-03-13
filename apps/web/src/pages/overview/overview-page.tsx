import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

import { AppShell } from "@/components/app-shell";
import {
  ActivityFeed,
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

import { AtRiskJobCard } from "./components/at-risk-job-card";
import { QuickLinksPanel } from "./components/quick-links-panel";

export function OverviewPage() {
  const data = useMockData();
  const { pendingInbox, handleDecision } = useCopilotDecisions(data.suggestions);

  const atRiskJobs = data.jobs.filter((j) => j.priority === "danger" || j.priority === "warning");

  return (
    <AppShell
      activeNav="overview"
      dateLabel={data.dateLabel}
      description="Exception-first view of today's operations. Focus on what needs a decision."
      pendingApprovals={pendingInbox.length}
      tenantName={data.tenant.name}
      title="Overview"
      workspaceName={data.tenant.workspace}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap gap-3">
          <Button asChild>
            <Link to="/dispatch">
              Open dispatch
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/copilot">Review copilot inbox</Link>
          </Button>
        </div>

        <MetricGrid metrics={data.overviewMetrics} />

        <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
          <Card>
            <CardHeader>
              <SectionHeader
                title="At risk today"
                description="Jobs that need a real decision, not every piece of live operational data."
              />
            </CardHeader>
            <CardContent className="space-y-4">
              {atRiskJobs.map((job) => (
                <AtRiskJobCard key={job.id} job={job} />
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <SectionHeader
                title="Copilot recommendations"
                description="AI appears as a strong product capability inside the workflow."
              />
            </CardHeader>
            <CardContent className="space-y-4">
              {pendingInbox.slice(0, 2).map((item) => (
                <RecommendationCard key={item.id} item={item} onDecision={handleDecision} />
              ))}
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 xl:grid-cols-[0.95fr_0.95fr_1.1fr]">
          <Card>
            <CardHeader>
              <SectionHeader title="Recent activity" description="Operational events at a glance." />
            </CardHeader>
            <CardContent>
              <ActivityFeed activity={data.activity} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <SectionHeader title="Plant and fleet snapshot" description="Support context for the overview." />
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

          <Card>
            <CardHeader>
              <SectionHeader title="Quick links" description="Common next steps." />
            </CardHeader>
            <CardContent>
              <QuickLinksPanel links={data.quickLinks} />
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
