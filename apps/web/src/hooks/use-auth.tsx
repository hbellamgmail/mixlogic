import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import type {
  Action,
  AuthBootstrapResponse,
  AuthTenantMembership,
  Resource,
  User,
  UserSession,
} from "@dcop/types";
import { Bot, Loader2, LogOut } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  clearCurrentActiveTenant,
  getCurrentActiveTenant,
  getStoredActiveTenant,
  rememberActiveTenant,
  setCurrentActiveTenant,
} from "@/lib/active-tenant";
import { trpc, setDevEmail, getDevEmail } from "@/lib/trpc";
import { LandingPage } from "@/pages/landing/landing-page";

/* ------------------------------------------------------------------ */
/*  Context shape                                                      */
/* ------------------------------------------------------------------ */

interface AuthContextValue {
  user: User | null;
  membership: AuthTenantMembership | null;
  memberships: AuthTenantMembership[];
  session: UserSession | null;
  isLoading: boolean;
  tenantSelectionRequired: boolean;
  platformRole: User["platformRole"] | null;
  hasPlatformAccess: boolean;
  isPlatformAdmin: boolean;
  /** Check a specific permission. Returns false while loading or unauthenticated. */
  can: (resource: Resource, action: Action) => boolean;
  /** The current plant scope. "all" or array of plant IDs. */
  plantScope: string[] | "all";
  /** Switch the dev user (dev mode only). Updates tRPC headers and refetches. */
  switchDevUser: (email: string) => void;
  /** Select the active tenant for the current authenticated user. */
  selectTenant: (tenantId: string) => void;
  /** Current dev user email (dev mode only). */
  devEmail: string;
  /** Sign out — redirects to WorkOS logout flow. */
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/* ------------------------------------------------------------------ */
/*  Provider                                                           */
/* ------------------------------------------------------------------ */

export function AuthProvider({ children }: { children: ReactNode }) {
  const location = useLocation();
  const [devEmail, setDevEmailState] = useState(getDevEmail);
  const [bootstrapAttempt, setBootstrapAttempt] = useState<string | null>(null);
  const [isApplyingStoredTenant, setIsApplyingStoredTenant] = useState(false);
  const utils = trpc.useUtils();

  const meQuery = trpc.user.me.useQuery(undefined, {
    staleTime: 30 * 1000,
    retry: 1,
  });

  const bootstrap = meQuery.data as AuthBootstrapResponse | undefined;
  const user = bootstrap?.user ?? null;
  const membership = bootstrap?.activeMembership ?? null;
  const memberships = bootstrap?.memberships ?? [];
  const session = bootstrap?.session ?? null;
  const tenantSelectionRequired = bootstrap?.tenantSelectionRequired ?? false;
  const platformRole = user?.platformRole ?? null;
  const hasPlatformAccess = platformRole === "platform_admin" || platformRole === "platform_support";
  const isPlatformAdmin = platformRole === "platform_admin";
  const isPlatformRoute = location.pathname === "/platform" || location.pathname.startsWith("/platform/");

  useEffect(() => {
    if (!user) {
      clearCurrentActiveTenant();
      setBootstrapAttempt(null);
      setIsApplyingStoredTenant(false);
      return;
    }

    if (membership) {
      rememberActiveTenant(user.id, membership.tenantId);
      setBootstrapAttempt(null);
      setIsApplyingStoredTenant(false);
      return;
    }

    if (tenantSelectionRequired) {
      const storedTenantId = getStoredActiveTenant(user.id);
      const nextAttempt = storedTenantId ? `${user.id}:${storedTenantId}` : null;
      if (
        storedTenantId &&
        getCurrentActiveTenant() !== storedTenantId &&
        bootstrapAttempt !== nextAttempt
      ) {
        setCurrentActiveTenant(storedTenantId);
        setBootstrapAttempt(nextAttempt);
        setIsApplyingStoredTenant(true);
        void utils.invalidate();
        return;
      }
    }

    clearCurrentActiveTenant();
    setIsApplyingStoredTenant(false);
  }, [bootstrapAttempt, membership, tenantSelectionRequired, user, utils]);

  const can = useCallback(
    (resource: Resource, action: Action): boolean => {
      if (!session) return false;
      const actions = session.effectivePermissions[resource];
      return actions?.includes(action) ?? false;
    },
    [session],
  );

  const plantScope = session?.plantScope ?? "all";

  const selectTenant = useCallback(
    (tenantId: string) => {
      if (!user) return;
      rememberActiveTenant(user.id, tenantId);
      setBootstrapAttempt(`${user.id}:${tenantId}`);
      setIsApplyingStoredTenant(true);
      void utils.invalidate();
    },
    [user, utils],
  );

  const switchDevUser = useCallback(
    (email: string) => {
      clearCurrentActiveTenant();
      setBootstrapAttempt(null);
      setIsApplyingStoredTenant(false);
      setDevEmail(email);
      setDevEmailState(email);
      utils.invalidate();
    },
    [utils],
  );

  const logout = useCallback(() => {
    clearCurrentActiveTenant();
    window.location.href = "/auth/logout";
  }, []);

  const activeMemberships = useMemo(
    () => memberships.filter((candidate) => candidate.status === "active"),
    [memberships],
  );

  const accessMessage = useMemo(() => {
    if (memberships.length === 0) {
      return "Your account authenticated successfully, but it does not have access to any tenant yet.";
    }

    const blocked = memberships.every((candidate) =>
      candidate.status === "revoked" || candidate.status === "suspended",
    );
    if (blocked) {
      return "Your tenant access is suspended or revoked. Contact your administrator to restore access.";
    }

    return "Your account does not have an active tenant membership right now.";
  }, [memberships]);

  if (meQuery.isLoading || isApplyingStoredTenant) {
    return <AuthLoadingScreen />;
  }

  if (meQuery.error && !import.meta.env.DEV) {
    return <LandingPage />;
  }

  if (user && !membership && hasPlatformAccess && !isPlatformRoute && !tenantSelectionRequired) {
    return <Navigate replace to="/platform/tenants" />;
  }

  if (user && !membership && tenantSelectionRequired && !(hasPlatformAccess && isPlatformRoute)) {
    return (
      <TenantSelectionScreen
        memberships={activeMemberships}
        onLogout={logout}
        onSelect={selectTenant}
      />
    );
  }

  if (user && !membership && !hasPlatformAccess) {
    return <MembershipAccessScreen message={accessMessage} onLogout={logout} />;
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        membership,
        memberships,
        session,
        isLoading: meQuery.isLoading,
        tenantSelectionRequired,
        platformRole,
        hasPlatformAccess,
        isPlatformAdmin,
        can,
        plantScope,
        switchDevUser,
        selectTenant,
        devEmail,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

/* ------------------------------------------------------------------ */
/*  Hooks                                                              */
/* ------------------------------------------------------------------ */

/** Access the full auth context. Throws if used outside AuthProvider. */
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
  return ctx;
}

/* ------------------------------------------------------------------ */
/*  Screens                                                            */
/* ------------------------------------------------------------------ */

function AuthLoadingScreen() {
  return (
    <div className="flex h-screen items-center justify-center bg-background">
      <div className="flex flex-col items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-foreground text-background">
          <Bot className="h-5 w-5" />
        </div>
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    </div>
  );
}

function TenantSelectionScreen({
  memberships,
  onSelect,
  onLogout,
}: {
  memberships: AuthTenantMembership[];
  onSelect: (tenantId: string) => void;
  onLogout: () => void;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-6 py-12">
      <div className="w-full max-w-xl rounded-lg border bg-card p-6">
        <div className="space-y-2">
          <h1 className="text-xl font-semibold tracking-tight">Choose Your Tenant</h1>
          <p className="text-sm text-muted-foreground">
            Select the tenant you want to work in for this session.
          </p>
        </div>

        <div className="mt-6 space-y-3">
          {memberships.map((candidate) => (
            <button
              key={candidate.id}
              type="button"
              onClick={() => onSelect(candidate.tenantId)}
              className="flex w-full items-start justify-between rounded-lg border px-4 py-3 text-left transition-colors hover:bg-secondary/40"
            >
              <div>
                <p className="text-sm font-medium">{candidate.tenant.name}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {candidate.tenant.slug} · {candidate.role.replaceAll("_", " ")}
                </p>
              </div>
              <span className="text-xs text-muted-foreground">{candidate.tenant.status}</span>
            </button>
          ))}
        </div>

        <div className="mt-6 flex justify-end">
          <Button variant="ghost" onClick={onLogout}>
            <LogOut className="mr-2 h-4 w-4" />
            Sign Out
          </Button>
        </div>
      </div>
    </div>
  );
}

function MembershipAccessScreen({
  message,
  onLogout,
}: {
  message: string;
  onLogout: () => void;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-6 py-12">
      <div className="w-full max-w-lg rounded-lg border bg-card p-6">
        <div className="space-y-2">
          <h1 className="text-xl font-semibold tracking-tight">Access Unavailable</h1>
          <p className="text-sm text-muted-foreground">{message}</p>
        </div>

        <div className="mt-6 flex justify-end">
          <Button variant="ghost" onClick={onLogout}>
            <LogOut className="mr-2 h-4 w-4" />
            Sign Out
          </Button>
        </div>
      </div>
    </div>
  );
}
