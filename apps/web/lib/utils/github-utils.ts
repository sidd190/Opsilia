import type { User } from "@repo/types";

export function isGitHubConnected(user?: User | null): boolean {
  return !!(user?.githubId || user?.githubUsername);
}

interface ErrorWithResponse {
  response?: {
    data?: {
      message?: string;
    };
    status?: number;
  };
  message?: string;
}

interface ErrorWithMessage {
  message?: string;
}

function isErrorWithResponse(error: unknown): error is ErrorWithResponse {
  return (
    typeof error === "object" &&
    error !== null &&
    ("response" in error || "message" in error)
  );
}

function isErrorWithMessage(error: unknown): error is ErrorWithMessage {
  return typeof error === "object" && error !== null && "message" in error;
}

export function extractErrorMessage(
  error: unknown,
  defaultMessage = "An error occurred",
): string {
  if (isErrorWithResponse(error)) {
    return (
      error.response?.data?.message ||
      error.message ||
      String(error) ||
      defaultMessage
    );
  }
  if (isErrorWithMessage(error)) {
    return error.message || String(error) || defaultMessage;
  }
  return String(error) || defaultMessage;
}

export function isGitHubConnectionError(error: unknown): boolean {
  const errorMessage = extractErrorMessage(error, "").toLowerCase();
  const has401Status =
    isErrorWithResponse(error) && error.response?.status === 401;
  return (
    (errorMessage.includes("github") &&
      (errorMessage.includes("not connected") ||
        errorMessage.includes("connect"))) ||
    has401Status
  );
}
