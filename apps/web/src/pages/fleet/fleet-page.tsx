import { AppShell } from "@/components/app-shell";
import { SectionHeader } from "@/components/shared";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toneToBadgeVariant } from "@/lib/tone";
import { useCopilotDecisions } from "@/hooks/use-copilot-decisions";
import { useMockData } from "@/hooks/use-mock-data";

export function FleetPage() {
  const data = useMockData();
  const { pendingInbox } = useCopilotDecisions(data.suggestions);

  return (
    <AppShell
      activeNav="fleet"
      dateLabel={data.dateLabel}
      description="Truck roster, driver assignments, and live positions."
      pendingApprovals={pendingInbox.length}
      tenantName={data.tenant.name}
      title="Fleet"
      workspaceName={data.tenant.workspace}
    >
      <Card>
        <CardHeader>
          <SectionHeader title="Truck roster" description="Fleet status at a glance." />
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Truck</TableHead>
                <TableHead>Driver</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>ETA</TableHead>
                <TableHead>Assignment</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.fleet.map((truck) => (
                <TableRow key={truck.id}>
                  <TableCell>{truck.name}</TableCell>
                  <TableCell>{truck.driverName}</TableCell>
                  <TableCell>{truck.locationLabel}</TableCell>
                  <TableCell>{truck.etaLabel ?? "—"}</TableCell>
                  <TableCell>
                    <Badge variant={toneToBadgeVariant(truck.tone)}>{truck.assignedJobCode}</Badge>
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
