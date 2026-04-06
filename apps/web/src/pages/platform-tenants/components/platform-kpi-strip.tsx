import type { PlatformTenantSummaryViewModel } from "@dcop/types";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface PlatformKpiStripProps {
  tenants: PlatformTenantSummaryViewModel[];
}

export function PlatformKpiStrip({ tenants }: PlatformKpiStripProps) {
  const pendingSetup = tenants.filter((tenant) => tenant.status === "pending_setup").length;
  const trialing = tenants.filter((tenant) => tenant.status === "trialing").length;
  const needsOwnerAction = tenants.filter((tenant) => tenant.needsOwnerAction).length;
  const suspended = tenants.filter((tenant) => tenant.status === "suspended").length;

  const metrics = [
    { label: "Pending Setup", value: pendingSetup, helper: "New tenants awaiting setup" },
    { label: "Trialing", value: trialing, helper: "Tenants currently in trial" },
    { label: "Needs Owner Action", value: needsOwnerAction, helper: "Owner invite or access needs attention" },
    { label: "Suspended", value: suspended, helper: "Tenants currently paused" },
  ];

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
      {metrics.map((metric) => (
        <Card key={metric.label}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">{metric.label}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold tracking-tight">{metric.value}</p>
            <p className="mt-1 text-xs text-muted-foreground">{metric.helper}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
