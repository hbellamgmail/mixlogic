import { TRPCError } from "@trpc/server";

export function throwNotFound(entity: string, id: string): never {
  throw new TRPCError({
    code: "NOT_FOUND",
    message: `${entity} ${id} not found.`,
  });
}

export function handleUniqueConstraint(err: unknown, message: string): never {
  if (err instanceof Error) {
    const msg = err.message.toLowerCase();
    const code = (err as unknown as Record<string, unknown>).code;
    if (msg.includes("unique") || msg.includes("duplicate") || code === "23505") {
      throw new TRPCError({ code: "CONFLICT", message });
    }
  }
  // Never leak raw DB errors to the client
  throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "An unexpected error occurred." });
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
