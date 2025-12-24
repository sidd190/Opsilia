"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button, useToast } from "@repo/ui";
import { useAuth } from "@/contexts/auth-context";
import { authApi } from "@/lib/api/auth";

const STORAGE_KEY = "email_verification_banner_dismissed";

export function EmailVerificationBanner() {
  const { user, refreshUser } = useAuth();
  const { toast } = useToast();
  const [isResending, setIsResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [dismissed, setDismissed] = useState(false);

  // Load dismissal state from localStorage
  useEffect(() => {
    if (typeof window === "undefined") return;
    const stored = localStorage.getItem(STORAGE_KEY);
    setDismissed(stored === "true");
  }, []);

  // Cooldown timer
  useEffect(() => {
    if (cooldown <= 0) return;

    const timer = setInterval(() => {
      setCooldown((prev) => {
        if (prev <= 1) {
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [cooldown]);

  // Auto-hide when email becomes verified
  useEffect(() => {
    if (user?.emailVerified && typeof window !== "undefined") {
      localStorage.setItem(STORAGE_KEY, "true");
      setDismissed(true);
    }
  }, [user?.emailVerified]);

  if (!user || user.emailVerified || dismissed) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    if (typeof window !== "undefined") {
      localStorage.setItem(STORAGE_KEY, "true");
    }
  };

  const handleResend = async () => {
    if (cooldown > 0) return;

    setIsResending(true);
    try {
      await authApi.resendVerificationEmail();

      toast({
        title: "Verification email sent",
        description: "Please check your inbox and click the verification link.",
      });

      // Set cooldown to 5 minutes (300 seconds) to match backend rate limit
      setCooldown(300);

      // Refresh user in case backend already marks as verified in some flows
      await refreshUser();
    } catch (error: any) {
      console.error("Resend verification error:", error);

      if (error?.response?.status === 429) {
        const retryAfter = error?.response?.headers?.["retry-after"];
        const seconds = retryAfter ? parseInt(retryAfter, 10) : 300;
        setCooldown(seconds);
        toast({
          title: "Too many requests",
          description: `Please wait ${Math.ceil(
            seconds / 60,
          )} minutes before requesting another verification email.`,
          variant: "error",
        });
      } else {
        const message =
          error?.response?.data?.message ||
          error?.message ||
          "Failed to send verification email. Please try again.";
        toast({
          title: "Error",
          description: message,
          variant: "error",
        });
      }
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div className="w-full bg-yellow-50 dark:bg-yellow-900/20 border-y border-yellow-200 dark:border-yellow-800">
      <div className="max-w-6xl mx-auto px-4 py-3 flex flex-col sm:flex-row items-start sm:items-center gap-3">
        <div className="flex items-start gap-3 flex-1">
          <svg
            className="w-5 h-5 text-yellow-700 dark:text-yellow-300 mt-0.5 flex-shrink-0"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
            />
          </svg>
          <div>
            <p className="text-sm font-medium text-yellow-800 dark:text-yellow-100">
              Verify your email to secure your account
            </p>
            <p className="text-xs text-yellow-800/90 dark:text-yellow-200 mt-1">
              We&apos;ve sent a verification link to{" "}
              <strong>{user.email}</strong>. Please verify your email to enable
              all features and keep your account secure.
            </p>
            <p className="text-xs text-yellow-800/80 dark:text-yellow-300 mt-1">
              Didn&apos;t receive the email? Check your spam folder or resend
              it.
            </p>
            <div className="mt-2 flex flex-wrap gap-2 items-center">
              <Button
                size="sm"
                className="bg-yellow-600 hover:bg-yellow-700 text-white h-7 px-3 text-xs disabled:opacity-50 disabled:cursor-not-allowed"
                onClick={handleResend}
                disabled={isResending || cooldown > 0}
                loading={isResending}
              >
                {isResending
                  ? "Sending..."
                  : cooldown > 0
                    ? `Resend in ${Math.ceil(cooldown / 60)}m ${cooldown % 60}s`
                    : "Resend verification email"}
              </Button>
              <Link
                href="/dashboard/developer/settings/emails"
                className="text-xs text-yellow-800 dark:text-yellow-200 hover:underline"
              >
                Manage email settings →
              </Link>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          className="text-yellow-800/70 dark:text-yellow-200 hover:text-yellow-900 dark:hover:text-yellow-100 text-xs font-medium"
        >
          Dismiss
        </button>
      </div>
    </div>
  );
}
