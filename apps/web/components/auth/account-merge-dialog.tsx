"use client";

import { useState } from "react";
import { format } from "date-fns";
import { Button, useToast } from "@repo/ui";
import { authApi } from "@/lib/api/auth";
import { authStorage } from "@/lib/utils/auth-storage";
import { useAuth } from "@/contexts/auth-context";
import { useRouter } from "next/navigation";

interface AccountMergeDialogProps {
  isOpen: boolean;
  existingAccount: {
    email: string;
    providers: string[];
    createdAt: string | Date;
  };
  newProvider: "google" | "github";
  mergeToken: string;
  onConfirm: () => Promise<void>;
  onCancel: () => void;
}

export function AccountMergeDialog({
  isOpen,
  existingAccount,
  newProvider,
  mergeToken,
  onConfirm,
  onCancel,
}: AccountMergeDialogProps) {
  const [isMerging, setIsMerging] = useState(false);
  const { toast } = useToast();
  const { refreshUser } = useAuth();
  const router = useRouter();

  const handleConfirm = async () => {
    setIsMerging(true);
    try {
      // Call merge API
      const response = await authApi.mergeAccount({
        mergeToken,
        confirmed: true,
      });

      // Store tokens (single source of truth)
      await authStorage.setTokens({
        accessToken: response.accessToken,
        refreshToken: response.refreshToken,
      });
      localStorage.setItem("user", JSON.stringify(response.user));

      // Refresh user data
      await refreshUser();

      toast({
        title: "Accounts merged successfully",
        description:
          "Your accounts have been linked. You can now sign in with either method.",
      });

      // Call parent callback (wrapped in try-catch to prevent inconsistent state)
      // Note: onConfirm should not throw errors as state has already been mutated
      try {
        await onConfirm();
      } catch (callbackError) {
        // Log error but don't fail the merge operation
        // The merge has already succeeded, so we just log the callback error
        console.error(
          "Error in onConfirm callback after successful merge:",
          callbackError,
        );
        // Optionally show a warning toast
        toast({
          title: "Merge completed",
          description:
            "Your accounts have been merged, but there was an issue with the redirect.",
          variant: "warning",
        });
      }
    } catch (error: any) {
      const errorMessage =
        error?.response?.data?.message ||
        error?.message ||
        "Failed to merge accounts. Please try again.";

      toast({
        title: "Merge failed",
        description: errorMessage,
        variant: "error",
      });

      // Don't call onConfirm on error
      throw error;
    } finally {
      setIsMerging(false);
    }
  };

  const handleCancel = () => {
    if (!isMerging) {
      onCancel();
      router.push("/login");
    }
  };

  if (!isOpen) {
    return null;
  }

  const providerName = newProvider === "google" ? "Google" : "GitHub";
  const createdAtDate =
    typeof existingAccount.createdAt === "string"
      ? new Date(existingAccount.createdAt)
      : existingAccount.createdAt;

  return (
    <div className="min-h-screen bg-background p-4 sm:p-6">
      <div className="max-w-2xl mx-auto">
        <div className="space-y-6 w-full">
          {/* Header */}
          <header className="pb-3 border-b border-border">
            <div>
              <h2 className="text-xl sm:text-2xl font-semibold text-foreground mb-1 break-words">
                Merge Accounts
              </h2>
              <p className="text-sm text-muted-foreground break-words">
                An account with this email already exists. Would you like to
                link your {providerName} account to it?
              </p>
            </div>
          </header>

          {/* Account Information */}
          <div className="border border-border rounded-md overflow-hidden">
            {/* Existing Account */}
            <div className="flex items-start justify-between py-4 px-4 border-b border-border">
              <div className="flex items-start gap-4 flex-1">
                <div className="w-10 h-10 flex items-center justify-center flex-shrink-0">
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
                      d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                    />
                  </svg>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-medium text-foreground">
                      Existing Account
                    </p>
                  </div>
                  <div className="mt-2 space-y-1">
                    <p className="text-xs text-foreground/70">
                      <span className="font-medium">Email:</span>{" "}
                      {existingAccount.email}
                    </p>
                    <p className="text-xs text-foreground/70">
                      <span className="font-medium">Connected to:</span>{" "}
                      {existingAccount.providers.length > 0
                        ? existingAccount.providers
                            .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
                            .join(", ")
                        : "Email"}
                    </p>
                    <p className="text-xs text-foreground/70">
                      <span className="font-medium">Created:</span>{" "}
                      {format(createdAtDate, "PP")}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* New Provider */}
            <div className="flex items-start justify-between py-4 px-4">
              <div className="flex items-start gap-4 flex-1">
                <div className="w-10 h-10 flex items-center justify-center flex-shrink-0">
                  {newProvider === "google" ? (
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
                  ) : (
                    <svg
                      className="w-5 h-5 text-foreground"
                      fill="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
                    </svg>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-medium text-foreground">
                      New Connection
                    </p>
                  </div>
                  <p className="text-xs text-foreground/70 mt-2">
                    <span className="font-medium">Provider:</span>{" "}
                    {providerName}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* What Will Happen */}
          <div className="space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-foreground mb-3">
                What will happen:
              </h3>
              <ul className="text-sm space-y-2 list-disc list-inside text-foreground/70 ml-2">
                <li>
                  Your {providerName} account will be linked to your existing
                  account
                </li>
                <li>
                  You can sign in using either method (email or {providerName})
                </li>
                <li>All your existing data will be preserved</li>
                <li>You&apos;ll receive a confirmation email</li>
              </ul>
            </div>
          </div>

          {/* Security Notice */}
          <div className="p-4 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg">
            <p className="text-sm text-yellow-800 dark:text-yellow-200">
              <strong>Security:</strong> Only merge accounts if you own both. If
              you didn&apos;t expect this, click Cancel and contact support.
            </p>
          </div>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-3 pt-4">
            <Button
              variant="outline"
              onClick={handleCancel}
              disabled={isMerging}
              className="w-full sm:w-auto order-2 sm:order-1"
            >
              Cancel
            </Button>
            <Button
              onClick={handleConfirm}
              disabled={isMerging}
              className="w-full sm:w-auto bg-[#00AA00] hover:bg-[#00CC00] text-white order-1 sm:order-2 disabled:opacity-50 disabled:cursor-not-allowed"
              loading={isMerging}
            >
              {isMerging ? "Merging..." : "Yes, Merge Accounts"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
