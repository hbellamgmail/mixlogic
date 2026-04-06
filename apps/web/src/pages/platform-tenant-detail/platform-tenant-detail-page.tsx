import { useMemo } from "react";
import { Copy, RotateCcw } from "lucide-react";
import { useParams } from "react-router-dom";
import { toast } from "sonner";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PlatformShell } from "@/components/platform-shell";
import { PlatformTenantStatusBadge } from "@/components/platform-tenant-status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { usePlatformTenantDetail, usePlatformTenants } from "@/hooks/use-platform-tenants";
import { capitalize, formatTimestamp } from "@/lib/format";
import { formatMutationError } from "@/lib/form-utils";

const onboardingSteps = [
  { id: "company_info", label: "Company Info" },
  { id: "plants_setup", label: "Plants Setup" },
  { id: "integration_connect", label: "Integration Connect" },
  { id: "invite_team", label: "Invite Team" },
  { id: "completed", label: "Completed" },
];

function getLoginUrl() {
  return typeof window === "undefined"
    ? "/auth/login"
    : `${window.location.origin}/auth/login`;
}

export function PlatformTenantDetailPage() {
  const { tenantId } = useParams<{ tenantId: string }>();
  const { tenant, isLoading, error } = usePlatformTenantDetail(tenantId ?? null);
  const { updateTenantStatus, reinviteOwner } = usePlatformTenants();

  const onboardingTimeline = useMemo(() => {
    if (!tenant) {
      return [];
    }

    const currentIndex = tenant.tenant.onboardingStep
      ? onboardingSteps.findIndex((step) => step.id === tenant.tenant.onboardingStep)
      : 0;
    const completed = tenant.onboardingState === "completed";

    return onboardingSteps.map((step, index) => {
      let state: "complete" | "current" | "upcoming" = "upcoming";
      if (completed || index < currentIndex) {
        state = "complete";
      } else if (index === currentIndex) {
        state = "current";
      }

      return { ...step, state };
    });
  }, [tenant]);

  async function copyLoginUrl() {
    await navigator.clipboard.writeText(getLoginUrl());
    toast.success("Login URL copied.");
  }

  async function handleReinviteOwner() {
    if (!tenantId) return;
    try {
      await reinviteOwner(tenantId);
      toast.success("Owner invite reopened.");
    } catch (error) {
      toast.error("Couldn't re-invite the owner.", {
        description: formatMutationError(error),
      });
    }
  }

  async function handleUpdateStatus(action: "suspend" | "reactivate") {
    if (!tenantId) return;
    try {
      await updateTenantStatus({ tenantId, action });
      toast.success(action === "suspend" ? "Tenant suspended." : "Tenant reactivated.");
    } catch (error) {
      toast.error("Couldn't update tenant status.", {
        description: formatMutationError(error),
      });
    }
  }

  return (
    <PlatformShell>
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading tenant...</p>
      ) : error ? (
        <p className="text-sm text-destructive">Failed to load tenant: {error.message}</p>
      ) : !tenant ? (
        <p className="text-sm text-muted-foreground">Tenant not found.</p>
      ) : (
        <>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <h1 className="text-xl font-semibold tracking-tight">{tenant.tenant.name}</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {tenant.tenant.slug} · {tenant.tenant.timezone}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <PlatformTenantStatusBadge label={tenant.statusLabel} tone={tenant.statusTone} />
              {tenant.owner && (
                <Button type="button" variant="outline" onClick={() => void copyLoginUrl()}>
                  <Copy className="h-4 w-4" />
                  Copy Login URL
                </Button>
              )}
              {tenant.owner && (
                <Button type="button" variant="outline" onClick={() => void handleReinviteOwner()}>
                  <RotateCcw className="h-4 w-4" />
                  Re-invite Owner
                </Button>
              )}
              {tenant.tenant.status === "suspended" ? (
                <Button type="button" onClick={() => void handleUpdateStatus("reactivate")}>
                  Reactivate Tenant
                </Button>
              ) : (
                <Button type="button" variant="outline" onClick={() => void handleUpdateStatus("suspend")}>
                  Suspend Tenant
                </Button>
              )}
            </div>
          </div>

          <Tabs defaultValue="overview">
            <TabsList>
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="owner">Owner Access</TabsTrigger>
              <TabsTrigger value="onboarding">Onboarding</TabsTrigger>
              <TabsTrigger value="people">People</TabsTrigger>
              <TabsTrigger value="audit">Audit</TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="space-y-4">
              <div className="grid gap-4 lg:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle>Tenant Summary</CardTitle>
                    <CardDescription>
                      Lifecycle, plan, and tenant metadata.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Status</p>
                      <p className="mt-1 text-sm">{tenant.statusLabel}</p>
                    </div>
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Plan</p>
                      <p className="mt-1 text-sm">{capitalize(tenant.tenant.planTier)}</p>
                    </div>
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Members</p>
                      <p className="mt-1 text-sm">{tenant.memberCount}</p>
                    </div>
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Onboarding</p>
                      <p className="mt-1 text-sm">{tenant.onboardingLabel}</p>
                    </div>
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Created</p>
                      <p className="mt-1 text-sm">{tenant.createdAtLabel}</p>
                    </div>
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Updated</p>
                      <p className="mt-1 text-sm">{tenant.updatedAtLabel}</p>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Health Summary</CardTitle>
                    <CardDescription>
                      High-level status for owner access and onboarding.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="rounded-lg border bg-card p-3">
                      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Owner Access</p>
                      <div className="mt-2 flex items-center justify-between gap-3">
                        <p className="text-sm">{tenant.owner ? `${tenant.owner.name} (${tenant.owner.email})` : "No owner assigned"}</p>
                        <PlatformTenantStatusBadge label={tenant.ownerStatusLabel} tone={tenant.ownerStatusTone} />
                      </div>
                    </div>
                    <div className="rounded-lg border bg-card p-3">
                      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Attention</p>
                      <p className="mt-2 text-sm text-muted-foreground">
                        {tenant.attentionReason ?? "No immediate action required."}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="owner" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Owner Access</CardTitle>
                  <CardDescription>
                    Recover first-owner access and manually share the login URL when needed.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {tenant.owner ? (
                    <>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Owner</p>
                          <p className="mt-1 text-sm">{tenant.owner.name}</p>
                          <p className="text-sm text-muted-foreground">{tenant.owner.email}</p>
                        </div>
                        <div>
                          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Membership</p>
                          <div className="mt-1">
                            <PlatformTenantStatusBadge label={tenant.ownerStatusLabel} tone={tenant.ownerStatusTone} />
                          </div>
                        </div>
                        <div>
                          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Invited</p>
                          <p className="mt-1 text-sm">{formatTimestamp(tenant.owner.invitedAt, tenant.tenant.timezone)}</p>
                        </div>
                        <div>
                          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Accepted</p>
                          <p className="mt-1 text-sm">
                            {tenant.owner.acceptedAt ? formatTimestamp(tenant.owner.acceptedAt, tenant.tenant.timezone) : "Not yet"}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <Button type="button" variant="outline" onClick={() => void copyLoginUrl()}>
                          <Copy className="h-4 w-4" />
                          Copy Login URL
                        </Button>
                        <Button type="button" variant="outline" onClick={() => void handleReinviteOwner()}>
                          <RotateCcw className="h-4 w-4" />
                          Re-invite Owner
                        </Button>
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      No owner membership is assigned for this tenant yet.
                    </p>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="onboarding" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Onboarding Timeline</CardTitle>
                  <CardDescription>
                    Track where the tenant is in the initial setup flow.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {onboardingTimeline.map((step) => (
                    <div key={step.id} className="flex items-center justify-between rounded-lg border bg-card p-3">
                      <div>
                        <p className="font-medium">{step.label}</p>
                        <p className="text-sm text-muted-foreground">{step.id.replace(/_/g, " ")}</p>
                      </div>
                      <PlatformTenantStatusBadge
                        label={step.state === "complete" ? "Complete" : step.state === "current" ? "Current" : "Upcoming"}
                        tone={step.state === "complete" ? "success" : step.state === "current" ? "info" : "neutral"}
                      />
                    </div>
                  ))}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="people" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>People</CardTitle>
                  <CardDescription>
                    Read-only tenant membership visibility for support and onboarding follow-up.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Person</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Roles</TableHead>
                        <TableHead>Plant Access</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {tenant.members.map((member) => (
                        <TableRow key={member.membershipId}>
                          <TableCell>
                            <div className="space-y-1">
                              <p className="font-medium">{member.name}</p>
                              <p className="text-xs text-muted-foreground">{member.email}</p>
                            </div>
                          </TableCell>
                          <TableCell>
                            <PlatformTenantStatusBadge
                              label={capitalize(member.status)}
                              tone={member.status === "active" ? "success" : member.status === "pending" ? "warning" : member.status === "suspended" ? "warning" : "danger"}
                            />
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {member.roles.map((role) => role.name).join(", ")}
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {member.plantScopeMode === "all" ? "All plants" : member.plantNames.join(", ")}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="audit" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Audit</CardTitle>
                  <CardDescription>
                    Tenant audit detail will be added in a follow-up iteration.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">
                    The platform surface already records tenant and owner actions in the backend audit log, but
                    the audit viewer is not part of this V1 release.
                  </p>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </>
      )}
    </PlatformShell>
  );
}
