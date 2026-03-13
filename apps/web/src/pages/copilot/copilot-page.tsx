import { Link } from "react-router-dom";

import { AppShell } from "@/components/app-shell";
import { RecommendationCard, SectionHeader } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useCopilotDecisions } from "@/hooks/use-copilot-decisions";
import { useMockData } from "@/hooks/use-mock-data";

import { DecisionHistory } from "./components/decision-history";

export function CopilotPage() {
  const data = useMockData();
  const { pendingInbox, resolvedInbox, handleDecision } = useCopilotDecisions(data.suggestions);

  return (
    <AppShell
      activeNav="copilot"
      dateLabel={data.dateLabel}
      description="Recommendations remain legible, accountable, and easy to override."
      pageActions={
        <Button asChild>
          <Link to="/dispatch">Return to dispatch</Link>
        </Button>
      }
      pendingApprovals={pendingInbox.length}
      tenantName={data.tenant.name}
      title="Copilot inbox"
      workspaceName={data.tenant.workspace}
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
              <SectionHeader title="Pending review" description="Reason, impact, action, confidence." />
            </CardHeader>
            <CardContent className="space-y-4">
              {pendingInbox.length === 0 ? (
                <div className="rounded-lg border border-dashed p-8 text-center">
                  <p className="text-sm font-medium text-foreground">No pending recommendations</p>
                  <p className="mt-2 text-sm text-muted-foreground">All AI approvals have been resolved.</p>
                </div>
              ) : (
                pendingInbox.map((item) => (
                  <RecommendationCard key={item.id} item={item} onDecision={handleDecision} />
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <SectionHeader title="Decision history" description="Visible record of operator decisions." />
            </CardHeader>
            <CardContent>
              <DecisionHistory entries={resolvedInbox} />
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
