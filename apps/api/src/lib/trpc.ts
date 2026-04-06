import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import { ZodError } from "zod";
import type { Context } from "../context";
import type { TenantRole } from "@dcop/types";
import type { Resource, Action, UserSession } from "@dcop/types";
import { canAccess, isPlantInScope } from "@dcop/shared";
import { generateId } from "./id";

const t = initTRPC.context<Context>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    const zodIssues = error.code === "BAD_REQUEST" && error.cause instanceof ZodError
      ? error.cause.issues.map((issue) => ({
          path: issue.path,
          message: issue.message,
          code: issue.code,
          ...("validation" in issue ? { validation: issue.validation } : {}),
        }))
      : null;

    return {
      ...shape,
      data: {
        ...shape.data,
        zodIssues,
      },
    };
  },
});

/* ------------------------------------------------------------------ */
/*  Legacy role hierarchy (deprecated — use requirePermission instead)  */
/* ------------------------------------------------------------------ */

const ROLE_HIERARCHY: TenantRole[] = ["viewer", "driver", "plant_manager", "dispatcher", "admin", "owner"];

function getRoleLevel(role: TenantRole): number {
  return ROLE_HIERARCHY.indexOf(role);
}

/* ------------------------------------------------------------------ */
/*  Auth middleware                                                     */
/* ------------------------------------------------------------------ */

const isAuthed = t.middleware(({ ctx, next }) => {
  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "Authentication required." });
  }
  return next({
    ctx: {
      ...ctx,
      user: ctx.user,
    },
  });
});

const isPlatformAdmin = t.middleware(({ ctx, next }) => {
  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "Authentication required." });
  }
  if (ctx.user.platformRole !== "platform_admin") {
    throw new TRPCError({ code: "FORBIDDEN", message: "Platform admin access required." });
  }

  return next({
    ctx: {
      ...ctx,
      user: ctx.user,
    },
  });
});

/* ------------------------------------------------------------------ */
/*  Permission middleware (Phase 2 RBAC)                                */
/* ------------------------------------------------------------------ */

/**
 * Middleware factory that checks a specific resource:action permission.
 * Requires authentication + a resolved RBAC session on context.
 */
export function requirePermission(resource: Resource, action: Action) {
  return t.middleware(({ ctx, next }) => {
    if (!ctx.user || !ctx.membership) {
      throw new TRPCError({ code: "UNAUTHORIZED", message: "Authentication required." });
    }
    if (!ctx.session) {
      throw new TRPCError({ code: "FORBIDDEN", message: "No RBAC session resolved." });
    }
    if (!canAccess(ctx.session, resource, action)) {
      // Fire-and-forget audit log — record the denied access attempt
      try {
        ctx.repositories.auditLog?.append(generateId("aud"), {
          tenantId: ctx.tenantId,
          userId: ctx.session.userId,
          resource,
          action,
          detail: { event: "forbidden", attempted: `${resource}:${action}` },
        })?.catch(() => {});
      } catch { /* audit must not break the response */ }

      throw new TRPCError({
        code: "FORBIDDEN",
        message: `Missing permission: ${resource}:${action}`,
      });
    }
    return next({
      ctx: {
        ...ctx,
        user: ctx.user,
        membership: ctx.membership,
        session: ctx.session,
      },
    });
  });
}

/**
 * Create a procedure that requires a specific resource:action permission.
 * Combines authentication + permission check in one step.
 */
export function permissionProcedure(resource: Resource, action: Action) {
  return t.procedure.use(requirePermission(resource, action));
}

/* ------------------------------------------------------------------ */
/*  Plant scope validation                                             */
/* ------------------------------------------------------------------ */

/** Throw FORBIDDEN if the user's plant scope doesn't include the given plant ID. */
export function assertPlantInScope(session: UserSession, plantId: string) {
  if (!isPlantInScope(session, plantId)) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: `Plant ${plantId} is not in your scope.`,
    });
  }
}

/* ------------------------------------------------------------------ */
/*  Legacy role middleware (deprecated)                                 */
/* ------------------------------------------------------------------ */

/** @deprecated Use requirePermission() instead. Will be removed after Phase 2 migration. */
export function requireRole(minimumRole: TenantRole) {
  return t.middleware(({ ctx, next }) => {
    if (!ctx.user || !ctx.membership) {
      throw new TRPCError({ code: "UNAUTHORIZED", message: "Authentication required." });
    }
    const userLevel = getRoleLevel(ctx.membership.role as TenantRole);
    const requiredLevel = getRoleLevel(minimumRole);
    if (userLevel < requiredLevel) {
      throw new TRPCError({ code: "FORBIDDEN", message: "Insufficient permissions." });
    }
    return next({
      ctx: {
        ...ctx,
        user: ctx.user,
        membership: ctx.membership,
      },
    });
  });
}

/* ------------------------------------------------------------------ */
/*  Exported procedures                                                */
/* ------------------------------------------------------------------ */

export const router = t.router;
export const publicProcedure = t.procedure;
export const authedProcedure = t.procedure.use(isAuthed);
export const platformProcedure = t.procedure.use(isPlatformAdmin);

/** @deprecated Use permissionProcedure("dispatch", "write") instead. */
export const dispatcherProcedure = t.procedure.use(requireRole("dispatcher"));
/** @deprecated Use permissionProcedure("settings", "write") instead. */
export const adminProcedure = t.procedure.use(requireRole("admin"));
/** @deprecated Use permissionProcedure("billing", "write") instead. */
export const billingProcedure = t.procedure.use(requireRole("admin"));
