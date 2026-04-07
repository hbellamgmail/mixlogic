import assert from "node:assert/strict";
import test from "node:test";

import {
  tenantOperationsSchema,
  tenantOrganizationSchema,
  tenantSecuritySchema,
} from "./tenant-schemas";

function makeOrganizationInput(overrides: Record<string, unknown> = {}) {
  return {
    name: "Chicago Central Ready Mix",
    legalName: "",
    logoUrl: "",
    brandColor: "",
    companyType: "producer",
    businessLines: ["ready_mix"],
    primaryEmail: "dispatch@demo.dcop.dev",
    billingEmail: "",
    phone: "",
    website: "",
    address: {
      street: "",
      city: "",
      state: "",
      zip: "",
      country: "",
    },
    dotNumber: "",
    mcNumber: "",
    nrmcaMemberId: "",
    taxId: "",
    naicsCode: "",
    ...overrides,
  };
}

function makeOperationsInput(overrides: Record<string, unknown> = {}) {
  return {
    timezone: "America/Chicago",
    locale: "en-US",
    unitSystem: "imperial",
    currency: "USD",
    fiscalYearStartMonth: 1,
    dispatchMode: "copilot_suggest",
    copilotConfidenceThreshold: 0.85,
    serviceRadiusMiles: 45,
    operatesOwnFleet: true,
    hasCentralDispatch: true,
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
    ...overrides,
  };
}

test("tenantOrganizationSchema converts a fully blank address to null", () => {
  const parsed = tenantOrganizationSchema.parse(makeOrganizationInput());
  assert.equal(parsed.address, null);
});

test("tenantOrganizationSchema rejects partial addresses", () => {
  const result = tenantOrganizationSchema.safeParse(
    makeOrganizationInput({
      address: {
        street: "1200 W Division St",
        city: "",
        state: "IL",
        zip: "",
        country: "US",
      },
    }),
  );

  assert.equal(result.success, false);
  if (result.success) return;
  assert.deepEqual(
    result.error.issues.map((issue) => issue.path.join(".")),
    ["address.city", "address.zip"],
  );
});

test("tenantOperationsSchema treats blank numeric service radius as null", () => {
  const parsed = tenantOperationsSchema.parse(
    makeOperationsInput({
      serviceRadiusMiles: Number.NaN,
    }),
  );

  assert.equal(parsed.serviceRadiusMiles, null);
});

test("tenantSecuritySchema strips removed dataResidencyRegion field if a client still sends it", () => {
  // dataResidencyRegion was removed from tenantSecuritySchema. Zod's default is to
  // strip unknown fields on z.object, so old clients that still send it just get
  // their value silently dropped — they don't get a validation error.
  const parsed = tenantSecuritySchema.parse({
    ssoEnabled: false,
    mfaRequired: true,
    dataRetentionDays: 365,
    dataResidencyRegion: "us-east-1",
  } as never);

  assert.equal((parsed as { dataResidencyRegion?: string }).dataResidencyRegion, undefined);
});
