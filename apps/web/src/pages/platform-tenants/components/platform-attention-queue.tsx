import { AlertTriangle, Copy, ExternalLink, RotateCcw } from "lucide-react";

import type { PlatformTenantSummaryViewModel } from "@dcop/types";

import { PlatformTenantStatusBadge } from "@/components/platform-tenant-status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface PlatformAttentionQueueProps {
  tenants: PlatformTenantSummaryViewModel[];
  onOpenTenant: (tenantId: string) => void;
  onCopyLoginUrl: () => void;
  onReinviteOwner: (tenantId: string) => void;
}

export function PlatformAttentionQueue({
  tenants,
  onOpenTenant,
  onCopyLoginUrl,
  onReinviteOwner,
}: PlatformAttentionQueueProps) {
  const attentionTenants = tenants
    .filter((tenant) => tenant.attentionReason)
    .slice(0, 4);

  if (attentionTenants.length === 0) {
    return null;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <AlertTriangle className="h-4 w-4 text-warning" />
          Attention Queue
        </CardTitle>
        <CardDescription>
          These tenants need owner recovery or onboarding follow-up now.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3 lg:grid-cols-2">
        {attentionTenants.map((tenant) => (
          <div key={tenant.tenantId} className="rounded-lg border bg-card p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-medium">{tenant.name}</p>
                <p className="text-sm text-muted-foreground">{tenant.ownerLabel}</p>
              </div>
              <PlatformTenantStatusBadge label={tenant.statusLabel} tone={tenant.statusTone} />
            </div>
            <p className="mt-3 text-sm text-muted-foreground">{tenant.attentionReason}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => onOpenTenant(tenant.tenantId)}>
                <ExternalLink className="h-4 w-4" />
                Open
              </Button>
              {tenant.ownerInvitePending && (
                <Button type="button" variant="outline" size="sm" onClick={onCopyLoginUrl}>
                  <Copy className="h-4 w-4" />
                  Copy Login URL
                </Button>
              )}
              {tenant.owner && (
                <Button type="button" variant="outline" size="sm" onClick={() => onReinviteOwner(tenant.tenantId)}>
                  <RotateCcw className="h-4 w-4" />
                  Re-invite Owner
                </Button>
              )}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
