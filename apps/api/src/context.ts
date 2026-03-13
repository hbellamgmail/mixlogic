import {
  createDispatcherRepository,
  type DatabaseClients,
  type DispatcherRepository,
} from "@dcop/db";

import type { ApiEnv } from "./config";
import type { ApiRuntimeState } from "./state";

export interface Context {
  env: ApiEnv;
  tenantId: string;
  clients: DatabaseClients;
  repositories: {
    dispatcher: DispatcherRepository;
  };
  state: ApiRuntimeState;
}

export function createContext(args: {
  env: ApiEnv;
  clients: DatabaseClients;
  request: Request;
  state: ApiRuntimeState;
}): Context {
  const tenantId = args.request.headers.get("x-tenant-id") ?? args.state.defaultTenantId;

  return {
    env: args.env,
    tenantId,
    clients: args.clients,
    repositories: {
      dispatcher: createDispatcherRepository(args.clients),
    },
    state: args.state,
  };
}
