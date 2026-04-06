import assert from "node:assert/strict";
import test from "node:test";

import type { PermissionMap, RoleDefinition, UserSession } from "@dcop/types";

import { canAccess, canGrantPermissions, isPlantInScope, mergePermissions, PRESET_ROLES } from "./rbac";

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function makeSession(overrides: Partial<UserSession> = {}): UserSession {
  return {
    userId: "usr_test",
    membershipId: "mem_test",
    tenantId: "tnt_test",
    email: "test@example.com",
    name: "Test User",
    roles: [],
    plantScope: "all",
    effectivePermissions: {},
    ...overrides,
  };
}

/* ------------------------------------------------------------------ */
/*  canAccess                                                          */
/* ------------------------------------------------------------------ */

test("canAccess: admin can write settings", () => {
  const session = makeSession({
    effectivePermissions: PRESET_ROLES.admin.permissions,
  });
  assert.equal(canAccess(session, "settings", "write"), true);
});

test("canAccess: dispatcher cannot write settings", () => {
  const session = makeSession({
    effectivePermissions: PRESET_ROLES.dispatcher.permissions,
  });
  assert.equal(canAccess(session, "settings", "write"), false);
});

test("canAccess: dispatcher can write dispatch", () => {
  const session = makeSession({
    effectivePermissions: PRESET_ROLES.dispatcher.permissions,
  });
  assert.equal(canAccess(session, "dispatch", "write"), true);
});

test("canAccess: empty permissions returns false", () => {
  const session = makeSession({ effectivePermissions: {} });
  assert.equal(canAccess(session, "dispatch", "read"), false);
});

test("canAccess: resource not in map returns false", () => {
  const session = makeSession({
    effectivePermissions: { dispatch: ["read"] },
  });
  assert.equal(canAccess(session, "billing", "read"), false);
});

test("canAccess: action not in resource list returns false", () => {
  const session = makeSession({
    effectivePermissions: { dispatch: ["read"] },
  });
  assert.equal(canAccess(session, "dispatch", "delete"), false);
});

/* ------------------------------------------------------------------ */
/*  mergePermissions                                                   */
/* ------------------------------------------------------------------ */

test("mergePermissions: single role returns its permissions", () => {
  const result = mergePermissions([PRESET_ROLES.dispatcher]);
  assert.deepEqual(result, PRESET_ROLES.dispatcher.permissions);
});

test("mergePermissions: two roles produce union", () => {
  const result = mergePermissions([PRESET_ROLES.dispatcher, PRESET_ROLES.plant_manager]);
  // dispatcher has dispatch: RW, plant_manager has dispatch: R → merged dispatch should have RW
  assert.ok(result.dispatch?.includes("read"));
  assert.ok(result.dispatch?.includes("write"));
  // plant_manager has plant_ops: RW, dispatcher has plant_ops: R → merged should have RW
  assert.ok(result.plant_ops?.includes("read"));
  assert.ok(result.plant_ops?.includes("write"));
  // plant_manager has qc: RW, dispatcher has qc: R → merged should have RW
  assert.ok(result.qc?.includes("write"));
});

test("mergePermissions: deduplicates actions", () => {
  const role1: RoleDefinition = {
    slug: "a", name: "A", description: "", isSystem: false,
    permissions: { dispatch: ["read", "write"] },
  };
  const role2: RoleDefinition = {
    slug: "b", name: "B", description: "", isSystem: false,
    permissions: { dispatch: ["read", "approve"] },
  };
  const result = mergePermissions([role1, role2]);
  assert.equal(result.dispatch?.length, 3); // read, write, approve — no duplicate read
  assert.ok(result.dispatch?.includes("read"));
  assert.ok(result.dispatch?.includes("write"));
  assert.ok(result.dispatch?.includes("approve"));
});

test("mergePermissions: empty array returns empty map", () => {
  const result = mergePermissions([]);
  assert.deepEqual(result, {});
});

test("mergePermissions: non-overlapping resources both appear", () => {
  const role1: RoleDefinition = {
    slug: "a", name: "A", description: "", isSystem: false,
    permissions: { dispatch: ["read"] },
  };
  const role2: RoleDefinition = {
    slug: "b", name: "B", description: "", isSystem: false,
    permissions: { billing: ["write"] },
  };
  const result = mergePermissions([role1, role2]);
  assert.deepEqual(result.dispatch, ["read"]);
  assert.deepEqual(result.billing, ["write"]);
});

/* ------------------------------------------------------------------ */
/*  isPlantInScope                                                     */
/* ------------------------------------------------------------------ */

