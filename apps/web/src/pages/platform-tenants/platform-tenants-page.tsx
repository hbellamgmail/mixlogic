import { useEffect, useMemo, useState } from "react";
import { Building2, Plus } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { PlatformShell } from "@/components/platform-shell";
import { type FilterDimension, type FilterState } from "@/components/faceted-filter";
import { FilterBar } from "@/components/filter-bar";
import { MetricCardGrid } from "@/components/metric-card";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { usePlatformTenants } from "@/hooks/use-platform-tenants";
import { formatMutationError } from "@/lib/form-utils";
import { PlatformAttentionQueue } from "./components/platform-attention-queue";
import { CreateTenantSheet } from "./components/create-tenant-sheet";
import { PlatformTenantTable } from "./components/platform-tenant-table";

const FILTER_DIMENSIONS: FilterDimension[] = [
  {
    key: "status",
    label: "Status",
    options: [
      { value: "pending_setup", label: "Pending Setup" },
      { value: "trialing", label: "Trialing" },
      { value: "active", label: "Active" },
      { value: "past_due", label: "Past Due" },
      { value: "suspended", label: "Suspended" },
      { value: "churned", label: "Churned" },
      { value: "archived", label: "Archived" },
    ],
  },
  {
    key: "onboardingState",
    label: "Onboarding",
    options: [
      { value: "not_started", label: "Not started" },
      { value: "in_progress", label: "In progress" },
      { value: "completed", label: "Completed" },
      { value: "owner_invite_pending", label: "Owner invite pending" },
    ],
  },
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
  } = usePlatformTenants();

  const [filters, setFilters] = useState<FilterState>({});
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  const [createOpen, setCreateOpen] = useState(false);

  const loginUrl = useMemo(() => getLoginUrl(), []);

  // Debounce search (300ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const filteredTenants = useMemo(() => {
    const normalizedSearch = debouncedSearchQuery.toLowerCase();
    const statusFilter = filters.status;
    const onboardingFilter = filters.onboardingState;

    return tenants.filter((tenant) => {
      const matchesSearch = normalizedSearch.length === 0
        || tenant.name.toLowerCase().includes(normalizedSearch)
        || tenant.slug.toLowerCase().includes(normalizedSearch)
        || tenant.owner?.email.toLowerCase().includes(normalizedSearch)
        || tenant.owner?.name.toLowerCase().includes(normalizedSearch);

      const matchesStatus = !statusFilter?.size || statusFilter.has(tenant.status);
      const matchesOnboarding = !onboardingFilter?.size
        || onboardingFilter.has(tenant.onboardingState);

      return matchesSearch && matchesStatus && matchesOnboarding;
    });
  }, [debouncedSearchQuery, filters.onboardingState, filters.status, tenants]);

  // Summary metrics
  const totalTenants = tenants.length;
  const activeTenants = tenants.filter((t) => t.status === "active").length;
  const trialingTenants = tenants.filter((t) => t.status === "trialing").length;
  const pendingSetupTenants = tenants.filter((t) => t.status === "pending_setup").length;
  const needsOwnerActionTenants = tenants.filter((t) => t.needsOwnerAction).length;
  const suspendedTenants = tenants.filter((t) => t.status === "suspended").length;

  async function handleCreateTenant(input: Parameters<typeof createTenant>[0]) {
    try {
      const created = await createTenant(input);
      toast.success("Tenant created.");
      return created;
    } catch (err) {
      toast.error("Couldn't create tenant.", {
        description: formatMutationError(err),
      });
      throw err;
    }
  }

  async function handleUpdateStatus(tenantId: string, action: "suspend" | "reactivate") {
    try {
      await updateTenantStatus({ tenantId, action });
      toast.success(action === "suspend" ? "Tenant suspended." : "Tenant reactivated.");
    } catch (err) {
      toast.error("Couldn't update tenant status.", {
        description: formatMutationError(err),
      });
    }
  }

  async function handleReinviteOwner(tenantId: string) {
    try {
      await reinviteOwner(tenantId);
      toast.success("Owner invite reopened.");
    } catch (err) {
      toast.error("Couldn't re-invite the owner.", {
        description: formatMutationError(err),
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

  if (isLoading) {
    return (
      <PlatformShell>
        <p className="py-12 text-center text-sm text-muted-foreground">Loading tenants...</p>
      </PlatformShell>
    );
  }

  if (error) {
    return (
      <PlatformShell>
        <p className="py-12 text-center text-sm text-destructive">
          Failed to load tenants: {error.message}
        </p>
      </PlatformShell>
    );
  }

  return (
    <PlatformShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">Platform Admin</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Create tenants, monitor onboarding, and recover account access.
            </p>
          </div>
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Create Tenant
          </Button>
        </div>

        {/* Summary metrics */}
        <MetricCardGrid
          items={[
            { label: "Total", value: totalTenants },
            { label: "Active", value: activeTenants },
            { label: "Trialing", value: trialingTenants },
            { label: "Pending Setup", value: pendingSetupTenants },
            { label: "Needs Owner Action", value: needsOwnerActionTenants },
            { label: "Suspended", value: suspendedTenants },
          ]}
        />

        {/* Attention queue (platform-admin specific) */}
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

        {/* Filters */}
        <FilterBar
          dimensions={FILTER_DIMENSIONS}
          filters={filters}
          onFiltersChange={setFilters}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search by tenant, slug, or owner email"
        />

        {/* Empty state */}
        {totalTenants === 0 && (
          <Card className="flex flex-col items-center justify-center py-16 text-center">
            <Building2 className="mb-3 h-10 w-10 text-muted-foreground/50" />
            <p className="text-sm font-medium">No tenants yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Create your first tenant to begin onboarding.
            </p>
          </Card>
        )}

        {/* Table */}
        {filteredTenants.length > 0 && (
          <div className="overflow-hidden rounded-lg border bg-card">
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
          </div>
        )}

        {/* Filtered empty state */}
        {totalTenants > 0 && filteredTenants.length === 0 && (
          <Card className="flex flex-col items-center justify-center py-12 text-center">
            <p className="text-sm font-medium">No matching tenants</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Try adjusting your filters or search query.
            </p>
          </Card>
        )}
      </div>

      <CreateTenantSheet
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
    </PlatformShell>
  );
}
