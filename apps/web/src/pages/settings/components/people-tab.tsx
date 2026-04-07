import { useCallback, useEffect, useMemo, useState } from "react";

import { UserPlus, Users } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { type FilterDimension, type FilterState } from "@/components/faceted-filter";
import { FilterBar } from "@/components/filter-bar";
import { MetricCardGrid } from "@/components/metric-card";
import { useAuth } from "@/hooks/use-auth";
import { useTenantMembers } from "@/hooks/use-tenant-members";
import { InvitePersonSheet } from "./invite-person-sheet";
import { MemberDetailSheet } from "./member-detail-sheet";
import { MemberTable } from "./member-table";

const FILTER_DIMENSIONS: FilterDimension[] = [
  {
    key: "status",
    label: "Status",
    options: [
      { value: "active", label: "Active" },
      { value: "pending", label: "Pending" },
      { value: "suspended", label: "Suspended" },
      { value: "revoked", label: "Revoked" },
    ],
  },
];

interface PeopleTabProps {
  timezone?: string | null;
}

function getLoginUrl() {
  return typeof window === "undefined"
    ? "/auth/login"
    : `${window.location.origin}/auth/login`;
}

export function PeopleTab({ timezone }: PeopleTabProps) {
  const { user, can } = useAuth();
  const canManagePeople = can("settings", "write");
  const {
    members,
    roles,
    plants,
    isLoading,
    isLoadingOptions,
    membersError,
    rolesError,
    plantsError,
    inviteMember,
    updateMemberAccess,
    updateMemberStatus,
    inviteMutation,
    updateAccessMutation,
    updateStatusMutation,
  } = useTenantMembers(timezone);

  const [filters, setFilters] = useState<FilterState>({});
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedMembershipId, setSelectedMembershipId] = useState<string | null>(null);

  const loginUrl = useMemo(() => getLoginUrl(), []);
  const optionsError = rolesError?.message ?? plantsError?.message ?? null;

  // Debounce search (300ms) — matches customers / refactored platform tenants
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const filteredMembers = useMemo(() => {
    const normalizedSearch = debouncedSearchQuery.toLowerCase();
    const statusFilter = filters.status;

    return members.filter((member) => {
      const matchesStatus = !statusFilter?.size || statusFilter.has(member.status);
      const matchesSearch = normalizedSearch.length === 0
        || member.name.toLowerCase().includes(normalizedSearch)
        || member.email.toLowerCase().includes(normalizedSearch);
      return matchesStatus && matchesSearch;
    });
  }, [debouncedSearchQuery, filters.status, members]);

  // Summary metrics
  const totalMembers = members.length;
  const activeMembers = members.filter((m) => m.status === "active").length;
  const pendingMembers = members.filter((m) => m.status === "pending").length;
  const suspendedMembers = members.filter((m) => m.status === "suspended" || m.status === "revoked").length;

  const isOnlyCurrentAdmin = members.length <= 1 && members.every((m) => m.userId === user?.id);

  const openMemberDetail = useCallback((membershipId: string) => {
    setSelectedMembershipId(membershipId);
    setDetailOpen(true);
  }, []);

  const copyLoginUrl = useCallback(async () => {
    await navigator.clipboard.writeText(loginUrl);
    toast.success("Login URL copied.");
  }, [loginUrl]);

  const copyLoginUrlForMember = useCallback(async (memberName: string) => {
    await navigator.clipboard.writeText(loginUrl);
    toast.success(`Login URL copied for ${memberName}.`);
  }, [loginUrl]);

  if (isLoading) {
    return <p className="py-12 text-center text-sm text-muted-foreground">Loading people...</p>;
  }

  if (membersError) {
    return (
      <p className="py-12 text-center text-sm text-destructive">
        Failed to load members: {membersError.message}
      </p>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">People</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Invite members into this tenant. Pending members become active automatically after their first sign-in.
          </p>
        </div>
        {canManagePeople && (
          <Button type="button" onClick={() => setInviteOpen(true)}>
            <UserPlus className="mr-2 h-4 w-4" />
            Invite Person
          </Button>
        )}
      </div>

      {/* Summary metrics */}
      <MetricCardGrid
        items={[
          { label: "Total", value: totalMembers },
          { label: "Active", value: activeMembers },
          { label: "Pending", value: pendingMembers },
          { label: "Suspended", value: suspendedMembers },
        ]}
      />

      {/* Filters */}
      <FilterBar
        dimensions={FILTER_DIMENSIONS}
        filters={filters}
        onFiltersChange={setFilters}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search by name or email"
      />

      {/* Login URL info — manual sharing workflow until email delivery is added */}
      <div className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
        Login URL: <span className="font-medium text-foreground">{loginUrl}</span>
      </div>

      {optionsError && canManagePeople && (
        <p className="text-sm text-muted-foreground">
          Some access options could not be loaded: {optionsError}
        </p>
      )}

      {/* Empty state */}
      {totalMembers === 0 && (
        <Card className="flex flex-col items-center justify-center py-16 text-center">
          <Users className="mb-3 h-10 w-10 text-muted-foreground/50" />
          <p className="text-sm font-medium">
            {isOnlyCurrentAdmin ? "No additional members yet" : "No members yet"}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {isOnlyCurrentAdmin
              ? "Invite another person to start building out access for this tenant."
              : "Invite the first member to start building out tenant access."}
          </p>
        </Card>
      )}

      {/* Sole-admin info card (when the only member IS the current user) */}
      {totalMembers === 1 && isOnlyCurrentAdmin && (
        <Card className="flex flex-col items-center justify-center py-12 text-center">
          <Users className="mb-3 h-10 w-10 text-muted-foreground/50" />
          <p className="text-sm font-medium">You're the only member</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Invite another person to start building out access for this tenant.
          </p>
        </Card>
      )}

      {/* Table */}
      {filteredMembers.length > 0 && !(totalMembers === 1 && isOnlyCurrentAdmin) && (
        <div className="overflow-hidden rounded-lg border bg-card">
          <MemberTable
            members={filteredMembers}
            canManagePeople={canManagePeople}
            onSelectMember={openMemberDetail}
            onCopyLoginUrl={(member) => {
              void copyLoginUrlForMember(member.name);
            }}
          />
          <div className="border-t px-4 py-3 text-sm text-muted-foreground">
            Showing {filteredMembers.length} of {totalMembers} tenant members
          </div>
        </div>
      )}

      {/* Filtered empty state */}
      {totalMembers > 0 && filteredMembers.length === 0 && !(totalMembers === 1 && isOnlyCurrentAdmin) && (
        <Card className="flex flex-col items-center justify-center py-12 text-center">
          <p className="text-sm font-medium">No matching members</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Try adjusting your filters or search query.
          </p>
        </Card>
      )}

      <InvitePersonSheet
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        roles={roles}
        plants={plants}
        loginUrl={loginUrl}
        isLoadingOptions={isLoadingOptions}
        isSubmitting={inviteMutation.isPending}
        optionsError={optionsError}
        onInvite={inviteMember}
        onOpenMemberDetail={openMemberDetail}
        onCopyLoginUrl={() => {
          void copyLoginUrl();
        }}
      />

      <MemberDetailSheet
        open={detailOpen}
        onOpenChange={setDetailOpen}
        membershipId={selectedMembershipId}
        roles={roles}
        plants={plants}
        timezone={timezone}
        canManagePeople={canManagePeople}
        onCopyLoginUrl={() => {
          void copyLoginUrl();
        }}
        onUpdateAccess={updateMemberAccess}
        onUpdateStatus={updateMemberStatus}
        isUpdatingAccess={updateAccessMutation.isPending}
        isUpdatingStatus={updateStatusMutation.isPending}
      />
    </div>
  );
}
