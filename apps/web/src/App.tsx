import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowRight,
  Radar,
} from "lucide-react";
import { Link, Navigate, Route, Routes, useParams } from "react-router-dom";

import { AppShell } from "@/components/app-shell";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type {
  ActivityItem,
  CopilotDecision,
  CopilotInboxItem,
  FleetSummary,
  JobListItem,
  MetricCard,
  PlantSummary,
  ScenarioId,
  Tone,
  WorkspaceScenario,
} from "@/mocks/workspace";
import { getWorkspaceScenario, scenarioOptions } from "@/mocks/workspace";

interface DecisionRecord {
  itemId: string;
  action: CopilotDecision;
  timestamp: string;
}

type DecisionsByScenario = Record<ScenarioId, DecisionRecord[]>;

const initialDecisions: DecisionsByScenario = {
  healthy: [],
  atRisk: [],
  copilotHeavy: [],
};

function toneToBadgeVariant(tone: Tone) {
  if (tone === "danger") {
    return "danger";
  }

  if (tone === "warning") {
    return "warning";
  }

  if (tone === "success") {
    return "success";
  }

  if (tone === "info") {
    return "info";
  }

  return "secondary";
}

function loadStatusTone(status: JobListItem["loads"][number]["status"]): Tone {
  if (status === "watch") {
    return "warning";
  }

  if (status === "en-route" || status === "loading") {
    return "info";
  }

  return "neutral";
}

function formatDecision(action: CopilotDecision) {
  if (action === "approve") {
    return "Approved";
  }

  if (action === "edit") {
    return "Marked for edit";
  }

  return "Dismissed";
}

function useWorkspaceDemo() {
  const [scenario, setScenario] = useState<ScenarioId>("atRisk");
  const [decisionsByScenario, setDecisionsByScenario] = useState<DecisionsByScenario>(initialDecisions);

  const workspace = getWorkspaceScenario(scenario);
  const decisions = decisionsByScenario[scenario];

  const pendingInbox = workspace.copilotInbox.filter(
    (item) => !decisions.some((decision) => decision.itemId === item.id),
  );
  const resolvedInbox = decisions
    .map((decision) => {
      const item = workspace.copilotInbox.find((entry) => entry.id === decision.itemId);

      if (!item) {
        return null;
      }

      return {
        ...decision,
        item,
      };
    })
    .filter((entry): entry is DecisionRecord & { item: CopilotInboxItem } => Boolean(entry));

  function handleDecision(itemId: string, action: CopilotDecision) {
    setDecisionsByScenario((current) => {
      const currentScenarioDecisions = current[scenario];

      if (currentScenarioDecisions.some((decision) => decision.itemId === itemId)) {
        return current;
      }

      return {
        ...current,
        [scenario]: [
          {
            itemId,
            action,
            timestamp: "Just now",
          },
          ...currentScenarioDecisions,
        ],
      };
    });
  }

  return {
    pendingInbox,
    resolvedInbox,
    scenario,
    setScenario,
    workspace,
    handleDecision,
  };
}

