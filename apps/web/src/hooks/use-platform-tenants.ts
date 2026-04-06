import { useMemo } from "react";
import { skipToken } from "@tanstack/react-query";

import type {
  CreatePlatformTenantInput,
  PlatformTenantActionInput,
} from "@dcop/types";

import {
  mapPlatformTenantDetail,
  mapPlatformTenantSummary,
} from "@/lib/platform-tenants";
import { trpc } from "@/lib/trpc";

export function usePlatformTenants() {
  const utils = trpc.useUtils();
  const listQuery = trpc.platformTenant.list.useQuery();

  const invalidate = async () => {
    await Promise.all([
      utils.platformTenant.list.invalidate(),
      utils.platformTenant.get.invalidate(),
      utils.user.me.invalidate(),
    ]);
  };

  const createTenant = trpc.platformTenant.create.useMutation({
    onSuccess: invalidate,
  });

  const updateStatus = trpc.platformTenant.updateStatus.useMutation({
    onSuccess: invalidate,
  });

  const reinviteOwner = trpc.platformTenant.reinviteOwner.useMutation({
    onSuccess: invalidate,
  });

  return {
    tenants: useMemo(
      () => (listQuery.data ?? []).map((tenant) => mapPlatformTenantSummary(tenant)),
      [listQuery.data],
    ),
    isLoading: listQuery.isLoading,
    error: listQuery.error,
    createTenant: (input: CreatePlatformTenantInput) => createTenant.mutateAsync(input),
    updateTenantStatus: (input: PlatformTenantActionInput) => updateStatus.mutateAsync(input),
    reinviteOwner: (tenantId: string) => reinviteOwner.mutateAsync({ tenantId }),
    createTenantMutation: createTenant,
    updateStatusMutation: updateStatus,
    reinviteOwnerMutation: reinviteOwner,
  };
}

export function usePlatformTenantDetail(tenantId: string | null) {
  const query = trpc.platformTenant.get.useQuery(
    tenantId ? { tenantId } : skipToken,
    { enabled: Boolean(tenantId) },
  );

  return {
    tenant: query.data ? mapPlatformTenantDetail(query.data) : null,
    isLoading: query.isLoading,
    error: query.error,
  };
}
