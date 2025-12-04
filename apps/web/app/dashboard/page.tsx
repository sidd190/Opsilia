"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";

export default function DashboardPage() {
  const router = useRouter();
  const { user, isLoading, isAuthenticated } = useAuth();

  useEffect(() => {
    if (!isLoading) {
      if (!isAuthenticated) {
        router.push("/login");
      } else {
        // Redirect based on role from user data stored in localStorage
        const storedUser = localStorage.getItem("user");
        if (storedUser) {
          try {
            const userData = JSON.parse(storedUser);
            const role = userData.role;

            if (role === "DEVELOPER") {
              router.push("/dashboard/developer");
            } else if (role === "EMPLOYER") {
              router.push("/dashboard/recruiter");
            } else {
              // Default to developer if role is not set
              router.push("/dashboard/developer");
            }
          } catch (error) {
            console.error("Error parsing user data:", error);
            router.push("/dashboard/developer");
          }
        } else {
          // Fallback if no stored user
          router.push("/dashboard/developer");
        }
      }
    }
  }, [user, isLoading, isAuthenticated, router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
        <p className="text-gray-600">Redirecting to your dashboard...</p>
      </div>
    </div>
  );
}
