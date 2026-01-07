"use client";

import { useState, useEffect, Suspense } from "react";
import { useAuth } from "@/contexts/auth-context";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
} from "@repo/ui";
import { useToast } from "@repo/ui";
import { isGitHubConnected } from "@/lib/utils/github-utils";
import { useRouter, useSearchParams } from "next/navigation";
import { authApi } from "@/lib/api/auth";
import { TopLoadingBar } from "@/components/ui/top-loading-bar";

function PasswordAuthenticationSettingsPageContent() {
  const { user, refreshUser } = useAuth();
  const { toast } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPasswordDialogOpen, setIsPasswordDialogOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);
  const [unlinkDialogOpen, setUnlinkDialogOpen] = useState(false);
  const [unlinkingProvider, setUnlinkingProvider] = useState<
    "google" | "github" | null
  >(null);
  const [isUnlinking, setIsUnlinking] = useState(false);

  // Check if provider was just connected
  useEffect(() => {
    const connected = searchParams.get("connected");
    if (connected === "true") {
      // Refresh user data to get updated provider connections
      refreshUser();
      toast({
        title: "Provider connected",
        description:
          "Your account has been successfully linked with the provider.",
      });
      // Clean up URL parameter
      router.replace("/dashboard/developer/settings/password-authentication");
    }
  }, [searchParams, refreshUser, toast, router]);

  if (!user) {
    return null;
  }

  // Determine connection status
  const hasGoogle = !!(user as any).googleId;
  const hasGitHub = isGitHubConnected(user);
  // Check if user has provided a LeetCode username (check both user and developerProfile)
  const leetcodeUsername =
    (user as any).leetcodeUsername ||
    (user as any).developerProfile?.leetcodeUsername;
  const hasLeetCode =
    !!leetcodeUsername &&
    typeof leetcodeUsername === "string" &&
    leetcodeUsername.trim().length > 0;
  // Password is configured if user has a password set (check hasPassword flag from backend)
  const hasPassword = !!(user as any).hasPassword;

  /**
   * Handle connecting an OAuth provider
   * Redirects to OAuth flow. Backend will handle:
   * - Auto-linking if email matches logged-in user (after merge confirmation)
   * - Merge flow if email matches different account
   * - New account creation if email doesn't exist
   */
  const handleConnectProvider = async (provider: "google" | "github") => {
    // Check if email is verified (required for linking)
    if (!user.emailVerified) {
      toast({
        title: "Email verification required",
        description:
          "Please verify your email address before connecting additional providers.",
        variant: "error",
      });
      // Optionally redirect to email verification page
      router.push("/dashboard/developer/settings/emails");
      return;
    }

    // Store return URL so we can redirect back to settings after OAuth
    sessionStorage.setItem("oauth_return_to", "settings");

    // Get API URL
    const apiUrl =
      process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";

    // Show info toast
    toast({
      title: "Connecting provider...",
      description: `Redirecting to ${provider === "google" ? "Google" : "GitHub"} authentication...`,
    });

    // Redirect to OAuth flow
    // Backend will handle the rest (merge flow if needed, or auto-link)
    window.location.href = `${apiUrl}/auth/${provider}`;
  };

  /**
   * Handle unlinking an OAuth provider
   */
  const handleUnlinkProvider = (provider: "google" | "github") => {
    setUnlinkingProvider(provider);
    setUnlinkDialogOpen(true);
  };

  const confirmUnlink = async () => {
    if (!unlinkingProvider) return;

    setIsUnlinking(true);
    try {
      await authApi.unlinkProvider(unlinkingProvider);

      toast({
        title: "Provider unlinked",
        description: `Your ${unlinkingProvider === "google" ? "Google" : "GitHub"} account has been unlinked successfully.`,
      });

      // Refresh user data to show updated connections
      await refreshUser();

      // Close dialog
      setUnlinkDialogOpen(false);
      setUnlinkingProvider(null);
    } catch (error: any) {
      const errorMessage =
        error?.response?.data?.message ||
        error?.message ||
        "Failed to unlink provider. Please try again.";

      toast({
        title: "Unlink failed",
        description: errorMessage,
        variant: "error",
      });
    } finally {
      setIsUnlinking(false);
    }
  };

  const handlePasswordUpdate = async () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      toast({
        title: "Error",
        description: "Please fill in all password fields.",
        variant: "error",
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      toast({
        title: "Error",
        description: "New passwords do not match.",
        variant: "error",
      });
      return;
    }

    if (newPassword.length < 8) {
      toast({
        title: "Error",
        description: "Password must be at least 8 characters long.",
        variant: "error",
      });
      return;
    }

    setIsUpdating(true);
    try {
      // TODO: Implement password update API call - remove this block when ready
      toast({
        title: "Feature coming soon",
        description: "Password update functionality is not yet available.",
        variant: "info",
      });
      return;
    } catch (error: any) {
      console.error("Password update error:", error);
      toast({
        title: "Error",
        description:
          error?.response?.data?.message ||
          "Failed to update password. Please try again.",
        variant: "error",
      });
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <>
      <TopLoadingBar isLoading={isUpdating || isUnlinking} />
      <div className="space-y-6 w-full">
        <header className="pb-3 border-b border-border">
          <div>
            <h2 className="text-xl sm:text-2xl font-semibold text-foreground mb-1 break-words">
              Sign in methods
          </h2>
        </div>
      </header>

      <div className="border border-border rounded-md overflow-hidden">
        {/* Email Section */}
        <div className="flex items-center justify-between py-4 px-4 border-b border-border">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 flex items-center justify-center">
              <svg
                className="w-5 h-5 text-foreground"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                />
              </svg>
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <p className="text-sm font-medium text-foreground">Email</p>
                {user.emailVerified && (
                  <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-[#00AA00] text-white">
                    Verified
                  </span>
                )}
              </div>
              <p className="text-xs text-foreground/70 mt-0.5">
                {user.emailVerified
                  ? "1 verified email configured"
                  : "Email verification required"}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="text-xs"
            onClick={() => {
              // TODO: Navigate to email settings or open email management
              toast({
                title: "Coming soon",
                description: "Email management will be available soon.",
              });
            }}
          >
            Manage
          </Button>
        </div>

        {/* Password Section */}
        <div className="flex items-center justify-between py-4 px-4 border-b border-border">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 flex items-center justify-center">
              <svg
                className="w-5 h-5 text-foreground"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                />
              </svg>
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <p className="text-sm font-medium text-foreground">Password</p>
                {hasPassword && (
                  <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-[#00AA00] text-white">
                    Configured
                  </span>
                )}
              </div>
              <p className="text-xs text-foreground/70 mt-0.5">
                {hasPassword
                  ? "Password authentication enabled"
                  : "No password set"}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="text-xs"
            onClick={() => setIsPasswordDialogOpen(true)}
          >
            Change password
          </Button>
        </div>

        {/* Google Section */}
        <div className="flex items-center justify-between py-4 px-4 border-b border-border">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 flex items-center justify-center">
              <svg
                className="w-5 h-5 text-foreground"
                fill="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  fill="#4285F4"
                />
                <path
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  fill="#34A853"
                />
                <path
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  fill="#FBBC05"
                />
                <path
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  fill="#EA4335"
                />
              </svg>
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <p className="text-sm font-medium text-foreground">Google</p>
                {hasGoogle && (
                  <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-[#00AA00] text-white">
                    Connected
                  </span>
                )}
              </div>
              <p className="text-xs text-foreground/70 mt-0.5">
                {hasGoogle ? "1 account connected" : "Not connected"}
              </p>
            </div>
          </div>
          {hasGoogle ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="text-xs px-2"
              onClick={() => handleUnlinkProvider("google")}
              aria-label="Unlink Google account"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z"
                />
              </svg>
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="text-xs"
              onClick={() => handleConnectProvider("google")}
            >
              Connect
            </Button>
          )}
        </div>

        {/* GitHub Section */}
        <div className="flex items-center justify-between py-4 px-4 border-b border-border">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-full bg-gray-900 dark:bg-white flex items-center justify-center">
              <svg
                className="w-5 h-5 text-white dark:text-gray-900"
                fill="currentColor"
                viewBox="0 0 24 24"
              >
                <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
              </svg>
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <p className="text-sm font-medium text-foreground">GitHub</p>
                {hasGitHub && (
                  <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-[#00AA00] text-white">
                    Connected
                  </span>
                )}
              </div>
              <p className="text-xs text-foreground/70 mt-0.5">
                {hasGitHub
                  ? "1 account connected"
                  : "Sign in with your GitHub account"}
              </p>
            </div>
          </div>
          {hasGitHub ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="text-xs px-2"
              onClick={() => handleUnlinkProvider("github")}
              aria-label="Unlink GitHub account"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z"
                />
              </svg>
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="text-xs"
              onClick={() => handleConnectProvider("github")}
            >
              Connect
            </Button>
          )}
        </div>

        {/* LeetCode Section */}
        <div className="flex items-center justify-between py-4 px-4">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-full bg-orange-600 flex items-center justify-center">
              <svg
                className="w-5 h-5 text-white"
                fill="currentColor"
                viewBox="0 0 24 24"
              >
                <path d="M13.483 0a1.374 1.374 0 0 0-.961.438L7.116 6.226l-3.854 4.126a5.266 5.266 0 0 0-1.209 2.104 5.35 5.35 0 0 0-.125.513 5.527 5.527 0 0 0 .062 2.362 5.83 5.83 0 0 0 .349 1.017 5.938 5.938 0 0 0 1.271 1.818l4.277 4.193.039.038c2.248 2.165 5.852 2.133 8.063-.074l2.396-2.392c.54-.54.54-1.414.003-1.955a1.378 1.378 0 0 0-1.951-.003l-2.396 2.392a3.021 3.021 0 0 1-4.205.038l-.02-.019-4.276-4.193c-.652-.64-.972-1.469-.948-2.263a2.68 2.68 0 0 1 .066-.523 2.545 2.545 0 0 1 .619-1.164L9.13 8.114c1.058-1.134 3.204-1.27 4.43-.278l3.501 2.831c.593.48 1.461.387 1.94-.207a1.384 1.384 0 0 0-.207-1.943l-3.5-2.831c-.8-.647-1.766-1.045-2.774-1.202l2.015-2.158A1.384 1.384 0 0 0 13.483 0z" />
              </svg>
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <p className="text-sm font-medium text-foreground">LeetCode</p>
                {hasLeetCode && (
                  <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-[#00AA00] text-white">
                    Connected
                  </span>
                )}
              </div>
              <p className="text-xs text-foreground/70 mt-0.5">
                {hasLeetCode
                  ? "1 account connected"
                  : "Connect your account using LeetCode username"}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="text-xs"
            onClick={() => {
              // TODO: Implement LeetCode connect/disconnect
              toast({
                title: "Coming soon",
                description:
                  "LeetCode authentication management will be available soon.",
              });
            }}
            aria-label={
              hasLeetCode
                ? "LeetCode account options"
                : "Connect LeetCode account"
            }
          >
            {hasLeetCode ? (
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z"
                />
              </svg>
            ) : (
              "Connect"
            )}
          </Button>
        </div>
      </div>

      {/* Password Change Dialog */}
      <Dialog
        open={isPasswordDialogOpen}
        onOpenChange={setIsPasswordDialogOpen}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Change Password</DialogTitle>
            <DialogDescription>
              Update your password to keep your account secure.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label
                htmlFor="current-password"
                className="text-sm text-foreground"
              >
                Current Password
              </Label>
              <Input
                id="current-password"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full bg-muted/50 dark:bg-gray-800/50 border-border text-foreground focus-visible:ring-[#00AA00]"
                placeholder="Enter your current password"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="new-password" className="text-sm text-foreground">
                New Password
              </Label>
              <Input
                id="new-password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full bg-muted/50 dark:bg-gray-800/50 border-border text-foreground focus-visible:ring-[#00AA00]"
                placeholder="Enter your new password"
              />
              <p className="text-xs text-muted-foreground">
                Password must be at least 8 characters long.
              </p>
            </div>

            <div className="space-y-2">
              <Label
                htmlFor="confirm-password"
                className="text-sm text-foreground"
              >
                Confirm New Password
              </Label>
              <Input
                id="confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full bg-muted/50 dark:bg-gray-800/50 border-border text-foreground focus-visible:ring-[#00AA00]"
                placeholder="Confirm your new password"
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setIsPasswordDialogOpen(false);
                setCurrentPassword("");
                setNewPassword("");
                setConfirmPassword("");
              }}
              disabled={isUpdating}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handlePasswordUpdate}
              disabled={isUpdating}
              className="bg-[#00AA00] text-foreground hover:bg-[#00CC00]"
            >
              {isUpdating ? "Updating..." : "Update Password"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Unlink Provider Confirmation Dialog */}
      <Dialog open={unlinkDialogOpen} onOpenChange={setUnlinkDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Unlink Provider?</DialogTitle>
            <DialogDescription>
              Are you sure you want to unlink your{" "}
              {unlinkingProvider === "google" ? "Google" : "GitHub"} account?
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="p-4 bg-muted rounded-lg border border-border">
              <h4 className="font-semibold mb-2 text-foreground">
                What will happen:
              </h4>
              <ul className="text-sm space-y-1 list-disc list-inside text-muted-foreground">
                <li>
                  You will no longer be able to sign in using your{" "}
                  {unlinkingProvider === "google" ? "Google" : "GitHub"} account
                </li>
                <li>Your account data will remain intact</li>
                <li>
                  You can still sign in using your other authentication methods
                </li>
                <li>You will receive a confirmation email</li>
              </ul>
            </div>

            <div className="p-4 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg">
              <p className="text-sm text-yellow-800 dark:text-yellow-200">
                <strong>Important:</strong> Make sure you have at least one
                other authentication method configured, or you may be locked out
                of your account.
              </p>
            </div>
          </div>

          <DialogFooter className="flex-col sm:flex-row gap-2 sm:gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setUnlinkDialogOpen(false);
                setUnlinkingProvider(null);
              }}
              disabled={isUnlinking}
              className="w-full sm:w-auto order-2 sm:order-1"
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={confirmUnlink}
              disabled={isUnlinking}
              className="w-full sm:w-auto bg-red-600 hover:bg-red-700 text-white order-1 sm:order-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isUnlinking ? "Unlinking..." : "Yes, Unlink"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
    </>
  );
}

export default function PasswordAuthenticationSettingsPage() {
  return (
    <Suspense fallback={<div className="space-y-6 w-full">Loading...</div>}>
      <PasswordAuthenticationSettingsPageContent />
    </Suspense>
  );
}
