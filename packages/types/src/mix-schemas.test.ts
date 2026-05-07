import assert from "node:assert/strict";
import test from "node:test";

import { mixCreateSchema, plantMixUpdateSchema } from "./mix-schemas";

const concreteSpecs = {
  psiRating: 4000,
  slumpIn: 4,
  maxAggSizeIn: 0.75,
  airEntrained: true,
  cementType: null,
  maxDrumTimeMin: 90,
};

const asphaltSpecs = {
  binderGrade: "PG 64-22",
  binderContentPct: 5.4,
  targetAirVoidPct: 4,
  vmaPct: 14,
  aggGradation: "12.5mm",
  minPlacementTempF: 275,
};

test("mixCreateSchema accepts valid ready-mix and asphalt contracts", () => {
  assert.equal(
    mixCreateSchema.safeParse({
      code: "RM-4000",
      name: "4000 PSI",
      businessLine: "ready_mix",
      unitOfMeasure: "yd",
      specs: concreteSpecs,
    }).success,
    true,
  );

  assert.equal(
    mixCreateSchema.safeParse({
      code: "SP-12",
      name: "12.5mm Superpave",
      businessLine: "asphalt",
      unitOfMeasure: "ton",
      specs: asphaltSpecs,
    }).success,
    true,
  );
});

test("mixCreateSchema rejects mismatched business line, UOM, and specs", () => {
  assert.equal(
    mixCreateSchema.safeParse({
      code: "RM-BAD",
      name: "Bad Ready Mix",
      businessLine: "ready_mix",
      unitOfMeasure: "yd",
      specs: asphaltSpecs,
    }).success,
    false,
  );

  assert.equal(
    mixCreateSchema.safeParse({
      code: "SP-BAD",
      name: "Bad Asphalt",
      businessLine: "asphalt",
      unitOfMeasure: "yd",
      specs: concreteSpecs,
    }).success,
    false,
  );
});

test("plantMixUpdateSchema rejects plant or mix repoint attempts", () => {
  assert.equal(plantMixUpdateSchema.safeParse({ plantId: "plt_other" }).success, false);
  assert.equal(plantMixUpdateSchema.safeParse({ mixId: "mix_other" }).success, false);
  assert.equal(plantMixUpdateSchema.safeParse({ plantMixCode: "RM-4000-N" }).success, true);
});
