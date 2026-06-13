import assert from "node:assert/strict";
import test from "node:test";

import type {
  DemandTemplate,
  DemandTemplateDay,
  PlantStaffingDemand,
  ScheduleAssignment,
  ShiftTemplate,
  ShiftTemplateDay,
  Worker,
} from "@dcop/types";

import type { Context } from "../context";
import { scheduleRouter } from "./schedule";

function makeWorker(overrides: Partial<Worker> = {}): Worker {
  return {
    id: "wkr_1",
    tenantId: "tenant_1",
    externalId: null,
    firstName: "Maya",
    lastName: "Lopez",
    initials: "M.L.",
    workerType: "driver",
    status: "active",
    phone: null,
    email: null,
    emergencyContactName: null,
    emergencyContactPhone: null,
    cdlNumber: null,
    cdlExpiry: null,
    medicalCertExpiry: null,
    homePlantId: "plant_north",
    defaultStartTime: "05:00",
    hoursDailyLimit: 14,
    hoursWeeklyLimit: 70,
    hoursUsedToday: 0,
    hoursUsedThisWeek: 0,
    payRateType: "hourly",
    payRate: 0,
    payrollId: null,
    payrollSystem: null,
    hireDate: null,
    certifications: [],
    createdAt: new Date("2026-03-01T00:00:00.000Z"),
    updatedAt: new Date("2026-03-01T00:00:00.000Z"),
    deletedAt: null,
    ...overrides,
  };
}

function makeAssignment(overrides: Partial<ScheduleAssignment> = {}): ScheduleAssignment {
  return {
    id: "asgn_1",
    tenantId: "tenant_1",
    workerId: "wkr_1",
    date: "2026-03-29",
    isOff: false,
    offReason: null,
    startTime: "05:00",
    endTime: null,
    deadheadPlantId: "plant_north",
    assignedPlantId: "plant_north",
    reportPlantId: null,
    truckId: null,
    status: "scheduled",
    source: "template",
    shiftTemplateId: "stpl_1",
    notes: null,
    createdByUserId: "usr_1",
    confirmedAt: null,
    createdAt: new Date("2026-03-01T00:00:00.000Z"),
    updatedAt: new Date("2026-03-01T00:00:00.000Z"),
    deletedAt: null,
    ...overrides,
  };
}

function makeTemplateDay(overrides: Partial<ShiftTemplateDay> = {}): ShiftTemplateDay {
  return {
    id: "stpd_1",
    shiftTemplateId: "stpl_1",
    dayOfWeek: 0,
    startTime: "04:30",
    endTime: "14:30",
    deadheadPlantId: "plant_north",
    assignedPlantId: "plant_north",
    ...overrides,
  };
}

function makeTemplate(overrides: Partial<ShiftTemplate & { days: ShiftTemplateDay[] }> = {}) {
  return {
    id: "stpl_1",
    tenantId: "tenant_1",
    name: "Weekend Driver Template",
    description: null,
    workerType: "driver",
    plantId: "plant_north",
    workerIds: ["wkr_1"],
    effectiveStart: "2026-03-01",
    effectiveEnd: null,
    isActive: true,
    createdByUserId: "usr_1",
    createdAt: new Date("2026-03-01T00:00:00.000Z"),
    updatedAt: new Date("2026-03-01T00:00:00.000Z"),
    deletedAt: null,
    days: [makeTemplateDay()],
    ...overrides,
  };
}

function makeDemandTemplateDay(overrides: Partial<DemandTemplateDay> = {}): DemandTemplateDay {
  return {
    id: "dtpd_1",
    demandTemplateId: "dtpl_1",
    dayOfWeek: 0,
    plantId: "plant_north",
    workersNeeded: 3,
    ...overrides,
  };
}

function makeDemandTemplate(overrides: Partial<DemandTemplate & { days: DemandTemplateDay[] }> = {}) {
  return {
    id: "dtpl_1",
    tenantId: "tenant_1",
    name: "Weekend Demand",
    description: null,
    workerType: "driver",
    effectiveStart: "2026-03-01",
    effectiveEnd: null,
    isActive: true,
    createdByUserId: "usr_1",
    createdAt: new Date("2026-03-01T00:00:00.000Z"),
    updatedAt: new Date("2026-03-01T00:00:00.000Z"),
    deletedAt: null,
    days: [makeDemandTemplateDay()],
    ...overrides,
  };
}

function makeDemand(overrides: Partial<PlantStaffingDemand> = {}): PlantStaffingDemand {
  return {
    id: "psd_1",
    tenantId: "tenant_1",
    plantId: "plant_north",
    date: "2026-03-29",
    workerType: "driver",
    workersNeeded: 2,
    source: "manual",
    demandTemplateId: null,
    notes: null,
    createdByUserId: "usr_1",
    createdAt: new Date("2026-03-01T00:00:00.000Z"),
    updatedAt: new Date("2026-03-01T00:00:00.000Z"),
    ...overrides,
  };
}