function MetricGrid({ metrics }: { metrics: MetricCard[] }) {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {metrics.map((metric) => (
        <Card key={metric.label}>
          <CardHeader className="pb-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <CardDescription>{metric.label}</CardDescription>
                <CardTitle className="mt-2 text-3xl">{metric.value}</CardTitle>
              </div>
              <Badge variant={toneToBadgeVariant(metric.tone)}>{metric.tone === "neutral" ? "stable" : metric.tone}</Badge>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-sm leading-6 text-muted-foreground">{metric.helper}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function JobStatus({ job }: { job: JobListItem }) {
  return <Badge variant={toneToBadgeVariant(job.priority)}>{job.stage}</Badge>;
}

function SectionHeader({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <h2 className="font-display text-xl font-semibold text-foreground">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      {action}
    </div>
  );
}

function RecommendationActions({
  itemId,
  onDecision,
}: {
  itemId: string;
  onDecision: (itemId: string, action: CopilotDecision) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button onClick={() => onDecision(itemId, "approve")} size="sm">
        Approve
      </Button>
      <Button onClick={() => onDecision(itemId, "edit")} size="sm" variant="outline">
        Edit
      </Button>
      <Button onClick={() => onDecision(itemId, "dismiss")} size="sm" variant="ghost">
        Dismiss
      </Button>
    </div>
  );
}

function RecommendationCard({
  item,
  onDecision,
}: {
  item: CopilotInboxItem;
  onDecision?: (itemId: string, action: CopilotDecision) => void;
}) {
  return (
    <Card>
      <CardHeader className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-muted-foreground">{item.category}</p>
            <CardTitle className="mt-2 text-xl">{item.title}</CardTitle>
            <CardDescription className="mt-2">Job {item.jobCode}</CardDescription>
          </div>
          <div className="flex flex-col items-end gap-2">
            <Badge variant={toneToBadgeVariant(item.priority)}>{item.priority}</Badge>
            <Badge variant="secondary">{item.confidence} confidence</Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <p className="text-sm font-medium text-foreground">Reason</p>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">{item.reason}</p>
        </div>
        <div>
          <p className="text-sm font-medium text-foreground">Impact</p>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">{item.impact}</p>
        </div>
        <div>
          <p className="text-sm font-medium text-foreground">Recommended action</p>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">{item.recommendedAction}</p>
        </div>
        {onDecision ? <RecommendationActions itemId={item.id} onDecision={onDecision} /> : null}
      </CardContent>
    </Card>
  );
}

function ActivityFeed({ activity }: { activity: ActivityItem[] }) {
  return (
    <div className="space-y-3">
      {activity.map((item) => (
        <div key={item.id} className="rounded-lg border bg-card px-4 py-3">
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm font-medium text-foreground">{item.title}</p>
            <span className="text-xs text-muted-foreground">{item.time}</span>
          </div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.detail}</p>
        </div>
      ))}
    </div>
  );
}

function PlantSnapshot({ plant }: { plant: PlantSummary }) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-foreground">{plant.name}</p>
          <p className="mt-1 text-sm text-muted-foreground">{plant.throughput}</p>
        </div>
        <Badge variant={toneToBadgeVariant(plant.status)}>{plant.queue}</Badge>
      </div>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">{plant.note}</p>
    </div>
  );
}

function FleetSnapshot({ truck }: { truck: FleetSummary }) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-foreground">{truck.truckName}</p>
          <p className="mt-1 text-sm text-muted-foreground">{truck.driverName}</p>
        </div>
        <Badge variant={toneToBadgeVariant(truck.status)}>{truck.assignedJob}</Badge>
      </div>
      <p className="mt-3 text-sm text-foreground">{truck.location}</p>
      <p className="mt-1 text-sm text-muted-foreground">{truck.nextStop}</p>
    </div>
  );
}

