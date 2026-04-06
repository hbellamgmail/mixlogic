import assert from "node:assert/strict";
import test from "node:test";

import type { PlatformTenantDetail, PlatformTenantSummary, Tenant } from "@dcop/types";

import {
  mapPlatformTenantDetail,
  mapPlatformTenantSummary,
} from "../lib/platform-tenants";

function makeTenant(overrides: Partial<Tenant> = {}): Tenant {
  return {
    id: "tenant_1",
    slug: "tenant-one",
    name: "Tenant One",
    legalName: null,
    externalId: null,
    logoUrl: null,
    brandColor: null,
    companyType: "producer",
    businessLines: ["ready_mix"],
    primaryEmail: "owner@example.com",
    billingEmail: null,
    phone: null,
    website: null,
    address: null,
    dotNumber: null,
    mcNumber: null,
    taxId: null,
    naicsCode: null,
    nrmcaMemberId: null,
    certifications: null,
    stateContractorLicenses: null,
    dotPrequalifications: null,
    plantCount: 1,
    fleetSize: 1,
    driverCount: 1,
    serviceRadiusMiles: null,
    operatesOwnFleet: true,
    hasCentralDispatch: true,
    stripeCustomerId: null,
    billingProvider: "stripe",
    planTier: "trial",
    planSeats: 5,
    planPlantLimit: 1,
    planTruckLimit: 10,
    billingCurrency: "USD",
    taxExempt: false,
    timezone: "America/Chicago",
    locale: "en-US",
    unitSystem: "imperial",
    currency: "USD",
    fiscalYearStartMonth: 1,
    dispatchMode: "copilot_suggest",
    copilotConfidenceThreshold: 0.85,
    features: {
      qcModule: false,
      gpsTracking: true,
      creditCheck: false,
      driverHos: true,
      asphaltModule: false,
      pumpScheduling: false,
      customerPortal: false,
      advancedAnalytics: false,
    },
    operationalDefaults: {
      defaultDrumTimeLimitMin: 90,
      shortLoadThresholdYd: 4,
      overtimeStartHour: 17,
      saturdayRateMultiplier: 1.5,
      defaultPourWindowMin: 60,
      minLoadSizeYd: 1,
      maxLoadsPerTruck: 10,
      washoutTimeSec: 300,
    },
    ssoEnabled: false,
    ssoProvider: null,
    ssoConnectionId: null,
    ssoDomain: null,
    mfaRequired: false,
    dataRetentionDays: 2555,
    dataResidencyRegion: null,
    status: "pending_setup",
    onboardingStep: "company_info",
    onboardingCompletedAt: null,
    trialStart: new Date("2026-04-01T00:00:00.000Z"),
    trialEnd: new Date("2026-04-15T00:00:00.000Z"),
    activatedAt: null,
    suspendedAt: null,
    suspensionReason: null,
    churnedAt: null,
    churnReason: null,
    parentTenantId: null,
    tags: [],
    publicMetadata: {},
    privateMetadata: {},
    createdAt: new Date("2026-04-01T00:00:00.000Z"),
    updatedAt: new Date("2026-04-05T00:00:00.000Z"),
    createdBy: "usr_platform",
    deletedAt: null,
    ...overrides,
  };
}

function makeSummary(overrides: Partial<PlatformTenantSummary> = {}): PlatformTenantSummary {
  return {
    tenantId: "tenant_1",
    slug: "tenant-one",
    name: "Tenant One",
    status: "pending_setup",
    onboardingStep: "company_info",
    onboardingState: "owner_invite_pending",
    onboardingCompletedAt: null,
    timezone: "America/Chicago",
    planTier: "trial",
    createdAt: new Date("2026-04-01T00:00:00.000Z"),
    updatedAt: new Date("2026-04-05T00:00:00.000Z"),
    memberCount: 1,
    owner: {
      membershipId: "mem_owner",
      userId: "usr_owner",
      name: "Alex Owner",
      email: "owner@example.com",
      status: "pending",
      role: "owner",
      invitedAt: new Date("2026-04-01T00:00:00.000Z"),
      acceptedAt: null,
    },
    ownerInvitePending: true,
    needsOwnerAction: true,
    attentionReason: "Owner invite pending",
    ...overrides,
  };
}

test("mapPlatformTenantSummary formats status and onboarding labels", () => {
  const viewModel = mapPlatformTenantSummary(makeSummary());

  assert.equal(viewModel.statusLabel, "Pending setup");
  assert.equal(viewModel.onboardingLabel, "Owner invite pending");
  assert.equal(viewModel.ownerLabel, "Alex Owner");
  assert.equal(viewModel.ownerStatusLabel, "Pending");
});

test("mapPlatformTenantDetail mirrors tenant state for the detail page", () => {
  const detail: PlatformTenantDetail = {
    tenant: makeTenant({ status: "active", onboardingStep: "invite_team" }),
    owner: makeSummary({ ownerInvitePending: false, onboardingState: "in_progress" }).owner,
    memberCount: 3,
    ownerInvitePending: false,
    needsOwnerAction: false,
    attentionReason: null,
    onboardingState: "in_progress",
    members: [],
  };

  const viewModel = mapPlatformTenantDetail(detail);

  assert.equal(viewModel.statusLabel, "Active");
  assert.equal(viewModel.onboardingLabel, "In progress: Invite team");
  assert.equal(viewModel.memberCount, 3);
});
