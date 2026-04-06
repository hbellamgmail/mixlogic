import type { TenantMembership } from "@dcop/types";

export type MembershipAccessIssue = "no_active_membership" | "revoked_or_suspended";

export interface MembershipResolution {
  activeMemberships: TenantMembership[];
  selectedMembership: TenantMembership | null;
  tenantSelectionRequired: boolean;
  accessIssue: MembershipAccessIssue | null;
}

export function classifyMembershipAccess(
  memberships: TenantMembership[],
): MembershipAccessIssue | null {
  const activeMemberships = memberships.filter((membership) => membership.status === "active");
  if (activeMemberships.length > 0) {
    return null;
  }

  if (memberships.length === 0) {
    return "no_active_membership";
  }

  const allBlocked = memberships.every((membership) =>
    membership.status === "revoked" || membership.status === "suspended",
  );

  return allBlocked ? "revoked_or_suspended" : "no_active_membership";
}

export function resolveMembershipSelection(
  memberships: TenantMembership[],
  requestedTenantId: string | null,
): MembershipResolution {
  const activeMemberships = memberships.filter((membership) => membership.status === "active");
  const accessIssue = classifyMembershipAccess(memberships);

  if (requestedTenantId) {
    const selectedMembership = activeMemberships.find(
      (membership) => membership.tenantId === requestedTenantId,
    ) ?? null;

    return {
      activeMemberships,
      selectedMembership,
      tenantSelectionRequired: !selectedMembership && activeMemberships.length > 0,
      accessIssue: selectedMembership ? null : accessIssue,
    };
  }

  if (activeMemberships.length === 1) {
    return {
      activeMemberships,
      selectedMembership: activeMemberships[0],
      tenantSelectionRequired: false,
      accessIssue: null,
    };
  }

  if (activeMemberships.length > 1) {
    return {
      activeMemberships,
      selectedMembership: null,
      tenantSelectionRequired: true,
      accessIssue: null,
    };
  }

  return {
    activeMemberships,
    selectedMembership: null,
    tenantSelectionRequired: false,
    accessIssue,
  };
}