test("isPlantInScope: 'all' returns true for any plant", () => {
  const session = makeSession({ plantScope: "all" });
  assert.equal(isPlantInScope(session, "plt_any"), true);
});

test("isPlantInScope: specific IDs — included plant returns true", () => {
  const session = makeSession({ plantScope: ["plt_north", "plt_south"] });
  assert.equal(isPlantInScope(session, "plt_north"), true);
});

test("isPlantInScope: specific IDs — excluded plant returns false", () => {
  const session = makeSession({ plantScope: ["plt_north", "plt_south"] });
  assert.equal(isPlantInScope(session, "plt_river"), false);
});

test("isPlantInScope: empty array returns false for any plant", () => {
  const session = makeSession({ plantScope: [] });
  assert.equal(isPlantInScope(session, "plt_any"), false);
});

/* ------------------------------------------------------------------ */
/*  PRESET_ROLES                                                       */
/* ------------------------------------------------------------------ */

test("PRESET_ROLES: all 8 slugs exist", () => {
  const slugs = Object.keys(PRESET_ROLES);
  assert.equal(slugs.length, 8);
  for (const expected of ["admin", "dispatcher", "plant_manager", "batch_operator", "sales", "accounting", "fleet_manager", "driver"]) {
    assert.ok(slugs.includes(expected), `Missing preset role: ${expected}`);
  }
});

test("PRESET_ROLES: all have isSystem=true", () => {
  for (const [slug, role] of Object.entries(PRESET_ROLES)) {
    assert.equal(role.isSystem, true, `${slug} should have isSystem=true`);
  }
});

test("PRESET_ROLES: admin has all 15 resources", () => {
  const resources = Object.keys(PRESET_ROLES.admin.permissions);
  assert.equal(resources.length, 15);
});

test("PRESET_ROLES: driver has exactly 3 resources with read-only", () => {
  const perms = PRESET_ROLES.driver.permissions;
  const resources = Object.keys(perms);
  assert.equal(resources.length, 3);
  for (const resource of resources) {
    const key = resource as keyof PermissionMap;
    assert.deepEqual(perms[key], ["read"], `Driver ${resource} should be read-only`);
  }
});

test("PRESET_ROLES: admin has driver_pii as read+approve only", () => {
  const perms = PRESET_ROLES.admin.permissions.driver_pii;
  assert.ok(perms);
  assert.ok(perms.includes("read"));
  assert.ok(perms.includes("approve"));
  assert.ok(!perms.includes("write"), "Admin should not have write on driver_pii");
  assert.ok(!perms.includes("delete"), "Admin should not have delete on driver_pii");
});

test("PRESET_ROLES: no role has empty permissions", () => {
  for (const [slug, role] of Object.entries(PRESET_ROLES)) {
    assert.ok(Object.keys(role.permissions).length > 0, `${slug} has empty permissions`);
  }
});

/* ------------------------------------------------------------------ */
/*  canGrantPermissions                                                */
/* ------------------------------------------------------------------ */

test("canGrantPermissions: admin can grant dispatcher permissions", () => {
  const admin = makeSession({ effectivePermissions: PRESET_ROLES.admin.permissions });
  const dispatcherPerms = PRESET_ROLES.dispatcher.permissions;
  assert.equal(canGrantPermissions(admin, dispatcherPerms), true);
});

test("canGrantPermissions: dispatcher cannot grant admin permissions", () => {
  const dispatcher = makeSession({ effectivePermissions: PRESET_ROLES.dispatcher.permissions });
  const adminPerms = PRESET_ROLES.admin.permissions;
  assert.equal(canGrantPermissions(dispatcher, adminPerms), false);
});

test("canGrantPermissions: user can grant exact same permissions", () => {
  const session = makeSession({ effectivePermissions: { fleet: ["read", "write"], dispatch: ["read"] } });
  assert.equal(canGrantPermissions(session, { fleet: ["read", "write"], dispatch: ["read"] }), true);
});

test("canGrantPermissions: fails if target has action assigner lacks", () => {
  const session = makeSession({ effectivePermissions: { fleet: ["read"] } });
  assert.equal(canGrantPermissions(session, { fleet: ["read", "write"] }), false);
});

test("canGrantPermissions: fails if target has resource assigner lacks", () => {
  const session = makeSession({ effectivePermissions: { fleet: ["read"] } });
  assert.equal(canGrantPermissions(session, { settings: ["read"] }), false);
});

test("canGrantPermissions: empty target always passes", () => {
  const session = makeSession({ effectivePermissions: {} });
  assert.equal(canGrantPermissions(session, {}), true);
});
