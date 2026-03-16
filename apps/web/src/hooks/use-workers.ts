import type { Plant, UiTone, Worker, WorkerConfigViewModel, WorkerCreateInput, WorkerUpdateInput } from "@dcop/types";

import { trpc } from "@/lib/trpc";
import { formatLastUpdate } from "@/lib/format";

const workerTypeLabels: Record<string, string> = {
  driver: "Driver",
  maintenance: "Maintenance",
  support: "Support",
  yard: "Yard",
};

const statusToneMap: Record<string, UiTone> = {
  active: "success",
  inactive: "neutral",
  on_leave: "warning",
};

function computeExpiryStatus(expiry: Date | null): "current" | "expiring_soon" | "expired" | "none" {
  if (!expiry) return "none";
  const now = new Date();
  const daysUntil = (new Date(expiry).getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
  if (daysUntil < 0) return "expired";
  if (daysUntil < 30) return "expiring_soon";
  return "current";
}

function mapWorkerToViewModel(worker: Worker, plantLookup: Map<string, Plant>): WorkerConfigViewModel {
  const homePlant = plantLookup.get(worker.homePlantId);
  const isDriver = worker.workerType === "driver";

  return {
    id: worker.id,
    firstName: worker.firstName,
    lastName: worker.lastName,
    name: `${worker.firstName} ${worker.lastName}`,
    initials: worker.initials,
    externalId: worker.externalId,
    workerType: worker.workerType,
    workerTypeLabel: workerTypeLabels[worker.workerType] ?? worker.workerType,
    status: worker.status,
    statusTone: statusToneMap[worker.status] ?? "neutral",

    // Contact
    phone: worker.phone,
    email: worker.email,
    emergencyContactName: worker.emergencyContactName,
    emergencyContactPhone: worker.emergencyContactPhone,

    // License
    cdlNumber: worker.cdlNumber,
    cdlExpiry: worker.cdlExpiry,
    cdlExpiryStatus: computeExpiryStatus(worker.cdlExpiry),
    medicalCertExpiry: worker.medicalCertExpiry,
    medicalCertStatus: computeExpiryStatus(worker.medicalCertExpiry),

    // Assignment
    homePlantId: worker.homePlantId,
    homePlantName: homePlant?.name ?? "Unknown",
    defaultStartTime: worker.defaultStartTime,

    // HOS
    hoursDailyLimit: worker.hoursDailyLimit,
    hoursWeeklyLimit: worker.hoursWeeklyLimit,
    hoursUsedToday: worker.hoursUsedToday,
    hoursUsedThisWeek: worker.hoursUsedThisWeek,
    hosWarning: isDriver && worker.hoursUsedToday != null && worker.hoursDailyLimit != null
      ? (worker.hoursDailyLimit - worker.hoursUsedToday) <= 2
      : false,

    // Pay & Payroll
    payRateType: worker.payRateType,
    payRate: worker.payRate,
    payrollId: worker.payrollId,
    payrollSystem: worker.payrollSystem,

    // Employment
    hireDate: worker.hireDate,
    certifications: worker.certifications,
    lastUpdateLabel: formatLastUpdate(worker.updatedAt),
  };
}

export function useWorkers() {
  const utils = trpc.useUtils();

  const workersQuery = trpc.worker.list.useQuery();
  const plantsQuery = trpc.plant.list.useQuery();

  const createWorker = trpc.worker.create.useMutation({
    onSuccess: () => utils.worker.list.invalidate(),
  });
  const updateWorkerMut = trpc.worker.update.useMutation({
    onSuccess: () => utils.worker.list.invalidate(),
  });
  const deleteWorkerMut = trpc.worker.delete.useMutation({
    onSuccess: () => utils.worker.list.invalidate(),
  });

  const plantLookup = new Map<string, Plant>();
  for (const plant of plantsQuery.data ?? []) {
    plantLookup.set(plant.id, plant);
  }

  const plants = plantsQuery.data ?? [];

  const workers: WorkerConfigViewModel[] = (workersQuery.data ?? []).map((worker) =>
    mapWorkerToViewModel(worker, plantLookup),
  );

  return {
    workers,
    plants,
    isLoading: workersQuery.isLoading,
    error: workersQuery.error,
    addWorker: (input: WorkerCreateInput) => createWorker.mutateAsync(input),
    updateWorker: (workerId: string, input: WorkerUpdateInput) =>
      updateWorkerMut.mutateAsync({ workerId, ...input }),
    deleteWorker: (workerId: string) => deleteWorkerMut.mutateAsync({ workerId }),
  };
}
