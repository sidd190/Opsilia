import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";

interface UseRequireAuthReturn {
  isAuthenticated: boolean;
  isLoading: boolean;
}

interface UseRequireRoleReturn {
  user: { id: string; email: string; name: string; role?: string } | null;
  isLoading: boolean;
}

export function useRequireAuth(redirectTo = "/login"): UseRequireAuthReturn {
  const { isAuthenticated, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push(redirectTo);
    }
  }, [isAuthenticated, isLoading, router, redirectTo]);

  return { isAuthenticated, isLoading };
}

export function useRequireRole(
  allowedRoles: string[],
  redirectTo = "/dashboard",
): UseRequireRoleReturn {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && user) {
      // Check if user has required role
      const hasRole = allowedRoles.includes(user.role || "");
      if (!hasRole) {
        router.push(redirectTo);
      }
    }
  }, [user, isLoading, allowedRoles, router, redirectTo]);

  return { user, isLoading };
}
