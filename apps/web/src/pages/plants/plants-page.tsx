import { AppShell } from "@/components/app-shell";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toneToBadgeVariant } from "@/lib/tone";
import { useCopilotDecisions } from "@/hooks/use-copilot-decisions";
import { useMockData } from "@/hooks/use-mock-data";

export function PlantsPage() {
  const data = useMockData();
  const { pendingInbox } = useCopilotDecisions(data.suggestions);

  return (
    <AppShell
      activeNav="plants"
      dateLabel={data.dateLabel}
      description="Plant status, throughput, and queue conditions."
      pendingApprovals={pendingInbox.length}
      tenantName={data.tenant.name}
      title="Plants"
      workspaceName={data.tenant.workspace}
    >
      <div className="grid gap-6 xl:grid-cols-3">
        {data.plants.map((plant) => (
          <Card key={plant.id}>
            <CardHeader>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <CardTitle>{plant.name}</CardTitle>
                  <CardDescription className="mt-1">{plant.throughputLabel}</CardDescription>
                </div>
                <Badge variant={toneToBadgeVariant(plant.tone)}>{plant.queueLabel}</Badge>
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
