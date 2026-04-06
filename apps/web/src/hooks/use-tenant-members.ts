import { useMemo } from "react";

import type {
  InviteMemberInput,
  InviteMemberResult,
  Plant,
  Role,
  TenantMemberDetail,
  TenantMemberDetailViewModel,
  TenantMemberSummary,
  TenantMemberViewModel,
  UiTone,
  UpdateMemberAccessInput,
  UpdateMemberActionInput,
} from "@dcop/types";

import { formatTimestamp } from "@/lib/format";
import { trpc } from "@/lib/trpc";

const statusToneMap: Record<TenantMemberSummary["status"], UiTone> = {
  active: "success",
  pending: "warning",
  suspended: "warning",
  revoked: "danger",
};

function formatStatusLabel(status: TenantMemberSummary["status"]) {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function formatRolesLabel(roles: TenantMemberSummary["roles"]) {
  return roles.map((role) => role.name).join(", ");
}

function formatPlantScopeLabel(member: TenantMemberSummary) {
  if (member.plantScopeMode === "all") {
    return "All plants";
  }

  if (member.plantNames.length === 0) {
    return "Selected plants";
  }

  return member.plantNames.join(", ");
}

export function mapTenantMemberToViewModel(
  member: TenantMemberSummary,
  timezone?: string | null,
): TenantMemberViewModel {
  return {
    ...member,
    statusLabel: formatStatusLabel(member.status),
    statusTone: statusToneMap[member.status],
    invitedAtLabel: formatTimestamp(member.invitedAt, timezone),
    acceptedAtLabel: member.acceptedAt ? formatTimestamp(member.acceptedAt, timezone) : null,
    rolesLabel: formatRolesLabel(member.roles),
    plantScopeLabel: formatPlantScopeLabel(member),
  };
}

export function mapTenantMemberDetailToViewModel(
  member: TenantMemberDetail,
  timezone?: string | null,
): TenantMemberDetailViewModel {
  return {
    ...member,
    statusLabel: formatStatusLabel(member.status),
    statusTone: statusToneMap[member.status],
    invitedAtLabel: formatTimestamp(member.invitedAt, timezone),
    acceptedAtLabel: member.acceptedAt ? formatTimestamp(member.acceptedAt, timezone) : null,
    rolesLabel: formatRolesLabel(member.roles),
    plantScopeLabel: formatPlantScopeLabel(member),
  };
}

export function useTenantMembers(timezone?: string | null) {
  const utils = trpc.useUtils();
  const membersQuery = trpc.member.list.useQuery();
  const rolesQuery = trpc.role.list.useQuery();
  const plantsQuery = trpc.plant.list.useQuery();

  const invalidateMembers = async () => {
    await Promise.all([
      utils.member.list.invalidate(),
      utils.member.get.invalidate(),
      utils.user.me.invalidate(),
    ]);
  };

  const inviteMember = trpc.member.invite.useMutation({
    onSuccess: invalidateMembers,
  });

  const updateMemberAccess = trpc.member.updateAccess.useMutation({
    onSuccess: invalidateMembers,
  });

  const updateMemberStatus = trpc.member.updateStatus.useMutation({
    onSuccess: invalidateMembers,
  });

  const members = useMemo(
    () => (membersQuery.data ?? []).map((member) => mapTenantMemberToViewModel(member, timezone)),
    [membersQuery.data, timezone],
  );

  return {
    members,
    roles: (rolesQuery.data ?? []) as Role[],
    plants: (plantsQuery.data ?? []) as Plant[],
    isLoading: membersQuery.isLoading,
    isLoadingOptions: rolesQuery.isLoading || plantsQuery.isLoading,
    membersError: membersQuery.error,
    rolesError: rolesQuery.error,
    plantsError: plantsQuery.error,
    inviteMember: (input: InviteMemberInput) => inviteMember.mutateAsync(input) as Promise<InviteMemberResult>,
    updateMemberAccess: (input: UpdateMemberAccessInput) => updateMemberAccess.mutateAsync(input) as Promise<TenantMemberDetail>,
    updateMemberStatus: (input: UpdateMemberActionInput) => updateMemberStatus.mutateAsync(input) as Promise<TenantMemberDetail>,
    inviteMutation: inviteMember,
    updateAccessMutation: updateMemberAccess,
    updateStatusMutation: updateMemberStatus,
  };
}
