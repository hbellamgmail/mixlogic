import { useMemo } from "react";

import type {
  DriverAssignmentViewModel,
  DriverProfileViewModel,
  Plant,
  PlantCoverageViewModel,
  ScheduleAssignment,
  UiTone,
  Worker,
} from "@dcop/types";

import { trpc } from "@/lib/trpc";
import { formatTime24to12, getWeekDates } from "@/lib/date-utils";
import { toast } from "sonner";

export const START_TIME_OPTIONS = [
  { value: "03:00", label: "3:00 AM" },
  { value: "04:00", label: "4:00 AM" },
  { value: "05:00", label: "5:00 AM" },
  { value: "06:00", label: "6:00 AM" },
  { value: "07:00", label: "7:00 AM" },
  { value: "08:00", label: "8:00 AM" },
];

export const OFF_REASON_OPTIONS = [
  { value: "rest_day", label: "Rest Day" },
  { value: "pto", label: "PTO" },
  { value: "sick", label: "Sick" },
  { value: "personal", label: "Personal" },
  { value: "bereavement", label: "Bereavement" },
  { value: "jury_duty", label: "Jury Duty" },
  { value: "union_leave", label: "Union Leave" },
];

const offReasonLabels: Record<string, string> = Object.fromEntries(
  OFF_REASON_OPTIONS.map((o) => [o.value, o.label]),
);

function mapWorkerToProfile(
  worker: Worker,
  plantMap: Map<string, Plant>,
): DriverProfileViewModel {
  const homePlant = plantMap.get(worker.homePlantId);
  const isDriver = worker.workerType === "driver";
  return {
    id: worker.id,
    name: `${worker.firstName} ${worker.lastName}`,
    initials: worker.initials,
    homePlantId: worker.homePlantId,
    homePlantName: homePlant?.name ?? "Unknown",
    defaultStartTime: worker.defaultStartTime,
    defaultStartTimeLabel: formatTime24to12(worker.defaultStartTime),
    hoursRemaining:
      isDriver && worker.hoursDailyLimit != null && worker.hoursUsedToday != null
        ? worker.hoursDailyLimit - worker.hoursUsedToday
        : 11,
    hoursLimit: worker.hoursDailyLimit ?? 11,
    hosWarning:
      isDriver &&
      worker.hoursUsedToday != null &&
      worker.hoursDailyLimit != null &&
      worker.hoursDailyLimit - worker.hoursUsedToday <= 2,
  };
}

function mapAssignment(
  a: ScheduleAssignment,
  workerMap: Map<string, Worker>,
  plantMap: Map<string, Plant>,
  profileMap: Map<string, DriverProfileViewModel>,
): DriverAssignmentViewModel {
  const worker = workerMap.get(a.workerId);
  const profile = profileMap.get(a.workerId);
  const deadheadPlant = a.deadheadPlantId ? plantMap.get(a.deadheadPlantId) : null;
  const assignedPlant = a.assignedPlantId ? plantMap.get(a.assignedPlantId) : null;
  const startTime = a.startTime ?? profile?.defaultStartTime ?? "05:00";

  return {
    id: a.id,
    driverId: a.workerId,
    driverName: worker ? `${worker.firstName} ${worker.lastName}` : "Unknown",
    driverInitials: worker?.initials ?? "??",
    date: a.date,
    startTime,
    startTimeLabel: formatTime24to12(startTime),
    deadheadPlantId: a.deadheadPlantId ?? profile?.homePlantId ?? "",
    deadheadPlantName: deadheadPlant?.name ?? profile?.homePlantName ?? "—",
    assignedPlantId: a.assignedPlantId ?? profile?.homePlantId ?? "",
    assignedPlantName: assignedPlant?.name ?? profile?.homePlantName ?? "—",
    isOff: a.isOff,
    offReason: a.offReason,
    offReasonLabel: a.offReason ? (offReasonLabels[a.offReason] ?? a.offReason) : null,
    isModified:
      !a.isOff &&
      (startTime !== (profile?.defaultStartTime ?? "05:00") ||
        a.assignedPlantId !== (profile?.homePlantId ?? null)),
  };
}

interface UseScheduleOptions {
  selectedDate: string;
}

