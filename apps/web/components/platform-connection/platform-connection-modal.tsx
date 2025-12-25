"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  Button,
  Input,
  FormField,
  Spinner,
  Badge,
} from "@repo/ui";
import { LeetCodeValidator } from "@/lib/utils/leetcode-validation";
import { syncApi } from "@/lib/api/sync";
import { profileApi } from "@/lib/api/profile";
import { useAuth } from "@/contexts/auth-context";

interface PlatformConnectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  platform: "github" | "leetcode";
  currentUsername?: string;
}

export function PlatformConnectionModal({
  isOpen,
  onClose,
  onSuccess,
  platform,
  currentUsername,
}: PlatformConnectionModalProps) {
  const { updateUser } = useAuth();
  const [username, setUsername] = useState(currentUsername || "");
  const [isValidating, setIsValidating] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [validationResult, setValidationResult] = useState<{
    isValid: boolean;
    error?: string;
    responseTime?: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isGitHub = platform === "github";
  const isLeetCode = platform === "leetcode";

  const handleUsernameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setUsername(value);
    setValidationResult(null);
    setError(null);
  };

  const validateLeetCodeUsername = async () => {
    if (!username.trim()) {
      setValidationResult({ isValid: false, error: "Username is required" });
      return;
    }

    setIsValidating(true);
    setError(null); // Clear any previous errors
    try {
      const result = await LeetCodeValidator.validateUsername(username.trim());
      console.log("Validation result:", result); // Debug log
      setValidationResult(result);

      // Clear the error state if validation is successful
      if (result.isValid) {
        setError(null);
      }
    } catch (err: any) {
      console.error("Validation error:", err); // Debug log
      setValidationResult({ isValid: false, error: err.message });
    } finally {
      setIsValidating(false);
    }
  };

  const handleConnect = async () => {
    if (isLeetCode && (!validationResult || !validationResult.isValid)) {
      await validateLeetCodeUsername();
      return;
    }

    if (!username.trim()) {
      setError("Username is required");
      return;
    }

    setIsConnecting(true);
    setError(null);

    try {
      // Update profile with the username
      const updateData = isGitHub
        ? { githubUsername: username.trim() }
        : { leetcodeUsername: username.trim() };

      await profileApi.updateProfile(updateData);

      // Update user context
      updateUser(updateData);

      // Trigger sync for the platform with error handling
      try {
        if (isGitHub) {
          await syncApi.syncGitHub({
            username: username.trim(),
            priority: "instant",
          });
        } else {
          await syncApi.syncLeetCode({
            username: username.trim(),
            priority: "instant",
          });
        }
      } catch (syncError: any) {
        // Don&apos;t fail the connection if sync fails - just log it
        console.warn(`Sync failed for ${platform}:`, syncError);
      }

      onSuccess?.();
      onClose();
    } catch (err: any) {
      // More specific error handling
      if (err.message?.includes("network") || err.message?.includes("fetch")) {
        setError(`Network error. Please check your connection and try again.`);
      } else if (err.message?.includes("validation")) {
        setError(`Invalid ${platform} username. Please check and try again.`);
      } else {
        setError(
          err.message || `Failed to connect ${platform}. Please try again.`,
        );
      }
    } finally {
      setIsConnecting(false);
    }
  };

  const handleGitHubOAuth = () => {
    const apiUrl =
      process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
    window.location.href = `${apiUrl}/auth/github`;
  };

  const getValidationIcon = () => {
    if (isValidating) return <Spinner className="w-4 h-4" />;
    if (!validationResult) return null;

    return validationResult.isValid ? (
      <svg
        className="w-4 h-4 text-green-500"
        fill="currentColor"
        viewBox="0 0 20 20"
      >
        <path
          fillRule="evenodd"
          d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
          clipRule="evenodd"
        />
      </svg>
    ) : (
      <svg
        className="w-4 h-4 text-red-500"
        fill="currentColor"
        viewBox="0 0 20 20"
      >
        <path
          fillRule="evenodd"
          d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
          clipRule="evenodd"
        />
      </svg>
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            Connect {isGitHub ? "GitHub" : "LeetCode"} Account
          </DialogTitle>
          <DialogDescription>
            {isGitHub
              ? "Connect your GitHub account to sync your repositories, contributions, and coding activity."
              : "Enter your LeetCode username to sync your problem-solving progress and statistics."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {isGitHub && (
            <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="flex items-start gap-2">
                <svg
                  className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path
                    fillRule="evenodd"
                    d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
                    clipRule="evenodd"
                  />
                </svg>
                <div>
                  <p className="text-sm font-semibold text-blue-900 mb-1">
                    Recommended: Use GitHub OAuth
                  </p>
                  <p className="text-xs text-blue-700 mb-2">
                    Get premium access with higher rate limits and detailed
                    analytics.
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleGitHubOAuth}
                    className="bg-[#24292e] hover:bg-[#2f363d] text-white border-[#24292e]"
                  >
                    <svg
                      className="w-4 h-4 mr-2"
                      fill="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
                    </svg>
                    Connect with GitHub OAuth
                  </Button>
                </div>
              </div>
            </div>
          )}

          <div className="relative">
            <div className="text-center text-sm text-gray-500 mb-3">
              {isGitHub
                ? "or enter username manually"
                : "Enter your LeetCode username"}
            </div>

            <FormField
              label={`${isGitHub ? "GitHub" : "LeetCode"} Username`}
              error={
                validationResult && !validationResult.isValid
                  ? validationResult.error
                  : error || undefined
              }
            >
              <div className="relative">
                <Input
                  type="text"
                  placeholder={
                    isGitHub ? "your-github-username" : "your-leetcode-username"
                  }
                  value={username}
                  onChange={handleUsernameChange}
                  onBlur={isLeetCode ? validateLeetCodeUsername : undefined}
                  className="pr-10"
                />
                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                  {getValidationIcon()}
                </div>
              </div>
            </FormField>

            {validationResult?.responseTime && (
              <div className="mt-2 flex items-center gap-2">
                <Badge variant="secondary" className="text-xs">
                  Validated in {validationResult.responseTime}ms
                </Badge>
                {validationResult.isValid && (
                  <Badge
                    variant="default"
                    className="text-xs bg-green-100 text-green-800"
                  >
                    Username found
                  </Badge>
                )}
              </div>
            )}

            {isLeetCode && !validationResult && username.trim() && (
              <p className="text-xs text-gray-500 mt-2">
                We&apos;ll validate your username when you connect
              </p>
            )}
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-600">
              {error}
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <Button
              variant="outline"
              onClick={onClose}
              disabled={isConnecting}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              onClick={handleConnect}
              disabled={
                isConnecting ||
                !username.trim() ||
                (isLeetCode && validationResult
                  ? !validationResult.isValid
                  : false)
              }
              loading={isConnecting}
              className="flex-1"
            >
              {isConnecting
                ? "Connecting..."
                : `Connect ${isGitHub ? "GitHub" : "LeetCode"}`}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
