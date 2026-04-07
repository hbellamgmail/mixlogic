import { MoreHorizontal } from "lucide-react";
import { Link } from "react-router-dom";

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
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Tenant</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="hidden md:table-cell">Owner</TableHead>
          <TableHead>Onboarding</TableHead>
          <TableHead className="hidden lg:table-cell text-right">Members</TableHead>
          <TableHead className="hidden lg:table-cell">Created</TableHead>
          <TableHead className="hidden xl:table-cell">Updated</TableHead>
          <TableHead className="w-[56px]" />
        </TableRow>
      </TableHeader>
      <TableBody>
        {tenants.map((tenant) => (
          <TableRow key={tenant.tenantId}>
            <TableCell>
              <div className="space-y-1">
                <Link
                  to={`/platform/tenants/${tenant.tenantId}`}
                  className="font-medium hover:underline"
                >
                  {tenant.name}
                </Link>
                <p className="text-xs text-muted-foreground">{tenant.slug}</p>
              </div>
            </TableCell>
            <TableCell>
              <PlatformTenantStatusBadge label={tenant.statusLabel} tone={tenant.statusTone} />
            </TableCell>
            <TableCell className="hidden md:table-cell">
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
            <TableCell className="hidden lg:table-cell text-right text-sm text-muted-foreground">{tenant.memberCount}</TableCell>
            <TableCell className="hidden lg:table-cell text-sm text-muted-foreground">{tenant.createdAtLabel}</TableCell>
            <TableCell className="hidden xl:table-cell text-sm text-muted-foreground">{tenant.updatedAtLabel}</TableCell>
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
