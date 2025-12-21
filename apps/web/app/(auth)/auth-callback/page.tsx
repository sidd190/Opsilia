"use client";

import { useEffect, Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";
import { authStorage } from "@/lib/utils/auth-storage";
import { syncApi } from "@/lib/api/sync";

function AuthCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshUser } = useAuth();
  const [status, setStatus] = useState("Completing authentication...");

  useEffect(() => {
    const handleOAuthCallback = async () => {
      const accessToken = searchParams.get("accessToken");
      const refreshToken = searchParams.get("refreshToken");
      const user = searchParams.get("user");
      const error = searchParams.get("error");
      const message = searchParams.get("message");

      // Handle OAuth errors
      if (error) {
        console.error("OAuth error:", error, message);
        setStatus("Authentication failed");
        setTimeout(() => {
          router.push(`/login?error=${error}&message=${encodeURIComponent(message || "Authentication failed")}`);
        }, 2000);
        return;
      }

      if (accessToken && refreshToken && user) {
        try {
          setStatus("Storing authentication tokens...");
          
          // Use secure auth storage
          authStorage.setTokens({ accessToken, refreshToken });
          localStorage.setItem("user", user);

          document.cookie = `accessToken=${accessToken}; path=/; max-age=${15 * 60}`;
          document.cookie = `refreshToken=${refreshToken}; path=/; max-age=${7 * 24 * 60 * 60}`;

          setStatus("Updating user profile...");
          // Refresh user data to get the latest GitHub connection info
          await refreshUser();

          // Parse user data to check if GitHub was connected
          const userData = JSON.parse(user);
          if (userData.githubUsername || userData.githubId) {
            setStatus("GitHub connected! Upgrading to premium sync...");
            // Trigger instant sync for GitHub OAuth users with better error handling
            try {
              const syncResult = await syncApi.triggerInstantSync();
              if (syncResult.success) {
                setStatus("Premium sync started! Your data is being upgraded...");
              } else {
                setStatus("Connected successfully! Sync will start shortly...");
                console.warn("Sync trigger returned false:", syncResult);
              }
            } catch (syncError: any) {
              console.error("Sync trigger failed:", syncError);
              // Still show success but indicate sync issue
              setStatus("Connected successfully! Please refresh to see updated data.");
            }
          } else {
            setStatus("Authentication complete! Redirecting...");
          }

          // Small delay to show the success message
          setTimeout(() => {
            router.push("/dashboard");
          }, 1500);
        } catch (error) {
          console.error("OAuth callback error:", error);
          setStatus("Authentication failed");
          setTimeout(() => {
            router.push("/login?error=oauth_failed");
          }, 2000);
        }
      } else {
        setStatus("Invalid authentication response");
        setTimeout(() => {
          router.push("/login?error=oauth_failed");
        }, 2000);
      }
    };

    handleOAuthCallback();
  }, [searchParams, router, refreshUser]);

  return (
    <div className="h-screen w-screen flex items-center justify-center bg-gray-50">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
        <p className="text-gray-600">{status}</p>
      </div>
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="h-screen w-screen flex items-center justify-center bg-gray-50">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Loading...</p>
          </div>
        </div>
      }
    >
      <AuthCallbackContent />
    </Suspense>
  );
}
