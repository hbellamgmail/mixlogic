import assert from "node:assert/strict";
import test from "node:test";

import { syncOrderStatus } from "./sync-order-status";

function makeRepos(orderOverrides?: Record<string, unknown>, tickets: Record<string, unknown>[] = []) {
  let currentOrder = {
    id: "ord_1",
    status: "scheduled",
    quantityOrdered: 50,
    quantityDelivered: 0,
    ...orderOverrides,
  };

  return {
    repos: {
      order: {
        getById: async () => currentOrder,
        update: async (_orderId: string, _tenantId: string, input: Record<string, unknown>) => {
          currentOrder = { ...currentOrder, ...input };
          return currentOrder;
        },
      },
      ticket: {
        listByOrder: async () => tickets,
      },
    },
    getOrder: () => currentOrder,
  };
}

test("syncOrderStatus completes the order when fulfilled quantity meets ordered quantity", async () => {
  const { repos, getOrder } = makeRepos(
    { status: "in_progress", quantityOrdered: 50 },
    [
      { status: "completed", outcomeType: null, voidedAt: null, quantityYd: 10, fulfilledQuantityYd: 50 },
    ],
  );

  await syncOrderStatus("ord_1", "tenant_1", repos);

  assert.equal(getOrder().status, "completed");
});

test("syncOrderStatus keeps the order in progress when all tickets are terminal but shortfall remains", async () => {
  const { repos, getOrder } = makeRepos(
    { status: "completed", quantityOrdered: 50 },
    [
      { status: "completed", outcomeType: null, voidedAt: null, quantityYd: 10, fulfilledQuantityYd: 20 },
      { status: "completed", outcomeType: "rejected", voidedAt: null, quantityYd: 10, fulfilledQuantityYd: 0 },
      { status: "completed", outcomeType: null, voidedAt: null, quantityYd: 10, fulfilledQuantityYd: 10 },
    ],
  );

  await syncOrderStatus("ord_1", "tenant_1", repos);

  assert.equal(getOrder().status, "in_progress");
});

test("syncOrderStatus cancels the order when all tickets are cancelled or voided and nothing was fulfilled", async () => {
  const { repos, getOrder } = makeRepos(
    { status: "scheduled", quantityOrdered: 20 },
    [
      { status: "assigned", outcomeType: "cancelled", voidedAt: null, quantityYd: 10, fulfilledQuantityYd: 0 },
      { status: "completed", outcomeType: null, voidedAt: new Date(), quantityYd: 10, fulfilledQuantityYd: 10 },
    ],
  );

  await syncOrderStatus("ord_1", "tenant_1", repos);

  assert.equal(getOrder().status, "cancelled");
});

