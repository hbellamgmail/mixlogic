import {
  createAreaRepository,
  createDispatcherRepository,
  createFleetConfigRepository,
  createMembershipRepository,
  createPlantConfigRepository,
  createTenantRepository,
  createUserRepository,
  createWorkerConfigRepository,
  createMaterialConfigRepository,
  createPlantMaterialRepository,
  createMixConfigRepository,
  createPlantMixRepository,
  createPlantMixMaterialRepository,
  createExtraConfigRepository,
  createAdditiveConfigRepository,
  createPriceConfigRepository,
  createCustomerConfigRepository,
  createJobConfigRepository,
  createOrderConfigRepository,
  createTicketConfigRepository,
  createScheduleAssignmentRepository,
  createPlantStaffingDemandRepository,
  createShiftTemplateRepository,
  createSequenceRepository,
  type AreaRepository,
  type DatabaseClients,
  type DispatcherRepository,
  type FleetConfigRepository,
  type PlantConfigRepository,
  type TenantMembershipRepository,
  type TenantRepository,
  type UserRepository,
  type WorkerConfigRepository,
  type MaterialConfigRepository,
  type PlantMaterialRepository,
  type MixConfigRepository,
  type PlantMixRepository,
  type PlantMixMaterialRepository,
  type ExtraConfigRepository,
  type AdditiveConfigRepository,
  type PriceConfigRepository,
  type CustomerConfigRepository,
  type JobConfigRepository,
  type OrderConfigRepository,
  type TicketConfigRepository,
  type ScheduleAssignmentRepository,
  type PlantStaffingDemandRepository,
  type ShiftTemplateRepository,
  type SequenceRepository,
} from "@dcop/db";

import type { TenantMembership, User } from "@dcop/types";
import type { ApiEnv } from "./config";
import { type InvalidateResource, nudgeBus } from "./lib/event-bus";
import type { ApiRuntimeState } from "./state";

export interface Context {
  env: ApiEnv;
  tenantId: string;
  user: User | null;
  membership: TenantMembership | null;
  clients: DatabaseClients;
  repositories: {
    area: AreaRepository;
    dispatcher: DispatcherRepository;
    truck: FleetConfigRepository;
    membership: TenantMembershipRepository;
    plant: PlantConfigRepository;
    tenant: TenantRepository;
    user: UserRepository;
    worker: WorkerConfigRepository;
    material: MaterialConfigRepository;
    plantMaterial: PlantMaterialRepository;
    mix: MixConfigRepository;
    plantMix: PlantMixRepository;
    plantMixMaterial: PlantMixMaterialRepository;
    extra: ExtraConfigRepository;
    additive: AdditiveConfigRepository;
    price: PriceConfigRepository;
    customer: CustomerConfigRepository;
    job: JobConfigRepository;
    order: OrderConfigRepository;
    ticket: TicketConfigRepository;
    scheduleAssignment: ScheduleAssignmentRepository;
    plantStaffingDemand: PlantStaffingDemandRepository;
    shiftTemplate: ShiftTemplateRepository;
    sequence: SequenceRepository;
  };
  state: ApiRuntimeState;
  /** Publish cache invalidation nudge to all connected clients for this tenant. */
  publish: (resources: InvalidateResource[]) => void;
}

export async function createContext(args: {
  env: ApiEnv;
  clients: DatabaseClients;
  request: Request;
  state: ApiRuntimeState;
}): Promise<Context> {
  const tenantId = args.request.headers.get("x-tenant-id") ?? args.state.defaultTenantId;

  const repositories = {
    area: createAreaRepository(args.clients),
    dispatcher: createDispatcherRepository(args.clients),
    truck: createFleetConfigRepository(args.clients),
    membership: createMembershipRepository(args.clients),
    plant: createPlantConfigRepository(args.clients),
    tenant: createTenantRepository(args.clients),
    user: createUserRepository(args.clients),
    worker: createWorkerConfigRepository(args.clients),
    material: createMaterialConfigRepository(args.clients),
    plantMaterial: createPlantMaterialRepository(args.clients),
    mix: createMixConfigRepository(args.clients),
    plantMix: createPlantMixRepository(args.clients),
    plantMixMaterial: createPlantMixMaterialRepository(args.clients),
    extra: createExtraConfigRepository(args.clients),
    additive: createAdditiveConfigRepository(args.clients),
    price: createPriceConfigRepository(args.clients),
    customer: createCustomerConfigRepository(args.clients),
    job: createJobConfigRepository(args.clients),
    order: createOrderConfigRepository(args.clients),
    ticket: createTicketConfigRepository(args.clients),
    scheduleAssignment: createScheduleAssignmentRepository(args.clients),
    plantStaffingDemand: createPlantStaffingDemandRepository(args.clients),
    shiftTemplate: createShiftTemplateRepository(args.clients),
    sequence: createSequenceRepository(args.clients),
  };

  // Dev-mode mock auth: resolve user from x-dev-user-email header
  let user: User | null = null;
  let membership: TenantMembership | null = null;

  const devEmail = args.request.headers.get("x-dev-user-email");
  if (devEmail && args.clients.database.configured) {
    user = await repositories.user.getByEmail(devEmail);
    if (user) {
      membership = await repositories.membership.getByTenantAndUser(tenantId, user.id);
    }
  }

  return {
    env: args.env,
    tenantId,
    user,
    membership,
    clients: args.clients,
    repositories,
    state: args.state,
    publish: (resources) => nudgeBus.publish({ tenantId, resources }),
  };
}