function makeContext(overrides?: {
  templatesById?: Record<string, ReturnType<typeof makeTemplate> | null>;
  demandTemplatesById?: Record<string, ReturnType<typeof makeDemandTemplate> | null>;
  assignmentsByRange?: ScheduleAssignment[];
  assignmentsByDate?: ScheduleAssignment[];
  allWorkers?: Worker[];
  allPlants?: { id: string }[];
  allTrucks?: { id: string }[];
  demandsByDate?: Array<{ plantId: string; workerType: PlantStaffingDemand["workerType"]; workersNeeded: number }>;
  demandsByRange?: PlantStaffingDemand[];
  onBulkCreate?: (items: Array<{ id: string; tenantId: string; data: Record<string, unknown>; userId?: string }>) => void;
  onSoftDeleteMany?: (ids: string[]) => void;
  onDemandUpsert?: (input: { id: string; tenantId: string; data: Record<string, unknown>; userId?: string }) => void;
  onDemandDelete?: (ids: string[]) => void;
}) {
  const repositories = {
    shiftTemplate: {
      getById: async (templateId: string) => overrides?.templatesById?.[templateId] ?? null,
    },
    demandTemplate: {
      getById: async (templateId: string) => overrides?.demandTemplatesById?.[templateId] ?? null,
    },
    worker: {
      listByTenant: async () => overrides?.allWorkers ?? [],
    },
    plant: {
      listByTenant: async () => overrides?.allPlants ?? [],
    },
    truck: {
      listByTenant: async () => overrides?.allTrucks ?? [],
    },
    scheduleAssignment: {
      listByDateRange: async () => overrides?.assignmentsByRange ?? [],
      listByDate: async () => overrides?.assignmentsByDate ?? [],
      bulkCreate: async (items: Array<{ id: string; tenantId: string; data: Record<string, unknown>; userId?: string }>) => {
        overrides?.onBulkCreate?.(items);
        return items.map((item, index) =>
          makeAssignment({
            id: item.id,
            workerId: String(item.data.workerId),
            date: String(item.data.date),
            isOff: Boolean(item.data.isOff),
            offReason: (item.data.offReason as ScheduleAssignment["offReason"] | undefined) ?? null,
            startTime: (item.data.startTime as string | null | undefined) ?? null,
            assignedPlantId: (item.data.assignedPlantId as string | null | undefined) ?? null,
            deadheadPlantId: (item.data.deadheadPlantId as string | null | undefined) ?? null,
            shiftTemplateId: (item.data.shiftTemplateId as string | null | undefined) ?? null,
            source: (item.data.source as ScheduleAssignment["source"] | undefined) ?? "template",
            createdAt: new Date(`2026-03-${String(index + 1).padStart(2, "0")}T00:00:00.000Z`),
            updatedAt: new Date(`2026-03-${String(index + 1).padStart(2, "0")}T00:00:00.000Z`),
          }),
        );
      },
      softDeleteMany: async (_tenantId: string, ids: string[]) => {
        overrides?.onSoftDeleteMany?.(ids);
        return ids.length;
      },
    },
    plantStaffingDemand: {
      listByDate: async () =>
        (overrides?.demandsByDate ?? []).map((demand, index) => makeDemand({
          id: `psd_${index + 1}`,
          date: "2026-03-29",
          ...demand,
        })),
      listByDateRange: async () => overrides?.demandsByRange ?? [],
      upsert: async (id: string, tenantId: string, data: Record<string, unknown>, userId?: string) => {
        overrides?.onDemandUpsert?.({ id, tenantId, data, userId });
        return makeDemand({
          id,
          tenantId,
          plantId: String(data.plantId),
          date: String(data.date),
          workerType: data.workerType as PlantStaffingDemand["workerType"],
          workersNeeded: Number(data.workersNeeded),
          source: data.source as PlantStaffingDemand["source"],
          demandTemplateId: (data.demandTemplateId as string | null | undefined) ?? null,
        });
      },
      deleteByIds: async (_tenantId: string, ids: string[]) => {
        overrides?.onDemandDelete?.(ids);
        return ids.length;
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
    session: {
      userId: "usr_1",
      membershipId: "mem_1",
      tenantId: "tenant_1",
      email: "dispatch@demo.dcop.dev",
      name: "Dispatch User",
      roles: [],
      plantScope: "all",
      effectivePermissions: {
        dispatch: ["read", "write"],
      },
    },
    publish: () => undefined,
  } satisfies Context;
}

test("schedule.applyRosterTemplates uses calendar dates instead of UTC-shifted weekdays", async () => {
  const captured: Array<{ id: string; tenantId: string; data: Record<string, unknown>; userId?: string }> = [];
  const caller = scheduleRouter.createCaller(
    makeContext({
      templatesById: {
        stpl_1: makeTemplate({
          workerIds: ["wkr_1"],
          days: [makeTemplateDay({ dayOfWeek: 0, startTime: "04:30" })],
        }),
      },
      allWorkers: [makeWorker()],
      onBulkCreate: (items) => captured.push(...items),
    }),
  );

  await caller.applyRosterTemplates({
    templateIds: ["stpl_1"],
    startDate: "2026-03-29",
    endDate: "2026-03-29",
  });

  assert.equal(captured.length, 1);
  assert.equal(captured[0].data.date, "2026-03-29");
  assert.equal(captured[0].data.isOff, false);
  assert.equal(captured[0].data.startTime, "04:30");
});

test("schedule.applyRosterTemplates only affects template members and preserves manual rows", async () => {
  const captured: Array<{ id: string; tenantId: string; data: Record<string, unknown>; userId?: string }> = [];
  const caller = scheduleRouter.createCaller(
    makeContext({
      templatesById: {
        stpl_1: makeTemplate({
          workerIds: ["wkr_manual", "wkr_member"],
          days: [makeTemplateDay({ dayOfWeek: 2, startTime: "05:00" })],
        }),
      },
      allWorkers: [
        makeWorker({ id: "wkr_manual" }),
        makeWorker({ id: "wkr_member" }),
        makeWorker({ id: "wkr_nonmember" }),
      ],
      assignmentsByRange: [
        makeAssignment({
          workerId: "wkr_manual",
          date: "2026-03-31",
          source: "manual",
          shiftTemplateId: null,
        }),
      ],
      onBulkCreate: (items) => captured.push(...items),
    }),
  );

  await caller.applyRosterTemplates({
    templateIds: ["stpl_1"],
    startDate: "2026-03-31",
    endDate: "2026-03-31",
  });

  assert.equal(captured.length, 1);
  assert.equal(captured[0].data.workerId, "wkr_member");
});

test("schedule.applyDemandTemplate creates template demand rows and preserves manual overrides", async () => {
  const captured: Array<{ id: string; tenantId: string; data: Record<string, unknown>; userId?: string }> = [];
  const caller = scheduleRouter.createCaller(
    makeContext({
      demandTemplatesById: {
        dtpl_1: makeDemandTemplate({
          days: [
            makeDemandTemplateDay({ dayOfWeek: 0, plantId: "plant_south", workersNeeded: 4 }),
            makeDemandTemplateDay({ dayOfWeek: 0, plantId: "plant_north", workersNeeded: 3 }),
          ],
        }),
      },
      demandsByRange: [
        makeDemand({
          id: "psd_manual",
          plantId: "plant_north",
          date: "2026-03-29",
          workersNeeded: 9,
          source: "manual",
        }),
      ],
      onDemandUpsert: (item) => captured.push(item),
    }),
  );

  await caller.applyDemandTemplate({
    templateId: "dtpl_1",
    startDate: "2026-03-29",
    endDate: "2026-03-29",
  });

  assert.equal(captured.length, 1);
  assert.equal(captured[0].data.plantId, "plant_south");
  assert.equal(captured[0].data.source, "template");
});

test("schedule.coverage counts assignments by matching worker type", async () => {
  const caller = scheduleRouter.createCaller(
    makeContext({
      demandsByDate: [
        { plantId: "plant_north", workerType: "driver", workersNeeded: 1 },
      ],
      assignmentsByDate: [
        makeAssignment({ workerId: "wkr_maint", assignedPlantId: "plant_north" }),
      ],
      allWorkers: [
        makeWorker({ id: "wkr_maint", workerType: "maintenance" }),
      ],
    }),
  );

  const coverage = await caller.coverage({ date: "2026-03-29" });

  assert.equal(coverage.length, 1);
  assert.equal(coverage[0].workersAssigned, 0);
  assert.equal(coverage[0].gap, -1);
});

test("schedule.upsertAssignment rejects an assignment referencing a missing plant", async () => {
  const caller = scheduleRouter.createCaller(
    makeContext({ allWorkers: [makeWorker()], allPlants: [] }),
  );
  await assert.rejects(
    () => caller.upsertAssignment({
      workerId: "wkr_1",
      date: "2026-03-29",
      assignedPlantId: "plant_ghost",
    }),
    /Plant plant_ghost/,
  );
});

test("schedule.bulkUpsert rejects the whole batch when any row references a missing truck", async () => {
  let bulkCalled = false;
  const caller = scheduleRouter.createCaller(
    makeContext({
      allWorkers: [makeWorker()],
      allPlants: [{ id: "plant_north" }],
      allTrucks: [],
      onBulkCreate: () => { bulkCalled = true; },
    }),
  );
  await assert.rejects(
    () => caller.bulkUpsert({
      assignments: [
        { workerId: "wkr_1", date: "2026-03-29", assignedPlantId: "plant_north" },
        { workerId: "wkr_1", date: "2026-03-30", truckId: "trk_ghost" },
      ],
    }),
    /Truck trk_ghost/,
  );
  assert.equal(bulkCalled, false);
});
