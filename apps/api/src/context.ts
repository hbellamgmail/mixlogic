import {
  createAreaRepository,
  createDispatcherRepository,
  createFleetConfigRepository,
  createMembershipRepository,
  createPlantConfigRepository,
  createTenantRepository,
  createUserRepository,
  type AreaRepository,
  type DatabaseClients,
  type DispatcherRepository,
  type FleetConfigRepository,
  type PlantConfigRepository,
  type TenantMembershipRepository,
  type TenantRepository,
  type UserRepository,
} from "@dcop/db";

import type { TenantMembership, User } from "@dcop/types";
import type { ApiEnv } from "./config";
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
    fleetConfig: FleetConfigRepository;
    membership: TenantMembershipRepository;
    plantConfig: PlantConfigRepository;
    tenant: TenantRepository;
    user: UserRepository;
  };
  state: ApiRuntimeState;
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
    fleetConfig: createFleetConfigRepository(args.clients),
    membership: createMembershipRepository(args.clients),
    plantConfig: createPlantConfigRepository(args.clients),
    tenant: createTenantRepository(args.clients),
    user: createUserRepository(args.clients),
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
  };
}
