import { AppShell } from "@/components/app-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useCopilotDecisions } from "@/hooks/use-copilot-decisions";
import { useMockData } from "@/hooks/use-mock-data";

export function SettingsPage() {
  const data = useMockData();
  const { pendingInbox } = useCopilotDecisions(data.suggestions);

  return (
    <AppShell
      activeNav="settings"
      dateLabel={data.dateLabel}
      description="Workspace configuration, integrations, and team access."
      pendingApprovals={pendingInbox.length}
      tenantName={data.tenant.name}
      title="Settings"
      workspaceName={data.tenant.workspace}
    >
      <div className="grid gap-6 xl:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Workspace profile</CardTitle>
            <CardDescription>Tenant name, default yard, timezone, and operator-facing labels.</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm leading-6 text-muted-foreground">
              Placeholder for tenant profile and workspace-level configuration.
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Integrations</CardTitle>
            <CardDescription>Adapter credentials, plant system connections, and sync status.</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm leading-6 text-muted-foreground">
              Placeholder for adapter and integration management.
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Team access</CardTitle>
            <CardDescription>Roles, invite flow, and operator permissions.</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm leading-6 text-muted-foreground">
              Placeholder for user roles and permission controls.
            </p>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
