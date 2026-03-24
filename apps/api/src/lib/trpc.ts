import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import type { Context } from "../context";
import type { TenantRole } from "@dcop/types";

const t = initTRPC.context<Context>().create({
  transformer: superjson,
});

const ROLE_HIERARCHY: TenantRole[] = ["viewer", "driver", "plant_manager", "dispatcher", "admin", "owner"];

function getRoleLevel(role: TenantRole): number {
  return ROLE_HIERARCHY.indexOf(role);
}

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

export const router = t.router;
export const publicProcedure = t.procedure;
export const authedProcedure = t.procedure.use(isAuthed);
export const dispatcherProcedure = t.procedure.use(requireRole("dispatcher"));
export const adminProcedure = t.procedure.use(requireRole("admin"));
// Temporary billing boundary: use admin until a dedicated billing role exists.
export const billingProcedure = t.procedure.use(requireRole("admin"));