export function useSchedule({ selectedDate }: UseScheduleOptions) {
  const utils = trpc.useUtils();
  const weekDates = useMemo(() => getWeekDates(selectedDate), [selectedDate]);

  // Queries
  const assignmentsQuery = trpc.schedule.listByDateRange.useQuery({
    startDate: weekDates[0],
    endDate: weekDates[6],
  });
  const coverageQuery = trpc.schedule.coverage.useQuery({ date: selectedDate });
  const demandsQuery = trpc.schedule.listDemandsByRange.useQuery({
    startDate: weekDates[0],
    endDate: weekDates[6],
  });
  const workersQuery = trpc.worker.list.useQuery();
  const plantsQuery = trpc.plant.list.useQuery();

  // Lookup maps
  const plantMap = useMemo(() => {
    const m = new Map<string, Plant>();
    for (const p of plantsQuery.data ?? []) m.set(p.id, p);
    return m;
  }, [plantsQuery.data]);

  const workerMap = useMemo(() => {
    const m = new Map<string, Worker>();
    for (const w of workersQuery.data ?? []) m.set(w.id, w);
    return m;
  }, [workersQuery.data]);

  // Profiles (drivers only)
  const profiles = useMemo(() => {
    const drivers = (workersQuery.data ?? []).filter((w) => w.workerType === "driver" && w.status === "active");
    return drivers.map((w) => mapWorkerToProfile(w, plantMap));
  }, [workersQuery.data, plantMap]);

  const profileMap = useMemo(() => {
    const m = new Map<string, DriverProfileViewModel>();
    for (const p of profiles) m.set(p.id, p);
    return m;
  }, [profiles]);

  // Assignments mapped to view models
  const assignments = useMemo(() => {
    return (assignmentsQuery.data ?? []).map((a) =>
      mapAssignment(a, workerMap, plantMap, profileMap),
    );
  }, [assignmentsQuery.data, workerMap, plantMap, profileMap]);

  // Coverage mapped to view models
  const coverage = useMemo((): PlantCoverageViewModel[] => {
    if (!coverageQuery.data) return [];
    return coverageQuery.data
      .filter((item) => item.workerType === "driver")
      .map((c) => {
      const plant = plantMap.get(c.plantId);
      const tone: UiTone = c.gap >= 0 ? "success" : c.gap >= -1 ? "warning" : "danger";
      return {
        plantId: c.plantId,
        plantName: plant?.name ?? "Unknown",
        driversNeeded: c.workersNeeded,
        driversAssigned: c.workersAssigned,
        gap: c.gap,
        tone,
      };
      });
  }, [coverageQuery.data, plantMap]);

  // Demands by plant/date for the demand grid
  const demandsByPlantDate = useMemo(() => {
    const m = new Map<string, Map<string, number>>();
    for (const d of (demandsQuery.data ?? []).filter((item) => item.workerType === "driver")) {
      let dateMap = m.get(d.plantId);
      if (!dateMap) { dateMap = new Map(); m.set(d.plantId, dateMap); }
      dateMap.set(d.date, d.workersNeeded);
    }
    return m;
  }, [demandsQuery.data]);

  const assignedByPlantDate = useMemo(() => {
    const m = new Map<string, Map<string, number>>();
    for (const assignment of assignments) {
      if (assignment.isOff || !assignment.assignedPlantId) continue;
      let dateMap = m.get(assignment.assignedPlantId);
      if (!dateMap) {
        dateMap = new Map();
        m.set(assignment.assignedPlantId, dateMap);
      }
      dateMap.set(assignment.date, (dateMap.get(assignment.date) ?? 0) + 1);
    }
    return m;
  }, [assignments]);

  // Plants list for dropdowns
  const plants = useMemo(
    () => (plantsQuery.data ?? []).map((p) => ({ id: p.id, name: p.name })),
    [plantsQuery.data],
  );

  // Mutations
  const invalidateSchedule = () => {
    utils.schedule.listByDateRange.invalidate();
    utils.schedule.coverage.invalidate();
    utils.schedule.listDemandsByRange.invalidate();
  };

  const updateAssignmentMut = trpc.schedule.updateAssignment.useMutation({
    onSuccess: () => { invalidateSchedule(); toast.success("Assignment updated."); },
    onError: (err) => toast.error(err.message ?? "Failed to update assignment."),
  });
  const toggleOffMut = trpc.schedule.toggleOff.useMutation({
    onSuccess: () => { invalidateSchedule(); toast.success("Off status updated."); },
    onError: (err) => toast.error(err.message ?? "Failed to update off status."),
  });
  const upsertAssignmentMut = trpc.schedule.upsertAssignment.useMutation({
    onSuccess: () => { invalidateSchedule(); toast.success("Driver assigned."); },
    onError: (err) => toast.error(err.message ?? "Failed to assign driver."),
  });
  const upsertDemandMut = trpc.schedule.upsertDemand.useMutation({
    onSuccess: () => { invalidateSchedule(); toast.success("Demand updated."); },
    onError: (err) => toast.error(err.message ?? "Failed to update demand."),
  });
  const applyRosterTemplatesMut = trpc.schedule.applyRosterTemplates.useMutation({
    onSuccess: () => { invalidateSchedule(); toast.success("Roster templates applied."); },
    onError: (err) => toast.error(err.message ?? "Failed to apply roster templates."),
  });
  const applyDemandTemplateMut = trpc.schedule.applyDemandTemplate.useMutation({
    onSuccess: () => { invalidateSchedule(); toast.success("Demand template applied."); },
    onError: (err) => toast.error(err.message ?? "Failed to apply demand template."),
  });
  const bulkUpsertMut = trpc.schedule.bulkUpsert.useMutation({
    onSuccess: () => { invalidateSchedule(); toast.success("Day copied."); },
    onError: (err) => toast.error(err.message ?? "Failed to copy day."),
  });
  const deleteAssignmentMut = trpc.schedule.deleteAssignment.useMutation({
    onSuccess: () => { invalidateSchedule(); toast.success("Assignment cleared."); },
    onError: (err) => toast.error(err.message ?? "Failed to clear assignment."),
  });

  return {
    profiles,
    assignments,
    coverage,
    plants,
    weekDates,
    demandsByPlantDate,
    assignedByPlantDate,
    isLoading:
      assignmentsQuery.isLoading ||
      workersQuery.isLoading ||
      plantsQuery.isLoading ||
      coverageQuery.isLoading ||
      demandsQuery.isLoading,
    error: assignmentsQuery.error || workersQuery.error || plantsQuery.error || coverageQuery.error || demandsQuery.error,

    // Pending states
    isAssigning: upsertAssignmentMut.isPending,
    isUpdating: updateAssignmentMut.isPending,
    isTogglingOff: toggleOffMut.isPending,
    isUpsertingDemand: upsertDemandMut.isPending,
    isApplyingRosterTemplates: applyRosterTemplatesMut.isPending,
    isApplyingDemandTemplate: applyDemandTemplateMut.isPending,
    isCopying: bulkUpsertMut.isPending,
    isDeletingAssignment: deleteAssignmentMut.isPending,

    updateAssignment: (
      assignmentId: string,
      updates: { startTime?: string | null; assignedPlantId?: string | null; isOff?: boolean; offReason?: string | null },
    ) =>
      updateAssignmentMut.mutateAsync({
        assignmentId,
        ...updates,
        offReason: (updates.offReason as "pto" | "sick" | "personal" | "rest_day" | "bereavement" | "jury_duty" | "union_leave" | "suspension" | "unscheduled" | null | undefined),
        deadheadPlantId: updates.assignedPlantId ?? undefined,
      }),

    toggleOff: (assignmentId: string, isOff: boolean, offReason?: string | null) =>
      toggleOffMut.mutateAsync({
        assignmentId,
        isOff,
        offReason: isOff ? ((offReason as "pto" | "sick" | "personal" | "rest_day" | "bereavement" | "jury_duty" | "union_leave") ?? "rest_day") : null,
      }),

    createAssignment: (input: {
      workerId: string;
      date: string;
      assignedPlantId?: string | null;
      startTime?: string | null;
      isOff?: boolean;
      offReason?: string | null;
    }) => {
      const profile = profileMap.get(input.workerId);
      const assignedPlantId = input.assignedPlantId ?? profile?.homePlantId ?? null;
      return upsertAssignmentMut.mutateAsync({
        workerId: input.workerId,
        date: input.date,
        isOff: input.isOff ?? false,
        offReason: input.isOff
          ? ((input.offReason as "pto" | "sick" | "personal" | "rest_day" | "bereavement" | "jury_duty" | "union_leave") ?? "rest_day")
          : null,
        startTime: input.isOff ? null : input.startTime ?? profile?.defaultStartTime ?? "05:00",
        deadheadPlantId: input.isOff ? null : assignedPlantId,
        assignedPlantId: input.isOff ? null : assignedPlantId,
        status: "scheduled",
        source: "manual",
      });
    },

    assignDriver: (workerId: string, date: string, plantId?: string, startTime?: string) => {
      const profile = profileMap.get(workerId);
      return upsertAssignmentMut.mutateAsync({
        workerId,
        date,
        isOff: false,
        startTime: startTime ?? profile?.defaultStartTime ?? "05:00",
        deadheadPlantId: plantId ?? profile?.homePlantId,
        assignedPlantId: plantId ?? profile?.homePlantId,
        status: "scheduled",
        source: "manual",
      });
    },

    deleteAssignment: (assignmentId: string) =>
      deleteAssignmentMut.mutateAsync({ assignmentId }),

    upsertDemand: (plantId: string, date: string, workersNeeded: number) =>
      upsertDemandMut.mutateAsync({ plantId, date, workersNeeded, workerType: "driver" }),

    applyRosterTemplates: (templateIds: string[], startDate: string, endDate: string) =>
      applyRosterTemplatesMut.mutateAsync({ templateIds, startDate, endDate }),

    applyDemandTemplate: (templateId: string, startDate: string, endDate: string) =>
      applyDemandTemplateMut.mutateAsync({ templateId, startDate, endDate }),

    bulkUpsert: (assignments: Parameters<typeof bulkUpsertMut.mutateAsync>[0]) =>
      bulkUpsertMut.mutateAsync(assignments),
  };
}
