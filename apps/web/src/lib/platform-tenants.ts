import type {
  PlatformTenantDetail,
  PlatformTenantDetailViewModel,
  PlatformTenantOnboardingState,
  PlatformTenantSummary,
  PlatformTenantSummaryViewModel,
  UiTone,
} from "@dcop/types";

import { capitalize, formatTimestamp } from "./format";

const tenantStatusToneMap: Record<PlatformTenantSummary["status"], UiTone> = {
  pending_setup: "warning",
  trialing: "info",
  active: "success",
  past_due: "warning",
  suspended: "danger",
  churned: "danger",
  archived: "neutral",
};

const onboardingToneMap: Record<PlatformTenantOnboardingState, UiTone> = {
  not_started: "neutral",
  in_progress: "info",
  completed: "success",
  owner_invite_pending: "warning",
};

const ownerStatusToneMap: Record<NonNullable<PlatformTenantSummary["owner"]>["status"], UiTone> = {
  active: "success",
  pending: "warning",
  suspended: "warning",
  revoked: "danger",
};

function formatOwnerStatus(status: NonNullable<PlatformTenantSummary["owner"]>["status"]) {
  return capitalize(status);
}

export function formatOnboardingLabel(state: PlatformTenantOnboardingState, step: string | null) {
  if (state === "owner_invite_pending") {
    return "Owner invite pending";
  }
  if (state === "completed") {
    return "Completed";
  }
  if (state === "in_progress") {
    return step ? `In progress: ${capitalize(step)}` : "In progress";
  }
  return "Not started";
}

export function mapPlatformTenantSummary(
  tenant: PlatformTenantSummary,
): PlatformTenantSummaryViewModel {
  return {
    ...tenant,
    statusLabel: capitalize(tenant.status),
    statusTone: tenantStatusToneMap[tenant.status] ?? "neutral",
    onboardingLabel: formatOnboardingLabel(tenant.onboardingState, tenant.onboardingStep),
    onboardingTone: onboardingToneMap[tenant.onboardingState],
    createdAtLabel: formatTimestamp(tenant.createdAt),
    updatedAtLabel: formatTimestamp(tenant.updatedAt),
    ownerLabel: tenant.owner ? tenant.owner.name : "No owner assigned",
    ownerStatusLabel: tenant.owner ? formatOwnerStatus(tenant.owner.status) : "Unassigned",
    ownerStatusTone: tenant.owner ? ownerStatusToneMap[tenant.owner.status] : "danger",
  };
}

export function mapPlatformTenantDetail(
  tenant: PlatformTenantDetail,
): PlatformTenantDetailViewModel {
  return {
    ...tenant,
    statusLabel: capitalize(tenant.tenant.status),
    statusTone: tenantStatusToneMap[tenant.tenant.status] ?? "neutral",
    onboardingLabel: formatOnboardingLabel(tenant.onboardingState, tenant.tenant.onboardingStep),
    onboardingTone: onboardingToneMap[tenant.onboardingState],
    createdAtLabel: formatTimestamp(tenant.tenant.createdAt),
    updatedAtLabel: formatTimestamp(tenant.tenant.updatedAt),
    ownerStatusLabel: tenant.owner ? formatOwnerStatus(tenant.owner.status) : "Unassigned",
    ownerStatusTone: tenant.owner ? ownerStatusToneMap[tenant.owner.status] : "danger",
  };
}
