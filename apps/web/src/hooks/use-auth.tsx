import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import type { Resource, Action, UserSession, TenantMembership, User } from "@dcop/types";
import { trpc, setDevEmail, getDevEmail } from "@/lib/trpc";
import { Bot, Loader2 } from "lucide-react";
import { LandingPage } from "@/pages/landing/landing-page";

/* ------------------------------------------------------------------ */
/*  Context shape                                                      */
/* ------------------------------------------------------------------ */

interface AuthContextValue {
  user: User | null;
  membership: TenantMembership | null;
  session: UserSession | null;
  isLoading: boolean;
  /** Check a specific permission. Returns false while loading or unauthenticated. */
  can: (resource: Resource, action: Action) => boolean;
  /** The current plant scope. "all" or array of plant IDs. */
  plantScope: string[] | "all";
  /** Switch the dev user (dev mode only). Updates tRPC headers and refetches. */
  switchDevUser: (email: string) => void;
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
  const [devEmail, setDevEmailState] = useState(getDevEmail);
  const utils = trpc.useUtils();

  const meQuery = trpc.user.me.useQuery(undefined, {
    staleTime: 30 * 1000, // 30 sec — balance between freshness and API load
    retry: 1,
  });

  const user = (meQuery.data as MeResponse | undefined)?.id ? stripSession(meQuery.data as MeResponse) : null;
  const membership = (meQuery.data as MeResponse | undefined)?.membership ?? null;
  const session = (meQuery.data as MeResponse | undefined)?.session ?? null;

  const can = useCallback(
    (resource: Resource, action: Action): boolean => {
      if (!session) return false;
      const actions = session.effectivePermissions[resource];
      return actions?.includes(action) ?? false;
    },
    [session],
  );

  const plantScope = session?.plantScope ?? "all";

  const switchDevUser = useCallback(
    (email: string) => {
      setDevEmail(email);
      setDevEmailState(email);
      // Invalidate everything — new user, new permissions, new data
      utils.invalidate();
    },
    [utils],
  );

  const logout = useCallback(() => {
    window.location.href = "/auth/logout";
  }, []);

  // Show loading spinner while resolving initial auth
  if (meQuery.isLoading) {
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

  // In production, show landing page if unauthenticated
  if (meQuery.error && !import.meta.env.DEV) {
    return <LandingPage />;
  }

  return (
    <AuthContext.Provider value={{ user, membership, session, isLoading: meQuery.isLoading, can, plantScope, switchDevUser, devEmail, logout }}>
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
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

/** The shape returned by user.me (User fields + membership + session). */
interface MeResponse {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  status: string;
  workosUserId: string | null;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  membership: TenantMembership | null;
  session: UserSession | null;
}

/** Extract User fields from the me response (strip membership/session). */
function stripSession(data: MeResponse): User {
  return {
    id: data.id,
    email: data.email,
    name: data.name,
    avatarUrl: data.avatarUrl,
    status: data.status as User["status"],
    workosUserId: data.workosUserId,
    lastLoginAt: data.lastLoginAt,
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
    deletedAt: data.deletedAt,
  };
}
