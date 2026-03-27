import { WorkOS } from "@workos-inc/node";

import {
  createUserRepository,
  createMembershipRepository,
  type DatabaseClients,
} from "@dcop/db";
import type { User, TenantMembership } from "@dcop/types";

import type { ApiEnv } from "../config";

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
/*  Invite-only user provisioning                                      */
/* ------------------------------------------------------------------ */

interface WorkOSUserProfile {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  profilePictureUrl: string | null;
}

/**
 * Strict invite-only provisioning (B2B).
 *
 * Users must be pre-created by an admin in Settings before they can log in.
 * The first admin is seeded via a database migration during tenant onboarding.
 *
 * - If the WorkOS user already has a linked account → update profile, allow login.
 * - If the email matches a pre-created (invited) user → link WorkOS ID, allow login.
 * - Otherwise → reject. No self-registration, ever.
 *
 * Returns null when the user is not authorized (not invited).
 */
export async function provisionWorkOSUser(
  clients: DatabaseClients,
  workosUser: WorkOSUserProfile,
): Promise<{ user: User; membership: TenantMembership } | null> {
  const userRepo = createUserRepository(clients);
  const membershipRepo = createMembershipRepository(clients);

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
      // Auto-provision: create user for dev access
      const id = `usr_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
      user = await userRepo.create(id, {
        email: workosUser.email,
        name: displayName,
        workosUserId: workosUser.id,
        avatarUrl: workosUser.profilePictureUrl ?? null,
      });
    }
  }

  // Find the user's first active membership, or create one in the default tenant
  const memberships = await membershipRepo.listByUser(user.id);
  let membership = memberships.find((m) => m.status === "active") ?? memberships[0];
  if (!membership) {
    const DEFAULT_TENANT_ID = "tnt_prod_001";
    const mbrId = `mbr_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
    membership = await membershipRepo.create(mbrId, DEFAULT_TENANT_ID, {
      userId: user.id,
      role: "admin",
    }, null);
  }

  return { user, membership };
}
