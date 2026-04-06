import { useCallback, useMemo, useState } from "react";

import { Search, UserPlus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/use-auth";
import { useTenantMembers } from "@/hooks/use-tenant-members";
import { InvitePersonDialog } from "./invite-person-dialog";
import { MemberDetailSheet } from "./member-detail-sheet";
import { MemberTable } from "./member-table";

type StatusFilter = "all" | "active" | "pending" | "suspended" | "revoked";

const statusFilters: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "pending", label: "Pending" },
  { value: "suspended", label: "Suspended" },
  { value: "revoked", label: "Revoked" },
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

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedMembershipId, setSelectedMembershipId] = useState<string | null>(null);

  const loginUrl = getLoginUrl();
  const optionsError = rolesError?.message ?? plantsError?.message ?? null;

  const filteredMembers = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    return members.filter((member) => {
      const matchesStatus = statusFilter === "all" || member.status === statusFilter;
      const matchesSearch = normalizedSearch.length === 0
        || member.name.toLowerCase().includes(normalizedSearch)
        || member.email.toLowerCase().includes(normalizedSearch);

      return matchesStatus && matchesSearch;
    });
  }, [members, search, statusFilter]);

  const isOnlyCurrentAdmin = members.length <= 1 && members.every((member) => member.userId === user?.id);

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

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle>People</CardTitle>
            <CardDescription>
              Invite members into this tenant, then share the login URL manually until email delivery is added.
            </CardDescription>
          </div>
          {canManagePeople && (
            <Button type="button" onClick={() => setInviteOpen(true)}>
              <UserPlus className="h-4 w-4" />
              Invite Person
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative w-full max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by name or email"
                className="pl-9"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {statusFilters.map((filter) => (
                <Button
                  key={filter.value}
                  type="button"
                  variant={statusFilter === filter.value ? "secondary" : "outline"}
                  size="sm"
                  onClick={() => setStatusFilter(filter.value)}
                >
                  {filter.label}
                </Button>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
            Login URL: <span className="font-medium text-foreground">{loginUrl}</span>
          </div>

          {optionsError && canManagePeople && (
            <p className="text-sm text-muted-foreground">
              Some access options could not be loaded: {optionsError}
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Tenant Members</CardTitle>
          <CardDescription>
            Pending members become active automatically after their first successful sign-in.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading people...</p>
          ) : membersError ? (
            <p className="text-sm text-destructive">
              Failed to load members: {membersError.message}
            </p>
          ) : (
            <MemberTable
              members={filteredMembers}
              canManagePeople={canManagePeople}
              onSelectMember={openMemberDetail}
              onCopyLoginUrl={(member) => {
                void copyLoginUrlForMember(member.name);
              }}
              emptyTitle={isOnlyCurrentAdmin ? "No additional members yet" : "No members match the current filters"}
              emptyMessage={isOnlyCurrentAdmin
                ? "Invite another person to start building out access for this tenant."
                : "Adjust the search or status filters to find a different member."}
            />
          )}
        </CardContent>
      </Card>

      <InvitePersonDialog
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
