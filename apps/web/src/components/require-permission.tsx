import { useEffect, useRef, type ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { toast } from "sonner";
import type { Resource, Action } from "@dcop/types";
import { useAuth } from "@/hooks/use-auth";

interface RequirePermissionProps {
  resource: Resource;
  action: Action;
  children: ReactNode;
  /** When true, redirects to "/" with a toast on forbidden. When false, renders nothing. */
  redirect?: boolean;
}

/**
 * Permission guard — use for route wrapping (redirect=true) or inline UI hiding (redirect=false).
 *
 * Route guard:
 *   <RequirePermission resource="fleet" action="read" redirect>
 *     <FleetPage />
 *   </RequirePermission>
 *
 * Inline hiding:
 *   <RequirePermission resource="fleet" action="write">
 *     <Button>Add Truck</Button>
 *   </RequirePermission>
 */
export function RequirePermission({ resource, action, children, redirect }: RequirePermissionProps) {
  const { can, isLoading } = useAuth();
  const toasted = useRef(false);

  const allowed = can(resource, action);

  useEffect(() => {
    if (!isLoading && !allowed && redirect && !toasted.current) {
      toasted.current = true;
      toast.error("Access denied", {
        description: `You don't have permission to access this page.`,
      });
    }
  }, [isLoading, allowed, redirect]);

  if (isLoading) return null;
  if (!allowed && redirect) return <Navigate to="/" replace />;
  if (!allowed) return null;

  return <>{children}</>;
}
