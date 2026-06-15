import assert from "node:assert/strict";
import test from "node:test";

import type { UserSession } from "@dcop/types";
import { TRPCError } from "@trpc/server";

import type { Context } from "../context";
import { copilotRouter } from "./copilot";

function makeSession(copilot: string[]): UserSession {
  return {
    userId: "usr_1",
    membershipId: "mem_1",
    tenantId: "tenant_1",
    email: "test@test.dev",
    name: "Test User",
    roles: [],
    plantScope: "all",
    effectivePermissions: { copilot: copilot as never },
  };
}

function makeContext(session: UserSession, onRespond?: () => void): Context {
  const repositories = {
    dispatcher: {
      respondToSuggestion: async () => {
        onRespond?.();
        return { id: "sug_1", response: "accepted" };
      },
    },
  } as unknown as Context["repositories"];

  return {
    env: {} as Context["env"],
    requestedTenantId: "tenant_1",
    tenantId: "tenant_1",
    tenantSelectionRequired: false,
    user: { id: "usr_1" } as Context["user"],
    membership: { role: "dispatcher" } as unknown as Context["membership"],
    clients: {} as Context["clients"],
    repositories,
    state: {} as Context["state"],
    session,
    publish: () => undefined,
  } as Context;
}

test("copilot.respondToSuggestion requires write — read-only is forbidden", async () => {
  let responded = false;
  const caller = copilotRouter.createCaller(
    makeContext(makeSession(["read"]), () => { responded = true; }),
  );
  await assert.rejects(
    () => caller.respondToSuggestion({ suggestionId: "sug_1", response: "accepted" }),
    (e: unknown) => e instanceof TRPCError && e.code === "FORBIDDEN",
  );
  assert.equal(responded, false);
});

test("copilot.respondToSuggestion succeeds with write", async () => {
  const caller = copilotRouter.createCaller(makeContext(makeSession(["read", "write"])));
  const result = await caller.respondToSuggestion({ suggestionId: "sug_1", response: "accepted" });
  assert.equal((result as { id: string }).id, "sug_1");
});
