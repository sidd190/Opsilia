"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/auth-context";
import { Button, Input, Label } from "@repo/ui";
import { useToast } from "@repo/ui";
import { isGitHubConnected } from "@/lib/utils/github-utils";
import { authApi } from "@/lib/api/auth";
import { TopLoadingBar } from "@/components/ui/top-loading-bar";

// Email validation helper
const isValidEmail = (email: string): boolean => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

export default function EmailSettingsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [newEmail, setNewEmail] = useState("");
  const [isAddingEmail, setIsAddingEmail] = useState(false);
  const [primaryEmail, setPrimaryEmail] = useState(user?.email || "");
  const [backupEmail, setBackupEmail] = useState("Allow all verified emails");
  const [keepEmailPrivate, setKeepEmailPrivate] = useState(false);
  const [isResendingVerification, setIsResendingVerification] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  // Cooldown timer effect
  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setInterval(() => {
        setResendCooldown((prev) => {
          if (prev <= 1) {
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [resendCooldown]);

  if (!user) {
    return null;
  }

  // Check if user logged in via email/password (not GitHub or Google)
  const isEmailPasswordLogin = !isGitHubConnected(user) && !user.googleId;
  const isEmailVerified = user.emailVerified ?? false;
  // SECURITY POLICY: Google OAuth users must verify through our system
  // GitHub OAuth users are trusted (no verification needed)
  const needsVerification =
    !isEmailVerified && (isEmailPasswordLogin || user.googleId);

  // Determine verification method
  const verificationMethod = isGitHubConnected(user)
    ? "GitHub"
    : user.googleId
      ? "Google"
      : isEmailVerified
        ? "Email"
        : "Not verified";

  const handleResendVerificationEmail = async () => {
    if (resendCooldown > 0) {
      return;
    }

    setIsResendingVerification(true);
    try {
      await authApi.resendVerificationEmail();

      toast({
        title: "Verification email sent",
        description: "Please check your inbox and click the verification link.",
      });

      // Set cooldown to 5 minutes (300 seconds) - matches backend rate limit
      setResendCooldown(300);
    } catch (error: unknown) {
      console.error("Resend verification email error:", error);

      // Handle rate limiting (429 status)
      const axiosError = error as {
        response?: {
          status?: number;
          headers?: Record<string, string>;
          data?: { message?: string };
        };
        message?: string;
      };
      if (axiosError?.response?.status === 429) {
        const retryAfter = axiosError?.response?.headers?.["retry-after"];
        const cooldownSeconds = retryAfter ? parseInt(retryAfter, 10) : 300;

        setResendCooldown(cooldownSeconds);

        toast({
          title: "Too many requests",
          description: `Please wait ${Math.ceil(cooldownSeconds / 60)} minutes before requesting another verification email.`,
          variant: "error",
        });
      } else {
        const errorMessage =
          axiosError?.response?.data?.message ||
          axiosError?.message ||
          "Failed to send verification email. Please try again.";

        toast({
          title: "Error",
          description: errorMessage,
          variant: "error",
        });
      }
    } finally {
      setIsResendingVerification(false);
    }
  };

  const handleAddEmail = async () => {
    if (!newEmail || !isValidEmail(newEmail)) {
      toast({
        title: "Invalid email",
        description: "Please enter a valid email address.",
        variant: "error",
      });
      return;
    }

    setIsAddingEmail(true);
    try {
      // TODO: Implement add email API call
      // await emailApi.addEmail(newEmail);

      toast({
        title: "Email added",
        description:
          "A verification email has been sent to your new email address.",
      });

      setNewEmail("");
    } catch (error: unknown) {
      console.error("Add email error:", error);
      const axiosError = error as {
        response?: { data?: { message?: string } };
        message?: string;
      };
      const errorMessage =
        axiosError?.response?.data?.message ||
        axiosError?.message ||
        "Failed to add email. Please try again.";

      toast({
        title: "Error",
        description: errorMessage,
        variant: "error",
      });
    } finally {
      setIsAddingEmail(false);
    }
  };

  return (
    <>
      <TopLoadingBar isLoading={isAddingEmail || isResendingVerification} />
      <div className="space-y-6 w-full">
        <header className="pb-3 border-b border-border">
          <div>
            <h2 className="text-xl sm:text-2xl font-semibold text-foreground mb-1 break-words">
              Emails
            </h2>
          <p className="text-muted-foreground text-sm break-words mt-2">
            Emails you can use to sign in to your account. Verified emails can
            be used as the author or committer addresses for web-based Git
            operations, e.g. edits and merges.
          </p>
        </div>
      </header>

      <div className="space-y-6">
        {/* Current Primary Email */}
        <div className="space-y-4">
          <div className="flex items-start justify-between p-4 rounded-md border border-border">
            <div className="flex-1 space-y-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-medium text-foreground">
                  {user.email || "No email"}
                </span>
                <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-blue-600 text-white">
                  Primary
                </span>
                {isEmailVerified && (
                  <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-[#00AA00] text-white">
                    Verified
                  </span>
                )}
                {!isEmailVerified && (
                  <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-yellow-600 text-white">
                    Not verified
                  </span>
                )}
                {isGitHubConnected(user) && (
                  <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-gray-700 text-white">
                    Verified via GitHub
                  </span>
                )}
                {user.googleId && isEmailVerified && (
                  <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-gray-700 text-white">
                    Verified via Google
                  </span>
                )}
                {isEmailPasswordLogin && isEmailVerified && (
                  <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-blue-700 text-white">
                    Verified via Email
                  </span>
                )}
              </div>
              <div className="mt-2">
                <p className="text-xs text-foreground/70">
                  Verification method:{" "}
                  <span className="font-medium">{verificationMethod}</span>
                </p>
              </div>
              {needsVerification ? (
                <div className="space-y-2">
                  <div className="flex items-start gap-2 p-3 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-md">
                    <svg
                      className="w-5 h-5 text-yellow-600 dark:text-yellow-400 mt-0.5 flex-shrink-0"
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
                    <div className="flex-1">
                      <p className="text-sm font-medium text-yellow-800 dark:text-yellow-200">
                        Verify your email address
                      </p>
                      <p className="text-xs text-yellow-700 dark:text-yellow-300 mt-1">
                        Please verify your email address to ensure account
                        security and enable all features. Check your inbox for a
                        verification email.
                      </p>
                      <Button
                        type="button"
                        onClick={handleResendVerificationEmail}
                        disabled={isResendingVerification || resendCooldown > 0}
                        loading={isResendingVerification}
                        className="mt-2 bg-yellow-600 hover:bg-yellow-700 text-white text-xs px-3 py-1.5 h-auto disabled:opacity-50 disabled:cursor-not-allowed"
                        size="sm"
                      >
                        {isResendingVerification
                          ? "Sending..."
                          : resendCooldown > 0
                            ? `Resend in ${Math.ceil(resendCooldown / 60)}m ${resendCooldown % 60}s`
                            : "Resend verification email"}
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  {(() => {
                    if (isGitHubConnected(user)) {
                      return (
                        <p className="text-xs text-foreground/70">
                          This email address is the default for GitHub
                          notifications, such as replies to issues, pull
                          requests, and similar activity.
                        </p>
                      );
                    }
                    if (isEmailVerified) {
                      return (
                        <p className="text-xs text-foreground/70">
                          This email address is verified and can be used for
                          account-related notifications.
                        </p>
                      );
                    }
                    return (
                      <p className="text-xs text-foreground/70">
                        This email address needs to be verified.
                      </p>
                    );
                  })()}
                </>
              )}
            </div>
          </div>
        </div>

        {/* Add Email Address */}
        <div className="space-y-4">
          <div>
            <Label
              htmlFor="new-email"
              className="text-sm font-medium text-foreground"
            >
              Add email address <span className="text-red-500">*</span>
            </Label>
          </div>
          <div className="flex items-center gap-2 max-w-md">
            <Input
              id="new-email"
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="Email address"
              className="flex-1 bg-muted/50 dark:bg-gray-800/50 border-border text-foreground focus-visible:ring-[#00AA00]"
            />
            <Button
              type="button"
              onClick={handleAddEmail}
              disabled={isAddingEmail || !newEmail}
              className="bg-[#00AA00] text-foreground hover:bg-[#00CC00] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isAddingEmail ? "Adding..." : "Add"}
            </Button>
          </div>
        </div>

        {/* Primary Email Address */}
        <div className="space-y-4 border border-border rounded-lg p-4">
          <div>
            <Label
              htmlFor="primary-email-select"
              className="text-sm font-medium text-foreground block mb-1"
            >
              Primary email address
            </Label>
            <p className="text-xs text-foreground/70 mb-2">
              Select an email to be used for account-related notifications and
              can be used for password reset.
            </p>
            <div className="relative max-w-md mb-2">
              <select
                id="primary-email-select"
                value={primaryEmail}
                onChange={(e) => {
                  setPrimaryEmail(e.target.value);
                  // TODO: Implement API call to persist primary email preference
                  // await emailSettingsApi.updatePrimaryEmail(e.target.value);
                }}
                className="w-full px-3 py-2 bg-muted/50 dark:bg-gray-800/50 border border-border rounded-md text-foreground focus:outline-none focus:ring-2 focus:ring-[#00AA00] appearance-none pr-8"
              >
                <option value={user.email || ""}>
                  {user.email || "No email"}
                </option>
              </select>
              <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                <svg
                  className="w-4 h-4 text-muted-foreground"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M19 9l-7 7-7-7"
                  />
                </svg>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {isEmailVerified && (
                <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-[#00AA00] text-white">
                  Verified
                </span>
              )}
              {isGitHubConnected(user) && (
                <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-gray-700 text-white">
                  GitHub account
                </span>
              )}
              {user.googleId && isEmailVerified && (
                <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-gray-700 text-white">
                  Google verified
                </span>
              )}
              {needsVerification && (
                <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-yellow-600 text-white">
                  Verification required
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Backup Email Address */}
        <div className="space-y-4 border border-border rounded-lg p-4">
          <div>
            <Label
              htmlFor="backup-email-select"
              className="text-sm font-medium text-foreground block mb-1"
            >
              Backup email address
            </Label>
            <p className="text-xs text-foreground/70 mb-2">
              Your backup GitHub email address will be used as an additional
              destination for security-relevant account notifications and can
              also be used for password resets.
            </p>
            <div className="relative max-w-md">
              <select
                id="backup-email-select"
                value={backupEmail}
                onChange={(e) => {
                  setBackupEmail(e.target.value);
                  // TODO: Implement API call to persist backup email preference
                  // await emailSettingsApi.updateBackupEmail(e.target.value);
                }}
                className="w-full px-3 py-2 bg-muted/50 dark:bg-gray-800/50 border border-border rounded-md text-foreground focus:outline-none focus:ring-2 focus:ring-[#00AA00] appearance-none pr-8"
              >
                <option value="Allow all verified emails">
                  Allow all verified emails
                </option>
                <option value={user.email || ""}>
                  {user.email || "No email"}
                </option>
              </select>
              <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                <svg
                  className="w-4 h-4 text-muted-foreground"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M19 9l-7 7-7-7"
                  />
                </svg>
              </div>
            </div>
          </div>
        </div>

        {/* Email Privacy */}
        <div className="space-y-4 border border-border rounded-lg p-4">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <Label
                htmlFor="email-privacy"
                className="text-sm font-medium text-foreground block"
              >
                Keep my email addresses private
              </Label>
              <p className="text-xs text-foreground/70 max-w-xl">
                When enabled, your primary email address will be hidden from
                recruiters and other users. They won&apos;t be able to see it
                directly, which can make it harder for them to contact you
                outside the platform.
              </p>
            </div>
            <button
              type="button"
              id="email-privacy"
              onClick={async () => {
                const newValue = !keepEmailPrivate;
                setKeepEmailPrivate(newValue);
                // TODO: Implement API call to persist email privacy preference
                // await emailSettingsApi.updateEmailPrivacy(newValue);
              }}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-[#00AA00] focus:ring-offset-2 ${
                keepEmailPrivate ? "bg-[#00AA00]" : "bg-gray-600"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  keepEmailPrivate ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </button>
          </div>
        </div>
      </div>
    </div>
    </>
  );
}
