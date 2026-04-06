import assert from "node:assert/strict";
import test from "node:test";

import type { TenantMembership } from "@dcop/types";

import { classifyMembershipAccess, resolveMembershipSelection } from "./membership-access";

function makeMembership(overrides: Partial<TenantMembership> = {}): TenantMembership {
  return {
    id: "mem_1",
    tenantId: "tenant_1",
    userId: "usr_1",
    role: "admin",
    invitedBy: "usr_admin",
    invitedAt: new Date("2026-04-01T00:00:00.000Z"),
    acceptedAt: new Date("2026-04-01T00:00:00.000Z"),
    status: "active",
    createdAt: new Date("2026-04-01T00:00:00.000Z"),
    updatedAt: new Date("2026-04-01T00:00:00.000Z"),
    ...overrides,
  };
}

test("classifyMembershipAccess flags blocked users separately from unassigned users", () => {
  assert.equal(classifyMembershipAccess([]), "no_active_membership");
  assert.equal(
    classifyMembershipAccess([
      makeMembership({ status: "revoked" }),
      makeMembership({ id: "mem_2", tenantId: "tenant_2", status: "suspended" }),
    ]),
    "revoked_or_suspended",
  );
});

test("resolveMembershipSelection auto-selects a single active membership", () => {
  const resolution = resolveMembershipSelection([makeMembership()], null);

  assert.equal(resolution.selectedMembership?.id, "mem_1");
  assert.equal(resolution.tenantSelectionRequired, false);
  assert.equal(resolution.accessIssue, null);
});

test("resolveMembershipSelection requires explicit tenant selection when multiple memberships are active", () => {
  const resolution = resolveMembershipSelection([
    makeMembership(),
    makeMembership({ id: "mem_2", tenantId: "tenant_2" }),
  ], null);

  assert.equal(resolution.selectedMembership, null);
  assert.equal(resolution.tenantSelectionRequired, true);
  assert.equal(resolution.activeMemberships.length, 2);
});

test("resolveMembershipSelection never silently falls back from an invalid tenant header", () => {
  const resolution = resolveMembershipSelection([
    makeMembership(),
  ], "tenant_missing");

  assert.equal(resolution.selectedMembership, null);
  assert.equal(resolution.tenantSelectionRequired, true);
});
