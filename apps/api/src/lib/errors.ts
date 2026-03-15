import { TRPCError } from "@trpc/server";

export function throwNotFound(entity: string, id: string): never {
  throw new TRPCError({
    code: "NOT_FOUND",
    message: `${entity} ${id} not found.`,
  });
}

export function handleUniqueConstraint(err: unknown, message: string): never {
  if (err instanceof Error && err.message.includes("unique")) {
    throw new TRPCError({ code: "CONFLICT", message });
  }
  throw err;
}

export function assertTenantOwnership<T extends { tenantId: string }>(
  entity: T | null,
  tenantId: string,
  entityName: string,
  id: string,
): T {
  if (!entity || entity.tenantId !== tenantId) {
    throwNotFound(entityName, id);
  }
  return entity;
}
