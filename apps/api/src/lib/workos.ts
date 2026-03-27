import { WorkOS } from "@workos-inc/node";

import {
  createUserRepository,
  createMembershipRepository,
  createRoleRepository,
  createUserRoleRepository,
  type DatabaseClients,
} from "@dcop/db";
import type { User, TenantMembership } from "@dcop/types";

import type { ApiEnv } from "../config";
import { generateId } from "./id";

/* ------------------------------------------------------------------ */
/*  WorkOS client singleton                                            */
/* ------------------------------------------------------------------ */

let workosInstance: WorkOS | null = null;

function getWorkOS(env: ApiEnv): WorkOS {
  if (!workosInstance) {
    if (!env.WORKOS_API_KEY) throw new Error("WORKOS_API_KEY is not configured");
    workosInstance = new WorkOS(env.WORKOS_API_KEY);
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
/*  User auto-provisioning                                             */
/* ------------------------------------------------------------------ */

interface WorkOSUserProfile {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  profilePictureUrl: string | null;
}

export async function provisionWorkOSUser(
  clients: DatabaseClients,
  workosUser: WorkOSUserProfile,
  defaultTenantId: string,
): Promise<{ user: User; membership: TenantMembership }> {
  const userRepo = createUserRepository(clients);
  const membershipRepo = createMembershipRepository(clients);

  const displayName = [workosUser.firstName, workosUser.lastName].filter(Boolean).join(" ") || workosUser.email;

  // 1. Look up by workos_user_id
  let user = await userRepo.getByWorkosId(workosUser.id);

  if (user) {
    // Update last login + sync profile
    user = (await userRepo.linkWorkosUser(user.id, workosUser.id, {
      name: displayName,
      avatarUrl: workosUser.profilePictureUrl ?? null,
    }))!;
  } else {
    // 2. Look up by email (existing user without WorkOS link)
    user = await userRepo.getByEmail(workosUser.email);

    if (user) {
      // Link WorkOS ID to existing user + sync profile
      user = (await userRepo.linkWorkosUser(user.id, workosUser.id, {
        name: displayName,
        avatarUrl: workosUser.profilePictureUrl ?? null,
      }))!;
    } else {
      // 3. Create new user
      user = await userRepo.create(generateId("usr"), {
        email: workosUser.email,
        name: displayName,
        avatarUrl: workosUser.profilePictureUrl ?? null,
        workosUserId: workosUser.id,
      });
    }
  }

  // Ensure membership exists
  let membership = await membershipRepo.getByTenantAndUser(defaultTenantId, user.id);
  if (!membership) {
    // First user in the tenant becomes admin; everyone else is viewer
    const existingMembers = await membershipRepo.listByTenant(defaultTenantId);
    const isFirstUser = existingMembers.length === 0;
    const assignedRole = isFirstUser ? "admin" : "viewer";

    membership = await membershipRepo.create(
      generateId("mbr"),
      defaultTenantId,
      { userId: user.id, role: assignedRole },
      user.id,
    );

    // Also assign the RBAC role so resolveSession() picks it up
    const roleRepo = createRoleRepository(clients);
    const userRoleRepo = createUserRoleRepository(clients);
    const rbacRole = await roleRepo.getBySlug(defaultTenantId, assignedRole);
    if (rbacRole) {
      await userRoleRepo.assign(generateId("uro"), user.id, rbacRole.id, user.id);
    }
  }

  return { user, membership };
}
