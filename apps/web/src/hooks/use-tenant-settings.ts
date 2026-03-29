import type { Tenant, TenantSettingsViewModel } from "@dcop/types";

import { trpc } from "@/lib/trpc";

function mapTenantToSettings(tenant: Tenant): TenantSettingsViewModel {
  return {
    id: tenant.id,
    slug: tenant.slug,
    name: tenant.name,
    legalName: tenant.legalName,
    logoUrl: tenant.logoUrl,
    brandColor: tenant.brandColor,
    companyType: tenant.companyType,
    businessLines: tenant.businessLines,
    primaryEmail: tenant.primaryEmail ?? "",
    billingEmail: tenant.billingEmail,
    phone: tenant.phone,
    website: tenant.website,
    address: tenant.address,
    dotNumber: tenant.dotNumber,
    mcNumber: tenant.mcNumber,
    nrmcaMemberId: tenant.nrmcaMemberId,
    taxId: tenant.taxId,
    naicsCode: tenant.naicsCode,

    timezone: tenant.timezone,
    unitSystem: tenant.unitSystem,
    locale: tenant.locale,
    currency: tenant.currency,
    fiscalYearStartMonth: tenant.fiscalYearStartMonth,
    dispatchMode: tenant.dispatchMode,
    copilotConfidenceThreshold: tenant.copilotConfidenceThreshold,
    operationalDefaults: tenant.operationalDefaults,
    serviceRadiusMiles: tenant.serviceRadiusMiles,
    operatesOwnFleet: tenant.operatesOwnFleet,
    hasCentralDispatch: tenant.hasCentralDispatch,

    planTier: tenant.planTier,
    planSeats: tenant.planSeats,
    planPlantLimit: tenant.planPlantLimit,
    planTruckLimit: tenant.planTruckLimit,
    billingCurrency: tenant.billingCurrency,
    billingProvider: tenant.billingProvider,
    stripeCustomerId: tenant.stripeCustomerId,
    plantCount: tenant.plantCount,
    fleetSize: tenant.fleetSize,
    driverCount: tenant.driverCount,

    ssoEnabled: tenant.ssoEnabled,
    ssoProvider: tenant.ssoProvider,
    ssoConnectionId: tenant.ssoConnectionId,
    ssoDomain: tenant.ssoDomain,
    mfaRequired: tenant.mfaRequired,
    dataRetentionDays: tenant.dataRetentionDays,
    dataResidencyRegion: tenant.dataResidencyRegion,

    features: tenant.features,

    status: tenant.status,
  };
}

export function useTenantSettings() {
  const utils = trpc.useUtils();
  const query = trpc.tenant.get.useQuery();

  const invalidateTenant = () => utils.tenant.get.invalidate();

  const updateOrganization = trpc.tenant.updateOrganization.useMutation({
    onSuccess: invalidateTenant,
  });

  const updateOperations = trpc.tenant.updateOperations.useMutation({
    onSuccess: invalidateTenant,
  });

  const updateSecurity = trpc.tenant.updateSecurity.useMutation({
    onSuccess: invalidateTenant,
  });

  const updateTenant = trpc.tenant.update.useMutation({
    onSuccess: () => utils.tenant.get.invalidate(),
  });

  const updateOperationalDefaults = trpc.tenant.updateOperationalDefaults.useMutation({
    onSuccess: () => utils.tenant.get.invalidate(),
  });

  const updateFeatures = trpc.tenant.updateFeatures.useMutation({
    onSuccess: () => utils.tenant.get.invalidate(),
  });

  return {
    tenantSettings: query.data ? mapTenantToSettings(query.data) : null,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
    updateOrganization,
    updateOperations,
    updateSecurity,
    updateTenant,
    updateOperationalDefaults,
    updateFeatures,
  };
}
