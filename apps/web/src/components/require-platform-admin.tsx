import { useEffect, useRef, type ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { toast } from "sonner";

import { useAuth } from "@/hooks/use-auth";

interface RequirePlatformAdminProps {
  children: ReactNode;
}

export function RequirePlatformAdmin({ children }: RequirePlatformAdminProps) {
  const { isLoading, isPlatformAdmin } = useAuth();
  const toasted = useRef(false);

  useEffect(() => {
    if (!isLoading && !isPlatformAdmin && !toasted.current) {
      toasted.current = true;
      toast.error("Access denied", {
        description: "Platform admin access is required to view that area.",
      });
    }
  }, [isLoading, isPlatformAdmin]);

  if (isLoading) return null;
  if (!isPlatformAdmin) {
    return <Navigate replace to="/" />;
  }

  return <>{children}</>;
}
