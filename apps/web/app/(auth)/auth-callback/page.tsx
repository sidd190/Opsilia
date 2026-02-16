"use client";

import { useEffect, Suspense, useState, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";
import { authStorage } from "@/lib/utils/auth-storage";
import { syncApi } from "@/lib/api/sync";
import { authApi } from "@/lib/api/auth";
import { AccountMergeDialog } from "@/components/auth/account-merge-dialog";

function AuthCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshUser } = useAuth();
  const [status, setStatus] = useState("Completing authentication...");
  const [showMergeDialog, setShowMergeDialog] = useState(false);
  const [mergeData, setMergeData] = useState<{
    token: string;
    existingAccount: {
      email: string;
      providers: string[];
      createdAt: string;
    };
    newProvider: "google" | "github";
  } | null>(null);

  // Prevent multiple executions with ref
  const hasProcessed = useRef(false);

  useEffect(() => {
    // Prevent duplicate processing in React Strict Mode
    if (hasProcessed.current) {
      return;
    }

    const handleOAuthCallback = async () => {
      hasProcessed.current = true;

      const accessToken = searchParams.get("accessToken");
      const refreshToken = searchParams.get("refreshToken");
      const user = searchParams.get("user");
      const error = searchParams.get("error");
      const message = searchParams.get("message");
      const mergeToken = searchParams.get("mergeToken");

      // Handle merge requirement
      if (error === "merge_required" && mergeToken) {
        try {
          setStatus("Checking merge status...");
          // Fetch merge status to get account details
          const mergeStatus = await authApi.getMergeStatus(mergeToken);

          if (
            mergeStatus.valid &&
            mergeStatus.existingAccount &&
            mergeStatus.newProvider
          ) {
            setMergeData({
              token: mergeToken,
              existingAccount: mergeStatus.existingAccount,
              newProvider: mergeStatus.newProvider,
            });
            setShowMergeDialog(true);
            setStatus("");
            return;
          } else {
            // Token invalid or expired
            setStatus("Merge token is invalid or expired");
            setTimeout(() => {
              router.push(
                `/login?error=merge_token_expired&message=${encodeURIComponent(
                  "The merge link has expired. Please try logging in again.",
                )}`,
              );
            }, 2000);
            return;
          }
        } catch (mergeError: any) {
          console.error("Failed to fetch merge status:", mergeError);
          setStatus("Failed to load merge information");
          setTimeout(() => {
            router.push(
              `/login?error=merge_failed&message=${encodeURIComponent(
                message || "Failed to process account merge request.",
              )}`,
            );
          }, 2000);
          return;
        }
      }

      // Handle email verification required error
      if (error === "email_verification_required") {
        setStatus("Email verification required");
        setTimeout(() => {
          router.push(
            `/login?error=${error}&message=${encodeURIComponent(
              message ||
                "Please verify your email address before merging accounts.",
            )}`,
          );
        }, 2000);
        return;
      }

      // Handle rate limit exceeded error
      if (error === "rate_limit_exceeded") {
        setStatus("Too many merge attempts");
        setTimeout(() => {
          router.push(
            `/login?error=${error}&message=${encodeURIComponent(
              message || "Too many merge attempts. Please try again later.",
            )}`,
          );
        }, 2000);
        return;
      }

      // Handle other OAuth errors
      if (error && error !== "merge_required") {
        console.error("OAuth error:", error, message);
        setStatus("Authentication failed");
        setTimeout(() => {
          router.push(
            `/login?error=${error}&message=${encodeURIComponent(message || "Authentication failed")}`,
          );
        }, 2000);
        return;
      }

      if (accessToken && refreshToken && user) {
        try {
          setStatus("Storing authentication tokens...");

          // Use secure auth storage (single source of truth for tokens)
          await authStorage.setTokens({ accessToken, refreshToken });
          localStorage.setItem("user", user);

          setStatus("Updating user profile...");
          // Refresh user data to get the latest provider connection info
          await refreshUser();

          // Parse user data to check if GitHub was connected
          let wasGitHubConnected = false;
          let wasGoogleConnected = false;
          try {
            const userData = JSON.parse(user);
            wasGitHubConnected = userData.githubUsername || userData.githubId;
            wasGoogleConnected = userData.googleId;
          } catch (parseError) {
            console.error("Failed to parse user data from URL:", parseError);
            // Continue with default values (false) - authentication still succeeded
          }

          // Check if user came from settings page (stored in sessionStorage)
          const returnTo = sessionStorage.getItem("oauth_return_to");

          if (wasGitHubConnected) {
            setStatus("GitHub connected! Upgrading to premium sync...");
            // Trigger instant sync for GitHub OAuth users with better error handling
            try {
              const syncResult = await syncApi.triggerInstantSync();
              if (syncResult.success) {
                setStatus(
                  "Premium sync started! Your data is being upgraded...",
                );
              } else {
                setStatus("Connected successfully! Sync will start shortly...");
                console.warn("Sync trigger returned false:", syncResult);
              }
            } catch (syncError: any) {
              console.error("Sync trigger failed:", syncError);
              // Still show success but indicate sync issue
              setStatus(
                "Connected successfully! Please refresh to see updated data.",
              );
            }
          } else if (wasGoogleConnected) {
            setStatus("Google connected successfully!");
          } else {
            setStatus("Authentication complete! Redirecting...");
          }

          // Small delay to show the success message
          setTimeout(() => {
            // Redirect to settings if they came from there, otherwise dashboard
            if (returnTo === "settings") {
              sessionStorage.removeItem("oauth_return_to");
              router.push(
                "/dashboard/developer/settings/password-authentication?connected=true",
              );
            } else {
              router.push("/dashboard");
            }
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

  const handleMergeConfirm = async () => {
    // After successful merge, check if GitHub was connected and trigger sync
    try {
      await refreshUser();

      // Check if user came from settings page
      const returnTo = sessionStorage.getItem("oauth_return_to");

      // Get user data to check if GitHub was connected
      const userData = localStorage.getItem("user");
      if (userData) {
        try {
          const user = JSON.parse(userData);
          if (user.githubUsername || user.githubId) {
            setStatus("GitHub connected! Upgrading to premium sync...");
            // Trigger instant sync for GitHub OAuth users
            try {
              const syncResult = await syncApi.triggerInstantSync();
              if (syncResult.success) {
                setStatus(
                  "Premium sync started! Your data is being upgraded...",
                );
              } else {
                setStatus("Connected successfully! Sync will start shortly...");
              }
            } catch (syncError: any) {
              console.error("Sync trigger failed:", syncError);
              setStatus(
                "Connected successfully! Please refresh to see updated data.",
              );
            }
          } else {
            setStatus("Accounts merged successfully! Redirecting...");
          }
        } catch (parseError) {
          console.error(
            "Failed to parse user data from localStorage:",
            parseError,
          );
          // Continue without sync - merge still succeeded
          setStatus("Accounts merged successfully! Redirecting...");
        }
      } else {
        setStatus("Accounts merged successfully! Redirecting...");
      }

      // Small delay to show the success message
      setTimeout(() => {
        // Redirect to settings if they came from there, otherwise dashboard
        if (returnTo === "settings") {
          sessionStorage.removeItem("oauth_return_to");
          router.push(
            "/dashboard/developer/settings/password-authentication?connected=true",
          );
        } else {
          router.push("/dashboard");
        }
      }, 1500);
    } catch (error) {
      console.error("Error after merge:", error);
      // Still redirect even if sync fails
      const returnTo = sessionStorage.getItem("oauth_return_to");
      setTimeout(() => {
        if (returnTo === "settings") {
          sessionStorage.removeItem("oauth_return_to");
          router.push(
            "/dashboard/developer/settings/password-authentication?connected=true",
          );
        } else {
          router.push("/dashboard");
        }
      }, 1500);
    }
  };

  const handleMergeCancel = () => {
    // User cancelled merge, redirect to login
    setStatus("Merge cancelled. Redirecting...");
    setTimeout(() => {
      router.push(
        "/login?error=merge_cancelled&message=" +
          encodeURIComponent("Account merge was cancelled."),
      );
    }, 1500);
  };

  // Show merge dialog if merge is required
  if (showMergeDialog && mergeData) {
    return (
      <AccountMergeDialog
        isOpen={showMergeDialog}
        existingAccount={mergeData.existingAccount}
        newProvider={mergeData.newProvider}
        mergeToken={mergeData.token}
        onConfirm={handleMergeConfirm}
        onCancel={handleMergeCancel}
      />
    );
  }

  return (
    <div className="h-screen w-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
        <p className="text-gray-600 dark:text-gray-400">{status}</p>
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
