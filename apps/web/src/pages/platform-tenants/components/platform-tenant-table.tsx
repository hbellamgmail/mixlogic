import { MoreHorizontal } from "lucide-react";

import type { PlatformTenantSummaryViewModel } from "@dcop/types";

import { PlatformTenantStatusBadge } from "@/components/platform-tenant-status-badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface PlatformTenantTableProps {
  tenants: PlatformTenantSummaryViewModel[];
  onOpenTenant: (tenantId: string) => void;
  onCopyLoginUrl: () => void;
  onReinviteOwner: (tenantId: string) => void;
  onUpdateStatus: (tenantId: string, action: "suspend" | "reactivate") => void;
}

export function PlatformTenantTable({
  tenants,
  onOpenTenant,
  onCopyLoginUrl,
  onReinviteOwner,
  onUpdateStatus,
}: PlatformTenantTableProps) {
  if (tenants.length === 0) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center">
        <h3 className="text-base font-semibold">No tenants yet</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          Create your first tenant to seed roles and prepare the owner invite.
        </p>
      </div>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Tenant</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Owner</TableHead>
          <TableHead>Onboarding</TableHead>
          <TableHead>Members</TableHead>
          <TableHead>Created</TableHead>
          <TableHead>Updated</TableHead>
          <TableHead className="w-[56px]" />
        </TableRow>
      </TableHeader>
      <TableBody>
        {tenants.map((tenant) => (
          <TableRow key={tenant.tenantId}>
            <TableCell>
              <div className="space-y-1">
                <p className="font-medium">{tenant.name}</p>
                <p className="text-xs text-muted-foreground">{tenant.slug}</p>
              </div>
            </TableCell>
            <TableCell>
              <PlatformTenantStatusBadge label={tenant.statusLabel} tone={tenant.statusTone} />
            </TableCell>
            <TableCell>
              <div className="space-y-1">
                <p className="text-sm">{tenant.ownerLabel}</p>
                <PlatformTenantStatusBadge label={tenant.ownerStatusLabel} tone={tenant.ownerStatusTone} />
              </div>
            </TableCell>
            <TableCell>
              <div className="space-y-1">
                <PlatformTenantStatusBadge label={tenant.onboardingLabel} tone={tenant.onboardingTone} />
                {tenant.attentionReason && (
                  <p className="max-w-[240px] text-xs text-muted-foreground">{tenant.attentionReason}</p>
                )}
              </div>
            </TableCell>
            <TableCell className="text-sm text-muted-foreground">{tenant.memberCount}</TableCell>
            <TableCell className="text-sm text-muted-foreground">{tenant.createdAtLabel}</TableCell>
            <TableCell className="text-sm text-muted-foreground">{tenant.updatedAtLabel}</TableCell>
            <TableCell className="text-right">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label={`Open actions for ${tenant.name}`}>
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => onOpenTenant(tenant.tenantId)}>
                    Open
                  </DropdownMenuItem>
                  {tenant.ownerInvitePending && (
                    <DropdownMenuItem onSelect={onCopyLoginUrl}>
                      Copy Login URL
                    </DropdownMenuItem>
                  )}
                  {tenant.owner && (
                    <DropdownMenuItem onSelect={() => onReinviteOwner(tenant.tenantId)}>
                      Re-invite Owner
                    </DropdownMenuItem>
                  )}
                  {tenant.status === "suspended" ? (
                    <DropdownMenuItem onSelect={() => onUpdateStatus(tenant.tenantId, "reactivate")}>
                      Reactivate
                    </DropdownMenuItem>
                  ) : (
                    <DropdownMenuItem onSelect={() => onUpdateStatus(tenant.tenantId, "suspend")}>
                      Suspend
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
