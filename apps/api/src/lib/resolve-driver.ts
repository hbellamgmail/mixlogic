import type { FleetConfigRepository, ScheduleAssignmentRepository } from "@dcop/db";

/**
 * Resolves the driver for a truck on a given date using the resolution chain:
 *
 * 1. Schedule override for today — a non-off schedule assignment with truckId matching
 * 2. Default driver on truck — trucks.defaultDriverId (long-lived config)
 * 3. null — no driver resolved; dispatcher must pick manually
 *
 * This does NOT consult trucks.driverId (live operational state), which tracks
 * who is physically in the truck during an active delivery.
 */
export async function resolveDriverForTruck(
  truckId: string,
  date: string, // YYYY-MM-DD
  tenantId: string,
  repos: {
    scheduleAssignment: Pick<ScheduleAssignmentRepository, "listByDate">;
    truck: Pick<FleetConfigRepository, "getById">;
  },
): Promise<string | null> {
  // 1. Today's schedule override
  const assignments = await repos.scheduleAssignment.listByDate(tenantId, date);
  const scheduled = assignments.find((a) => a.truckId === truckId && !a.isOff);
  if (scheduled) return scheduled.workerId;

  // 2. Truck's default driver
  const truck = await repos.truck.getById(truckId, tenantId);
  return truck?.defaultDriverId ?? null;
}
