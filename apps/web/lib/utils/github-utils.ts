import type { User } from "@repo/types";

export function isGitHubConnected(user?: User | null): boolean {
  return !!(user?.githubId || user?.githubUsername);
}

export function extractErrorMessage(
  error: unknown,
  defaultMessage = "An error occurred",
): string {
  return (
    error?.response?.data?.message ||
    error?.message ||
    error?.toString() ||
    defaultMessage
  );
}

export function isGitHubConnectionError(error: unknown): boolean {
  const errorMessage = extractErrorMessage(error, "").toLowerCase();
  return (
    (errorMessage.includes("github") &&
      (errorMessage.includes("not connected") ||
        errorMessage.includes("connect"))) ||
    error?.response?.status === 401
  );
}
