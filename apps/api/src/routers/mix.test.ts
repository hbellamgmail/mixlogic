import assert from "node:assert/strict";
import test from "node:test";

import type { MixRecipeComparison, PlantMix, UserSession } from "@dcop/types";
import { TRPCError } from "@trpc/server";

import type { Context } from "../context";
import { mixRouter } from "./mix";

function makePlantMix(overrides: Partial<PlantMix> = {}): PlantMix {
  return {
    id: "pmx_1",
    tenantId: "tenant_1",
    plantId: "plt_local",
    mixId: "mix_1",
    plantMixCode: "RM-4000-N",
    materialCostPerUnit: null,
    plantPricePerUnit: null,
    available: true,
    seasonal: false,
    seasonStart: null,
    seasonEnd: null,
    dotApproved: false,
    dotJmfNumber: null,
    dotApprovalExpiry: null,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    deletedAt: null,
    ...overrides,
  };
}

function makeSession(overrides: Partial<UserSession> = {}): UserSession {
  return {
    userId: "usr_1",
    membershipId: "mem_1",
    tenantId: "tenant_1",
    email: "test@test.dev",
    name: "Test User",
    roles: [],
    plantScope: "all",
    effectivePermissions: {
      mix_designs: ["read", "write", "delete"],
    },
    ...overrides,
  };
}

function makeContext(overrides?: {
  session?: UserSession;
  plantMix?: PlantMix | null;
  onListMaterials?: () => void;
  onReplaceAll?: () => void;
  replaceAllError?: Error;
  onUpdatePlantMix?: () => void;
  onRecipeComparison?: (scopedPlantIds?: string[]) => void;
}) {
  const repositories = {
    mix: {
      getById: async () => ({
        id: "mix_1",
        tenantId: "tenant_1",
        externalId: null,
        code: "RM-4000",
        name: "4000 PSI",
        businessLine: "ready_mix",
        status: "active",
        specs: {
          psiRating: 4000,
          slumpIn: 4,
          maxAggSizeIn: 0.75,
          airEntrained: false,
          cementType: null,
          maxDrumTimeMin: 90,
        },
        specType: "performance",
        dotSpec: null,
        category: null,
        tags: [],
        specialInstructions: null,
        listPricePerUnit: null,
        unitOfMeasure: "yd",
        sortOrder: 0,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        updatedAt: new Date("2026-01-01T00:00:00.000Z"),
        deletedAt: null,
      }),
      getCatalogSummary: async () => ({ total: 1, readyMix: 1, asphalt: 0, active: 1, withPrice: 0 }),
      getRecipeComparison: async (_mixId: string, _tenantId: string, scopedPlantIds?: string[]): Promise<MixRecipeComparison> => {
        overrides?.onRecipeComparison?.(scopedPlantIds);
        return { mixId: "mix_1", plantRecipes: [] };
      },
      listByTenant: async () => [],
      listCatalogPage: async () => ({
        items: [],
        page: 1,
        pageSize: 50,
        totalItems: 0,
        totalPages: 1,
        hasPrevious: false,
        hasNext: false,
      }),
      create: async () => {
        throw new Error("not used");
      },
      update: async () => {
        throw new Error("not used");
      },
      softDelete: async () => true,
    },
    plant: {
      getById: async () => ({ id: "plt_local" }),
    },
    plantMix: {
      getById: async () => (overrides && "plantMix" in overrides ? overrides.plantMix : makePlantMix()),
      listByPlant: async () => [],
      listByMix: async () => [],
      create: async () => makePlantMix(),
      update: async () => {
        overrides?.onUpdatePlantMix?.();
        return makePlantMix();
      },
      delete: async () => true,
    },
    plantMixMaterial: {
      listByPlantMix: async () => {
        overrides?.onListMaterials?.();
        return [];
      },
      replaceAll: async () => {
        overrides?.onReplaceAll?.();
        if (overrides?.replaceAllError) throw overrides.replaceAllError;
        return [];
      },
    },
  } as unknown as Context["repositories"];

  return {
    env: {} as Context["env"],
    requestedTenantId: "tenant_1",
    tenantId: "tenant_1",
    tenantSelectionRequired: false,
    user: { id: "usr_1" } as Context["user"],
    membership: { role: "dispatcher" } as Context["membership"],
    clients: {} as Context["clients"],
    repositories,
    state: {} as Context["state"],
    session: overrides?.session ?? makeSession(),
    publish: () => undefined,
  } as Context;
}

test("mix.plantMix.materials.list returns not found before cross-tenant recipe reads", async () => {
  let materialRead = false;
  const caller = mixRouter.createCaller(makeContext({
    plantMix: null,
    onListMaterials: () => {
      materialRead = true;
    },
  }));

  await assert.rejects(
    () => caller.plantMix.materials.list({ plantMixId: "pmx_other_tenant" }),
    (error: unknown) => error instanceof TRPCError && error.code === "NOT_FOUND",
  );
  assert.equal(materialRead, false);
});

test("mix.plantMix.materials.list rejects out-of-scope plant recipes before recipe reads", async () => {
  let materialRead = false;
  const caller = mixRouter.createCaller(makeContext({
    session: makeSession({ plantScope: ["plt_local"] }),
    plantMix: makePlantMix({ plantId: "plt_other" }),
    onListMaterials: () => {
      materialRead = true;
    },
  }));

  await assert.rejects(
    () => caller.plantMix.materials.list({ plantMixId: "pmx_other_plant" }),
    (error: unknown) => error instanceof TRPCError && error.code === "FORBIDDEN",
  );
  assert.equal(materialRead, false);
});

test("mix.plantMix.materials.replace returns bad request for invalid recipe material sets", async () => {
  const caller = mixRouter.createCaller(makeContext({
    replaceAllError: new Error("Recipe materials must belong to the same tenant and plant as the plant recipe."),
  }));

  await assert.rejects(
    () => caller.plantMix.materials.replace({
      plantMixId: "pmx_1",
      items: [{ plantMaterialId: "pm_wrong", quantityPerUnit: 1, quantityUom: "lbs", sortOrder: 0 }],
    }),
    (error: unknown) => error instanceof TRPCError && error.code === "BAD_REQUEST",
  );
});

test("mix.plantMix.update rejects plant and mix repoint attempts", async () => {
  let updated = false;
  const caller = mixRouter.createCaller(makeContext({
    onUpdatePlantMix: () => {
      updated = true;
    },
  }));

  await assert.rejects(
    () => caller.plantMix.update({ plantMixId: "pmx_1", plantId: "plt_other" } as never),
    (error: unknown) => error instanceof TRPCError && error.code === "BAD_REQUEST",
  );
  await assert.rejects(
    () => caller.plantMix.update({ plantMixId: "pmx_1", mixId: "mix_other" } as never),
    (error: unknown) => error instanceof TRPCError && error.code === "BAD_REQUEST",
  );
  assert.equal(updated, false);
});

test("mix.recipeComparison passes scoped plant IDs to the repository", async () => {
  let receivedScope: string[] | undefined;
  const caller = mixRouter.createCaller(makeContext({
    session: makeSession({ plantScope: ["plt_local", "plt_second"] }),
    onRecipeComparison: (scopedPlantIds) => {
      receivedScope = scopedPlantIds;
    },
  }));

  await caller.recipeComparison({ mixId: "mix_1" });
  assert.deepEqual(receivedScope, ["plt_local", "plt_second"]);
});