function OverviewPage({
  onDecision,
  pendingInbox,
  scenario,
  setScenario,
  workspace,
}: {
  onDecision: (itemId: string, action: CopilotDecision) => void;
  pendingInbox: CopilotInboxItem[];
  scenario: ScenarioId;
  setScenario: (scenario: ScenarioId) => void;
  workspace: WorkspaceScenario;
}) {
  const overview = workspace.overview;

  return (
    <AppShell
      activeNav="overview"
      dateLabel={workspace.dateLabel}
      description={overview.subtitle}
      environmentLabel="Mock mode"
      onScenarioChange={setScenario}
      pendingApprovals={pendingInbox.length}
      scenario={scenario}
      scenarioOptions={scenarioOptions}
      tenantName={workspace.tenantName}
      title={overview.title}
      workspaceName={workspace.workspaceName}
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

        <MetricGrid metrics={overview.metrics} />

        <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
          <Card>
            <CardHeader>
              <SectionHeader
                title="At risk today"
                description="Focus the overview on jobs that need a real decision, not every piece of live operational data."
              />
            </CardHeader>
            <CardContent className="space-y-4">
              {overview.atRiskJobs.map((job) => (
                <div key={job.id} className="rounded-lg border bg-muted/20 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium text-foreground">{job.code}</p>
                        <JobStatus job={job} />
                      </div>
                      <p className="mt-2 font-medium text-foreground">{job.site}</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {job.customer} · {job.mixName}
                      </p>
                    </div>
                    <div className="text-right text-sm text-muted-foreground">
                      <p>{job.window}</p>
                      <p className="mt-1">{job.plantName}</p>
                    </div>
                  </div>
                  <p className="mt-4 text-sm leading-6 text-muted-foreground">{job.aiSummary}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <SectionHeader
                title="Copilot recommendations"
                description="AI appears as a strong product capability inside the workflow, not as the entire interface."
              />
            </CardHeader>
            <CardContent className="space-y-4">
              {pendingInbox.slice(0, 2).map((item) => (
                <RecommendationCard key={item.id} item={item} onDecision={onDecision} />
              ))}
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 xl:grid-cols-[0.95fr_0.95fr_1.1fr]">
          <Card>
            <CardHeader>
              <SectionHeader title="Recent activity" description="Operational events and workflow changes remain readable at a glance." />
            </CardHeader>
            <CardContent>
              <ActivityFeed activity={overview.activity} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <SectionHeader title="Plant and fleet snapshot" description="Support context belongs on the overview, but it should not dominate the page." />
            </CardHeader>
            <CardContent className="space-y-4">
              {workspace.plants.slice(0, 2).map((plant) => (
                <PlantSnapshot key={plant.id} plant={plant} />
              ))}
              <Separator />
              {workspace.fleet.slice(0, 2).map((truck) => (
                <FleetSnapshot key={truck.id} truck={truck} />
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <SectionHeader title="Quick links" description="These are the most common next steps for an authenticated user." />
            </CardHeader>
            <CardContent className="space-y-3">
              {overview.quickLinks.map((link) => (
                <Link
                  key={link.id}
                  className="block rounded-lg border bg-card p-4 transition-colors hover:bg-muted/40"
                  to={link.href}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium text-foreground">{link.label}</p>
                      <p className="mt-1 text-sm leading-6 text-muted-foreground">{link.description}</p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  </div>
                </Link>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}

function DispatchPage({
  onDecision,
  pendingInbox,
  scenario,
  setScenario,
  workspace,
}: {
  onDecision: (itemId: string, action: CopilotDecision) => void;
  pendingInbox: CopilotInboxItem[];
  scenario: ScenarioId;
  setScenario: (scenario: ScenarioId) => void;
  workspace: WorkspaceScenario;
}) {
  const [selectedJobId, setSelectedJobId] = useState(workspace.dispatch.jobs[0]?.id ?? "");

  useEffect(() => {
    setSelectedJobId(workspace.dispatch.jobs[0]?.id ?? "");
  }, [workspace.dispatch.jobs]);

  const selectedJob = workspace.dispatch.jobs.find((job) => job.id === selectedJobId) ?? workspace.dispatch.jobs[0];

  return (
    <AppShell
      activeNav="dispatch"
      dateLabel={workspace.dateLabel}
      description="Keep dispatch clean and productized: a real workflow page with tables, summaries, and inline AI support instead of a bespoke wallboard."
      environmentLabel="Mock mode"
      onScenarioChange={setScenario}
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
      scenario={scenario}
      scenarioOptions={scenarioOptions}
      tenantName={workspace.tenantName}
      title="Dispatch board"
      workspaceName={workspace.workspaceName}
    >
      <div className="space-y-6">
        <MetricGrid metrics={workspace.dispatch.metrics} />

        <div className="grid gap-6 xl:grid-cols-[1.4fr_0.9fr]">
          <Card>
            <CardHeader>
              <SectionHeader
                title="Active jobs"
                description="Jobs stay primary, with load detail nested underneath rather than spread across separate operational panels."
              />
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Job</TableHead>
                    <TableHead>Customer / site</TableHead>
                    <TableHead>Window</TableHead>
                    <TableHead>Plant</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>AI summary</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {workspace.dispatch.jobs.map((job) => (
                    <TableRow
                      key={job.id}
                      className="cursor-pointer"
                      data-state={job.id === selectedJobId ? "selected" : undefined}
                      onClick={() => setSelectedJobId(job.id)}
                    >
                      <TableCell className="table-row-soft">
                        <div>
                          <p className="font-medium text-foreground">{job.code}</p>
                          <p className="mt-1 text-sm text-muted-foreground">{job.mixName}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div>
                          <p className="font-medium text-foreground">{job.customer}</p>
                          <p className="mt-1 text-sm text-muted-foreground">{job.site}</p>
                        </div>
                      </TableCell>
                      <TableCell>{job.window}</TableCell>
                      <TableCell>{job.plantName}</TableCell>
                      <TableCell>
                        <JobStatus job={job} />
                      </TableCell>
                      <TableCell className="max-w-xs text-sm leading-6 text-muted-foreground">{job.aiSummary}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <SectionHeader title="Selected job" description="A focused detail panel keeps the table readable while preserving load-level context." />
              </CardHeader>
              <CardContent className="space-y-4">
                {selectedJob ? (
                  <>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-foreground">{selectedJob.code}</p>
                        <p className="mt-1 text-lg font-semibold text-foreground">{selectedJob.site}</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {selectedJob.customer} · {selectedJob.mixName}
                        </p>
                      </div>
                      <JobStatus job={selectedJob} />
                    </div>

                    <div className="rounded-lg border bg-muted/20 p-4">
                      <p className="text-sm font-medium text-foreground">Dispatcher note</p>
                      <p className="mt-2 text-sm leading-6 text-muted-foreground">{selectedJob.dispatcherNote}</p>
                    </div>

                    <div className="space-y-3">
                      <p className="text-sm font-medium text-foreground">Loads</p>
                      {selectedJob.loads.map((load) => (
                        <div key={load.id} className="rounded-lg border bg-card p-4">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <p className="text-sm font-medium text-foreground">{load.code}</p>
                              <p className="mt-1 text-sm text-muted-foreground">{load.truckName}</p>
                            </div>
                            <Badge variant={toneToBadgeVariant(loadStatusTone(load.status))}>{load.status}</Badge>
                          </div>
                          <p className="mt-3 text-sm text-muted-foreground">
                            Scheduled {load.scheduledAt} · Promise {load.promisedAt} · {load.quantityYd} yd
                          </p>
                        </div>
                      ))}
                    </div>
                  </>
                ) : null}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <SectionHeader title="Inline recommendations" description="AI stays visible in context without taking over the board." />
              </CardHeader>
              <CardContent className="space-y-4">
                {pendingInbox.slice(0, 2).map((item) => (
                  <RecommendationCard key={item.id} item={item} onDecision={onDecision} />
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <SectionHeader title="Operational context" description="Keep plants and fleet within reach, but secondary to the board." />
              </CardHeader>
              <CardContent className="space-y-4">
                {workspace.dispatch.plants.slice(0, 2).map((plant) => (
                  <PlantSnapshot key={plant.id} plant={plant} />
                ))}
                <Separator />
                {workspace.dispatch.fleet.slice(0, 2).map((truck) => (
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

function CopilotPage({
  onDecision,
  pendingInbox,
  resolvedInbox,
  scenario,
  setScenario,
  workspace,
}: {
  onDecision: (itemId: string, action: CopilotDecision) => void;
  pendingInbox: CopilotInboxItem[];
  resolvedInbox: Array<DecisionRecord & { item: CopilotInboxItem }>;
  scenario: ScenarioId;
  setScenario: (scenario: ScenarioId) => void;
  workspace: WorkspaceScenario;
}) {
  return (
    <AppShell
      activeNav="copilot"
      dateLabel={workspace.dateLabel}
      description="The copilot inbox is the canonical AI surface. Recommendations remain legible, accountable, and easy to override."
      environmentLabel="Mock mode"
      onScenarioChange={setScenario}
      pageActions={
        <Button asChild>
          <Link to="/dispatch">Return to dispatch</Link>
        </Button>
      }
      pendingApprovals={pendingInbox.length}
      scenario={scenario}
      scenarioOptions={scenarioOptions}
      tenantName={workspace.tenantName}
      title="Copilot inbox"
      workspaceName={workspace.workspaceName}
    >
      <div className="space-y-6">
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader className="pb-3">
              <CardDescription>Pending recommendations</CardDescription>
              <CardTitle>{pendingInbox.length}</CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardDescription>Resolved today</CardDescription>
              <CardTitle>{resolvedInbox.length}</CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardDescription>Human gate</CardDescription>
              <CardTitle>Required</CardTitle>
            </CardHeader>
          </Card>
        </div>

        <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
          <Card>
            <CardHeader>
              <SectionHeader title="Pending review" description="The inbox stays decision-oriented: reason, impact, action, confidence." />
            </CardHeader>
            <CardContent className="space-y-4">
              {pendingInbox.length === 0 ? (
                <div className="rounded-lg border border-dashed p-8 text-center">
                  <p className="text-sm font-medium text-foreground">No pending recommendations</p>
                  <p className="mt-2 text-sm text-muted-foreground">This scenario is currently clear of AI approvals.</p>
                </div>
              ) : (
                pendingInbox.map((item) => <RecommendationCard key={item.id} item={item} onDecision={onDecision} />)
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <SectionHeader title="Decision history" description="Keep a visible record of what the operator approved, edited, or dismissed." />
            </CardHeader>
            <CardContent className="space-y-4">
              {resolvedInbox.length === 0 ? (
                <div className="rounded-lg border border-dashed p-8 text-center">
                  <p className="text-sm font-medium text-foreground">No decisions yet</p>
                  <p className="mt-2 text-sm text-muted-foreground">Approve or dismiss an item to populate the audit trail.</p>
                </div>
              ) : (
                resolvedInbox.map((entry) => (
                  <div key={`${entry.itemId}-${entry.action}`} className="rounded-lg border bg-card p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-foreground">{entry.item.title}</p>
                        <p className="mt-1 text-sm text-muted-foreground">{entry.timestamp}</p>
                      </div>
                      <Badge variant="secondary">{formatDecision(entry.action)}</Badge>
                    </div>
                    <p className="mt-3 text-sm leading-6 text-muted-foreground">{entry.item.recommendedAction}</p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}

function JobsPage({
  pendingInbox,
  scenario,
  setScenario,
  workspace,
}: {
  pendingInbox: CopilotInboxItem[];
  scenario: ScenarioId;
  setScenario: (scenario: ScenarioId) => void;
  workspace: WorkspaceScenario;
}) {
  const [selectedJobId, setSelectedJobId] = useState(workspace.jobs[0]?.id ?? "");

  useEffect(() => {
    setSelectedJobId(workspace.jobs[0]?.id ?? "");
  }, [workspace.jobs]);

  const selectedJob = workspace.jobs.find((job) => job.id === selectedJobId) ?? workspace.jobs[0];

  return (
    <AppShell
      activeNav="jobs"
      dateLabel={workspace.dateLabel}
      description="Jobs remain the primary business object for the authenticated product. This page ties customer context, mixes, load plans, and AI notes together."
      environmentLabel="Mock mode"
      onScenarioChange={setScenario}
      pendingApprovals={pendingInbox.length}
      scenario={scenario}
      scenarioOptions={scenarioOptions}
      tenantName={workspace.tenantName}
      title="Jobs"
      workspaceName={workspace.workspaceName}
    >
      <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <Card>
          <CardHeader>
            <SectionHeader title="Job register" description="A table-first view keeps this page grounded in the way operations users already think." />
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Job</TableHead>
                  <TableHead>Customer / site</TableHead>
                  <TableHead>Mix</TableHead>
                  <TableHead>Window</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {workspace.jobs.map((job) => (
                  <TableRow
                    key={job.id}
                    className="cursor-pointer"
                    data-state={job.id === selectedJobId ? "selected" : undefined}
                    onClick={() => setSelectedJobId(job.id)}
                  >
                    <TableCell>
                      <p className="font-medium text-foreground">{job.code}</p>
                    </TableCell>
                    <TableCell>
                      <p className="font-medium text-foreground">{job.customer}</p>
                      <p className="mt-1 text-sm text-muted-foreground">{job.site}</p>
                    </TableCell>
                    <TableCell>{job.mixName}</TableCell>
                    <TableCell>{job.window}</TableCell>
                    <TableCell>
                      <JobStatus job={job} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <SectionHeader title="Job detail" description="A selected job can expose operational depth without turning the list itself into a wall of cards." />
          </CardHeader>
          <CardContent className="space-y-4">
            {selectedJob ? (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-foreground">{selectedJob.code}</p>
                    <p className="mt-1 text-lg font-semibold text-foreground">{selectedJob.site}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{selectedJob.customer}</p>
                  </div>
                  <JobStatus job={selectedJob} />
                </div>
                <div className="rounded-lg border bg-muted/20 p-4">
                  <p className="text-sm font-medium text-foreground">AI summary</p>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{selectedJob.aiSummary}</p>
                </div>
                <div className="rounded-lg border bg-muted/20 p-4">
                  <p className="text-sm font-medium text-foreground">Dispatcher note</p>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{selectedJob.dispatcherNote}</p>
                </div>
                <div className="space-y-3">
                  <p className="text-sm font-medium text-foreground">Planned loads</p>
                  {selectedJob.loads.map((load) => (
                    <div key={load.id} className="rounded-lg border bg-card p-4">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-medium text-foreground">{load.code}</p>
                          <p className="mt-1 text-sm text-muted-foreground">{load.truckName}</p>
                        </div>
                        <Badge variant={toneToBadgeVariant(loadStatusTone(load.status))}>{load.status}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}

function PlantsPage({
  pendingInbox,
  scenario,
  setScenario,
  workspace,
}: {
  pendingInbox: CopilotInboxItem[];
  scenario: ScenarioId;
  setScenario: (scenario: ScenarioId) => void;
  workspace: WorkspaceScenario;
}) {
  return (
    <AppShell
      activeNav="plants"
      dateLabel={workspace.dateLabel}
      description="Plants stay lighter than the core pages, but the view still needs to feel coherent inside the SaaS shell."
      environmentLabel="Mock mode"
      onScenarioChange={setScenario}
      pendingApprovals={pendingInbox.length}
      scenario={scenario}
      scenarioOptions={scenarioOptions}
      tenantName={workspace.tenantName}
      title="Plants"
      workspaceName={workspace.workspaceName}
    >
      <div className="grid gap-6 xl:grid-cols-3">
        {workspace.plants.map((plant) => (
          <Card key={plant.id}>
            <CardHeader>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <CardTitle>{plant.name}</CardTitle>
                  <CardDescription className="mt-1">{plant.throughput}</CardDescription>
                </div>
                <Badge variant={toneToBadgeVariant(plant.status)}>{plant.queue}</Badge>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-6 text-muted-foreground">{plant.note}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </AppShell>
  );
}

function FleetPage({
  pendingInbox,
  scenario,
  setScenario,
  workspace,
}: {
  pendingInbox: CopilotInboxItem[];
  scenario: ScenarioId;
  setScenario: (scenario: ScenarioId) => void;
  workspace: WorkspaceScenario;
}) {
  return (
    <AppShell
      activeNav="fleet"
      dateLabel={workspace.dateLabel}
      description="Fleet should read like a clean operational module inside the product, not a separate internal tool."
      environmentLabel="Mock mode"
      onScenarioChange={setScenario}
      pendingApprovals={pendingInbox.length}
      scenario={scenario}
      scenarioOptions={scenarioOptions}
      tenantName={workspace.tenantName}
      title="Fleet"
      workspaceName={workspace.workspaceName}
    >
      <Card>
        <CardHeader>
          <SectionHeader title="Truck roster" description="A lighter, cleaner fleet page fits the current product pass." />
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Truck</TableHead>
                <TableHead>Driver</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Next stop</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {workspace.fleet.map((truck) => (
                <TableRow key={truck.id}>
                  <TableCell>{truck.truckName}</TableCell>
                  <TableCell>{truck.driverName}</TableCell>
                  <TableCell>{truck.location}</TableCell>
                  <TableCell>{truck.nextStop}</TableCell>
                  <TableCell>
                    <Badge variant={toneToBadgeVariant(truck.status)}>{truck.assignedJob}</Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </AppShell>
  );
}

function SettingsPage({
  pendingInbox,
  scenario,
  setScenario,
  workspace,
}: {
  pendingInbox: CopilotInboxItem[];
  scenario: ScenarioId;
  setScenario: (scenario: ScenarioId) => void;
  workspace: WorkspaceScenario;
}) {
  return (
    <AppShell
      activeNav="settings"
      dateLabel={workspace.dateLabel}
      description="Settings stays lightweight in this pass, but it should already look like part of a real authenticated SaaS product."
      environmentLabel="Mock mode"
      onScenarioChange={setScenario}
      pendingApprovals={pendingInbox.length}
      scenario={scenario}
      scenarioOptions={scenarioOptions}
      tenantName={workspace.tenantName}
      title="Settings"
      workspaceName={workspace.workspaceName}
    >
      <div className="grid gap-6 xl:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Workspace profile</CardTitle>
            <CardDescription>Tenant name, default yard, timezone, and operator-facing labels.</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm leading-6 text-muted-foreground">Placeholder for tenant profile and workspace-level configuration.</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Integrations</CardTitle>
            <CardDescription>Adapter credentials, plant system connections, and sync status.</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm leading-6 text-muted-foreground">Placeholder for adapter and integration management.</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Team access</CardTitle>
            <CardDescription>Roles, invite flow, and operator permissions.</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm leading-6 text-muted-foreground">Placeholder for user roles and permission controls.</p>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}

function TrackingPage() {
  const { trackingCode } = useParams();

  return (
    <div className="min-h-screen bg-background px-4 py-10">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          <Radar className="h-4 w-4" />
          Customer tracking preview
        </div>
        <Card>
          <CardHeader>
            <CardTitle className="text-3xl">Load {trackingCode ?? "unknown"}</CardTitle>
            <CardDescription>
              The public route stays intentionally lightweight and separate from the authenticated SaaS shell.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-lg border bg-muted/20 p-4">
                <p className="text-sm font-medium text-foreground">ETA</p>
                <p className="mt-2 text-2xl font-semibold text-foreground">10:03 AM</p>
                <p className="mt-1 text-sm text-muted-foreground">Truck 214 is on the way to Meadow Tower Core.</p>
              </div>
              <div className="rounded-lg border bg-muted/20 p-4">
                <p className="text-sm font-medium text-foreground">Driver</p>
                <div className="mt-3 flex items-center gap-3">
                  <Avatar>
                    <AvatarFallback>MO</AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="font-medium text-foreground">M. Ortega</p>
                    <p className="text-sm text-muted-foreground">Truck 214</p>
                  </div>
                </div>
              </div>
            </div>
            <Separator />
            <div className="flex flex-wrap gap-3">
              <Button asChild variant="outline">
                <Link to="/dispatch">Return to app</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export function App() {
  const { handleDecision, pendingInbox, resolvedInbox, scenario, setScenario, workspace } = useWorkspaceDemo();

  return (
    <Routes>
      <Route
        path="/"
        element={
          <OverviewPage
            onDecision={handleDecision}
            pendingInbox={pendingInbox}
            scenario={scenario}
            setScenario={setScenario}
            workspace={workspace}
          />
        }
      />
      <Route
        path="/dispatch"
        element={
          <DispatchPage
            onDecision={handleDecision}
            pendingInbox={pendingInbox}
            scenario={scenario}
            setScenario={setScenario}
            workspace={workspace}
          />
        }
      />
      <Route
        path="/copilot"
        element={
          <CopilotPage
            onDecision={handleDecision}
            pendingInbox={pendingInbox}
            resolvedInbox={resolvedInbox}
            scenario={scenario}
            setScenario={setScenario}
            workspace={workspace}
          />
        }
      />
      <Route
        path="/jobs"
        element={<JobsPage pendingInbox={pendingInbox} scenario={scenario} setScenario={setScenario} workspace={workspace} />}
      />
      <Route
        path="/plants"
        element={<PlantsPage pendingInbox={pendingInbox} scenario={scenario} setScenario={setScenario} workspace={workspace} />}
      />
      <Route
        path="/fleet"
        element={<FleetPage pendingInbox={pendingInbox} scenario={scenario} setScenario={setScenario} workspace={workspace} />}
      />
      <Route
        path="/settings"
        element={<SettingsPage pendingInbox={pendingInbox} scenario={scenario} setScenario={setScenario} workspace={workspace} />}
      />
      <Route path="/dispatcher" element={<Navigate replace to="/dispatch" />} />
      <Route path="/admin" element={<Navigate replace to="/settings" />} />
      <Route path="/gm" element={<Navigate replace to="/" />} />
      <Route path="/tracking" element={<Navigate replace to="/track/demo-load-4829" />} />
      <Route path="/track/:trackingCode" element={<TrackingPage />} />
    </Routes>
  );
}
