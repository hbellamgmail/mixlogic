import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

import type { PlatformTenantOnboardingState, PlatformTenantSummaryViewModel } from "@dcop/types";

import { PlatformShell } from "@/components/platform-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { usePlatformTenants } from "@/hooks/use-platform-tenants";
import { formatMutationError } from "@/lib/form-utils";
import { PlatformAttentionQueue } from "./components/platform-attention-queue";
import { CreateTenantDialog } from "./components/create-tenant-dialog";
import { PlatformKpiStrip } from "./components/platform-kpi-strip";
import { PlatformTenantTable } from "./components/platform-tenant-table";

type StatusFilter = "all" | "pending_setup" | "trialing" | "active" | "suspended";
type OnboardingFilter = "all" | PlatformTenantOnboardingState;

const statusFilters: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "pending_setup", label: "Pending Setup" },
  { value: "trialing", label: "Trialing" },
  { value: "active", label: "Active" },
  { value: "suspended", label: "Suspended" },
];

const onboardingFilters: { value: OnboardingFilter; label: string }[] = [
  { value: "all", label: "All stages" },
  { value: "not_started", label: "Not started" },
  { value: "in_progress", label: "In progress" },
  { value: "completed", label: "Completed" },
  { value: "owner_invite_pending", label: "Owner invite pending" },
];

function getLoginUrl() {
  return typeof window === "undefined"
    ? "/auth/login"
    : `${window.location.origin}/auth/login`;
}

export function PlatformTenantsPage() {
  const navigate = useNavigate();
  const {
    tenants,
    isLoading,
    error,
    createTenant,
    updateTenantStatus,
    reinviteOwner,
    createTenantMutation,
    updateStatusMutation,
    reinviteOwnerMutation,
  } = usePlatformTenants();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [onboardingFilter, setOnboardingFilter] = useState<OnboardingFilter>("all");
  const [createOpen, setCreateOpen] = useState(false);

  const loginUrl = getLoginUrl();

  const filteredTenants = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return tenants.filter((tenant) => {
      const matchesSearch = normalizedSearch.length === 0
        || tenant.name.toLowerCase().includes(normalizedSearch)
        || tenant.slug.toLowerCase().includes(normalizedSearch)
        || tenant.owner?.email.toLowerCase().includes(normalizedSearch)
        || tenant.owner?.name.toLowerCase().includes(normalizedSearch);

      const matchesStatus = statusFilter === "all" || tenant.status === statusFilter;
      const matchesOnboarding = onboardingFilter === "all" || tenant.onboardingState === onboardingFilter;

      return matchesSearch && matchesStatus && matchesOnboarding;
    });
  }, [onboardingFilter, search, statusFilter, tenants]);

  async function handleCreateTenant(input: Parameters<typeof createTenant>[0]) {
    try {
      const created = await createTenant(input);
      toast.success("Tenant created.");
      return created;
    } catch (error) {
      toast.error("Couldn't create tenant.", {
        description: formatMutationError(error),
      });
      throw error;
    }
  }

  async function handleUpdateStatus(tenantId: string, action: "suspend" | "reactivate") {
    try {
      await updateTenantStatus({ tenantId, action });
      toast.success(action === "suspend" ? "Tenant suspended." : "Tenant reactivated.");
    } catch (error) {
      toast.error("Couldn't update tenant status.", {
        description: formatMutationError(error),
      });
    }
  }

  async function handleReinviteOwner(tenantId: string) {
    try {
      await reinviteOwner(tenantId);
      toast.success("Owner invite reopened.");
    } catch (error) {
      toast.error("Couldn't re-invite the owner.", {
        description: formatMutationError(error),
      });
    }
  }

  async function handleCopyLoginUrl() {
    await navigator.clipboard.writeText(loginUrl);
    toast.success("Login URL copied.");
  }

  function openTenant(tenantId: string) {
    navigate(`/platform/tenants/${tenantId}`);
  }

  return (
    <PlatformShell>
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Platform Admin</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Create tenants, monitor onboarding, and recover account access.
        </p>
      </div>

      <PlatformKpiStrip tenants={tenants} />

      <PlatformAttentionQueue
        tenants={tenants}
        onOpenTenant={openTenant}
        onCopyLoginUrl={() => {
          void handleCopyLoginUrl();
        }}
        onReinviteOwner={(tenantId) => {
          void handleReinviteOwner(tenantId);
        }}
      />

      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle>Tenant Queue</CardTitle>
            <CardDescription>
              Review onboarding progress, owner access, and tenant lifecycle from one control surface.
            </CardDescription>
          </div>
          <Button type="button" onClick={() => setCreateOpen(true)}>
            Create Tenant
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-4">
            <div className="relative w-full max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by tenant, slug, or owner email"
                className="pl-9"
              />
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap gap-2">
                {statusFilters.map((filter) => (
                  <Button
                    key={filter.value}
                    type="button"
                    size="sm"
                    variant={statusFilter === filter.value ? "secondary" : "outline"}
                    onClick={() => setStatusFilter(filter.value)}
                  >
                    {filter.label}
                  </Button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                {onboardingFilters.map((filter) => (
                  <Button
                    key={filter.value}
                    type="button"
                    size="sm"
                    variant={onboardingFilter === filter.value ? "secondary" : "outline"}
                    onClick={() => setOnboardingFilter(filter.value)}
                  >
                    {filter.label}
                  </Button>
                ))}
              </div>
            </div>
          </div>

          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading tenants...</p>
          ) : error ? (
            <p className="text-sm text-destructive">Failed to load tenants: {error.message}</p>
          ) : (
            <PlatformTenantTable
              tenants={filteredTenants}
              onOpenTenant={openTenant}
              onCopyLoginUrl={() => {
                void handleCopyLoginUrl();
              }}
              onReinviteOwner={(tenantId) => {
                void handleReinviteOwner(tenantId);
              }}
              onUpdateStatus={(tenantId, action) => {
                void handleUpdateStatus(tenantId, action);
              }}
            />
          )}
        </CardContent>
      </Card>

      <CreateTenantDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        isSubmitting={createTenantMutation.isPending}
        loginUrl={loginUrl}
        onCreateTenant={handleCreateTenant}
        onOpenTenant={openTenant}
        onCopyLoginUrl={() => {
          void handleCopyLoginUrl();
        }}
      />

      {(updateStatusMutation.isPending || reinviteOwnerMutation.isPending) && (
        <p className="text-sm text-muted-foreground">
          Updating tenant state...
        </p>
      )}
    </PlatformShell>
  );
}
