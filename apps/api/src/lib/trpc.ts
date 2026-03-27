import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import type { Context } from "../context";
import type { TenantRole } from "@dcop/types";
import type { Resource, Action, UserSession } from "@dcop/types";
import { canAccess } from "@dcop/shared";

const t = initTRPC.context<Context>().create({
  transformer: superjson,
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
  if (!ctx.user || !ctx.membership) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "Authentication required." });
  }
  return next({
    ctx: {
      ...ctx,
      user: ctx.user,
      membership: ctx.membership,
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

/** @deprecated Use permissionProcedure("dispatch", "write") instead. */
export const dispatcherProcedure = t.procedure.use(requireRole("dispatcher"));
/** @deprecated Use permissionProcedure("settings", "write") instead. */
export const adminProcedure = t.procedure.use(requireRole("admin"));
/** @deprecated Use permissionProcedure("billing", "write") instead. */
export const billingProcedure = t.procedure.use(requireRole("admin"));
