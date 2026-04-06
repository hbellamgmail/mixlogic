import { WorkOS } from "@workos-inc/node";

import {
  createUserRepository,
  createMembershipRepository,
  type DatabaseClients,
  type TenantMembershipRepository,
  type UserRepository,
} from "@dcop/db";
import type { User } from "@dcop/types";

import type { ApiEnv } from "../config";
import { createLogger } from "@dcop/shared";
import { classifyMembershipAccess } from "./membership-access";

const logger = createLogger("workos");

/* ------------------------------------------------------------------ */
/*  WorkOS client singleton                                            */
/* ------------------------------------------------------------------ */

let workosInstance: WorkOS | null = null;

function getWorkOS(env: ApiEnv): WorkOS {
  if (!workosInstance) {
    if (!env.WORKOS_API_KEY) throw new Error("WORKOS_API_KEY is not configured");
    workosInstance = new WorkOS(env.WORKOS_API_KEY, { clientId: env.WORKOS_CLIENT_ID });
  }
  return workosInstance;
}

/* ------------------------------------------------------------------ */
/*  Auth URL helpers                                                   */
/* ------------------------------------------------------------------ */

export function getAuthorizationUrl(env: ApiEnv): string {
  const workos = getWorkOS(env);
  if (!env.WORKOS_CLIENT_ID || !env.WORKOS_REDIRECT_URI) {
    throw new Error("WORKOS_CLIENT_ID and WORKOS_REDIRECT_URI must be configured");
  }
  return workos.userManagement.getAuthorizationUrl({
    provider: "authkit",
    clientId: env.WORKOS_CLIENT_ID,
    redirectUri: env.WORKOS_REDIRECT_URI,
  });
}

/* ------------------------------------------------------------------ */
/*  Code exchange → sealed session                                     */
/* ------------------------------------------------------------------ */

export async function exchangeCodeForSession(env: ApiEnv, code: string) {
  const workos = getWorkOS(env);
  if (!env.WORKOS_CLIENT_ID || !env.WORKOS_COOKIE_PASSWORD) {
    throw new Error("WORKOS_CLIENT_ID and WORKOS_COOKIE_PASSWORD must be configured");
  }
  const result = await workos.userManagement.authenticateWithCode({
    clientId: env.WORKOS_CLIENT_ID,
    code,
    session: {
      sealSession: true,
      cookiePassword: env.WORKOS_COOKIE_PASSWORD,
    },
  });
  return {
    user: result.user,
    sealedSession: result.sealedSession as string,
  };
}

/* ------------------------------------------------------------------ */
/*  Load sealed session from cookie                                    */
/* ------------------------------------------------------------------ */

export function loadSession(env: ApiEnv, cookieValue: string) {
  const workos = getWorkOS(env);
  if (!env.WORKOS_COOKIE_PASSWORD) {
    throw new Error("WORKOS_COOKIE_PASSWORD must be configured");
  }
  return workos.userManagement.loadSealedSession({
    sessionData: cookieValue,
    cookiePassword: env.WORKOS_COOKIE_PASSWORD,
  });
}

/* ------------------------------------------------------------------ */
/*  Session refresh                                                    */
/* ------------------------------------------------------------------ */

export type SessionRefreshResult =
  | { status: "valid" }
  | { status: "refreshed"; sealedSession: string }
  | { status: "expired"; reason: string };

/**
 * Check if a sealed session is still valid; if the access token has expired,
 * attempt a refresh. Returns the new sealed session value when refreshed.
 */
export async function refreshSession(env: ApiEnv, cookieValue: string): Promise<SessionRefreshResult> {
  try {
    const sealed = loadSession(env, cookieValue);
    const authResult = await sealed.authenticate();

    if (authResult.authenticated) {
      return { status: "valid" };
    }

    // Access token expired — try refresh
    logger.info("Access token expired, attempting refresh");
    const refreshResult = await sealed.refresh();

    if (refreshResult.authenticated && refreshResult.sealedSession) {
      logger.info("Session refreshed successfully");
      return { status: "refreshed", sealedSession: refreshResult.sealedSession };
    }

    const reason = !refreshResult.authenticated
      ? (refreshResult as { reason?: string }).reason ?? "unknown"
      : "no_sealed_session";
    logger.warn("Session refresh failed", { reason });
    return { status: "expired", reason };
  } catch (err) {
    logger.error("Session refresh threw", err);
    return { status: "expired", reason: "error" };
  }
}

/* ------------------------------------------------------------------ */
/*  Shared cookie options                                              */
/* ------------------------------------------------------------------ */

export function getSessionCookieOptions(env: ApiEnv) {
  return {
    path: "/",
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "Lax" as const,
    maxAge: 60 * 60 * 24 * 14, // 14 days
  };
}

/* ------------------------------------------------------------------ */
/*  Invite-only user provisioning                                      */
/* ------------------------------------------------------------------ */

interface WorkOSUserProfile {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  profilePictureUrl: string | null;
}

export type ProvisionWorkOSUserResult =
  | { status: "authorized"; user: User }
  | { status: "rejected"; reason: "not_invited" | "no_active_membership" | "revoked_or_suspended" };

/**
 * Strict invite-only provisioning (B2B).
 *
 * Users must be pre-created by an admin in Settings before they can log in.
 * The first admin is seeded via a database migration during tenant onboarding.
 *
 * - If the WorkOS user already has a linked account → update profile, allow login.
 * - If the email matches a pre-created (invited) user → link WorkOS ID, allow login.
 * - Otherwise → reject in production. Non-production may auto-provision for local development.
 *
 * Pending memberships are activated on the first successful sign-in.
 */
export async function provisionWorkOSUser(
  env: ApiEnv,
  clients: DatabaseClients,
  workosUser: WorkOSUserProfile,
  repositories?: {
    user?: UserRepository;
    membership?: TenantMembershipRepository;
  },
  defaultTenantId?: string,
): Promise<ProvisionWorkOSUserResult> {
  const userRepo = repositories?.user ?? createUserRepository(clients);
  const membershipRepo = repositories?.membership ?? createMembershipRepository(clients);

  const displayName = [workosUser.firstName, workosUser.lastName].filter(Boolean).join(" ") || workosUser.email;

  // 1. Look up by workos_user_id (returning user)
  let user = await userRepo.getByWorkosId(workosUser.id);

  if (user) {
    // Update last login + sync profile
    user = (await userRepo.linkWorkosUser(user.id, workosUser.id, {
      name: displayName,
      avatarUrl: workosUser.profilePictureUrl ?? null,
    }))!;
  } else {
    // 2. Look up by email
    user = await userRepo.getByEmail(workosUser.email);

    if (user) {
      // Link WorkOS ID to pre-created user
      user = (await userRepo.linkWorkosUser(user.id, workosUser.id, {
        name: displayName,
        avatarUrl: workosUser.profilePictureUrl ?? null,
      }))!;
    } else {
      if (env.NODE_ENV === "production") {
        return { status: "rejected", reason: "not_invited" };
      }

      // Auto-provision remains available in non-production environments only.
      const id = `usr_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
      user = await userRepo.create(id, {
        email: workosUser.email,
        name: displayName,
        workosUserId: workosUser.id,
        avatarUrl: workosUser.profilePictureUrl ?? null,
      });

      if (defaultTenantId) {
        await membershipRepo.create(
          `mem_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`,
          defaultTenantId,
          {
            userId: user.id,
            role: "admin",
          },
          null,
        );
      }
    }
  }

  let memberships = await membershipRepo.listByUser(user.id);
  if (memberships.some((membership) => membership.status === "pending")) {
    await membershipRepo.activatePendingForUser(user.id);
    memberships = await membershipRepo.listByUser(user.id);
  }

  const accessIssue = classifyMembershipAccess(memberships);
  if (accessIssue) {
    return { status: "rejected", reason: accessIssue };
  }

  return { status: "authorized", user };
}
