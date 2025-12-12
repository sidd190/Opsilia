/**
 * User-friendly error messages
 *
 * Provides consistent, user-friendly error messages for different error scenarios.
 * Maps technical errors to human-readable messages with actionable guidance.
 */

export interface ErrorContext {
  action?: string;
  resource?: string;
  statusCode?: number;
}

/**
 * Maps error codes to user-friendly messages
 */
const ERROR_MESSAGES = {
  // Network errors
  NETWORK_ERROR:
    "Unable to connect to our servers. Please check your internet connection and try again.",
  TIMEOUT_ERROR: "The request took too long to complete. Please try again.",

  // Authentication errors
  UNAUTHORIZED: "Your session has expired. Please log in again.",
  FORBIDDEN: "You don't have permission to perform this action.",
  INVALID_CREDENTIALS:
    "Invalid email or password. Please check your credentials and try again.",

  // GitHub-specific errors
  GITHUB_NOT_CONNECTED:
    "Please connect your GitHub account first to access this feature.",
  GITHUB_RATE_LIMIT:
    "GitHub API rate limit exceeded. Please try again in a few minutes.",
  GITHUB_REPOSITORY_NOT_FOUND:
    "The repository could not be found. It may be private or deleted.",
  GITHUB_CONNECTION_FAILED:
    "Failed to connect to GitHub. Please try again or check your permissions.",

  // Project errors
  PROJECT_NOT_FOUND:
    "The project you're looking for doesn't exist or has been deleted.",
  PROJECT_ACCESS_DENIED: "You don't have access to this project.",
  PROJECT_CREATION_FAILED:
    "Failed to create the project. Please check your input and try again.",
  PROJECT_UPDATE_FAILED: "Failed to update the project. Please try again.",
  PROJECT_DELETE_FAILED: "Failed to delete the project. Please try again.",

  // Validation errors
  INVALID_INPUT: "Please check your input and correct any errors.",
  REQUIRED_FIELD_MISSING: "Please fill in all required fields.",
  INVALID_URL: "Please enter a valid URL.",
  INVALID_EMAIL: "Please enter a valid email address.",

  // Generic errors
  UNKNOWN_ERROR:
    "Something went wrong. Please try again or contact support if the problem persists.",
  SERVER_ERROR:
    "Our servers are experiencing issues. Please try again in a few minutes.",
} as const;

/**
 * Gets a user-friendly error message based on error type and context
 *
 * @param error - The error object or error code
 * @param context - Additional context about the error
 * @returns User-friendly error message with actionable guidance
 */
export function getUserFriendlyErrorMessage(
  error: unknown,
  context?: ErrorContext,
): string {
  // Handle axios errors
  if (error && typeof error === "object" && "response" in error) {
    const axiosError = error as {
      response?: { status?: number; data?: { message?: string } };
    };
    const status = axiosError.response?.status;
    const data = axiosError.response?.data;

    switch (status) {
      case 400:
        if (data?.message?.includes("GitHub")) {
          return ERROR_MESSAGES.GITHUB_NOT_CONNECTED;
        }
        return data?.message || ERROR_MESSAGES.INVALID_INPUT;

      case 401:
        return ERROR_MESSAGES.UNAUTHORIZED;

      case 403:
        if (context?.resource === "github") {
          return ERROR_MESSAGES.GITHUB_RATE_LIMIT;
        }
        return ERROR_MESSAGES.FORBIDDEN;

      case 404:
        if (context?.resource === "project") {
          return ERROR_MESSAGES.PROJECT_NOT_FOUND;
        }
        if (context?.resource === "github") {
          return ERROR_MESSAGES.GITHUB_REPOSITORY_NOT_FOUND;
        }
        return `The ${context?.resource || "resource"} you're looking for doesn't exist.`;

      case 422:
        return data?.message || ERROR_MESSAGES.INVALID_INPUT;

      case 429:
        if (context?.resource === "github") {
          return ERROR_MESSAGES.GITHUB_RATE_LIMIT;
        }
        return "Too many requests. Please wait a moment and try again.";

      case 500:
      case 502:
      case 503:
      case 504:
        return ERROR_MESSAGES.SERVER_ERROR;

      default:
        return data?.message || ERROR_MESSAGES.UNKNOWN_ERROR;
    }
  }

  // Handle network errors
  if (error && typeof error === "object" && "code" in error) {
    const networkError = error as { code?: string };

    if (
      networkError.code === "NETWORK_ERROR" ||
      networkError.code === "ERR_NETWORK"
    ) {
      return ERROR_MESSAGES.NETWORK_ERROR;
    }

    if (
      networkError.code === "TIMEOUT" ||
      networkError.code === "ECONNABORTED"
    ) {
      return ERROR_MESSAGES.TIMEOUT_ERROR;
    }
  }

  // Handle Error objects
  if (error instanceof Error) {
    // Check for specific error messages
    if (error.message.includes("GitHub not connected")) {
      return ERROR_MESSAGES.GITHUB_NOT_CONNECTED;
    }

    if (error.message.includes("rate limit")) {
      return ERROR_MESSAGES.GITHUB_RATE_LIMIT;
    }

    if (error.message.includes("not found")) {
      return context?.resource
        ? `The ${context.resource} you're looking for doesn't exist.`
        : ERROR_MESSAGES.PROJECT_NOT_FOUND;
    }

    // Return the error message if it's already user-friendly
    if (error.message.length > 10 && !error.message.includes("fetch")) {
      return error.message;
    }
  }

  // Handle string errors
  if (typeof error === "string") {
    return error;
  }

  // Fallback to generic error
  return ERROR_MESSAGES.UNKNOWN_ERROR;
}

/**
 * Gets a contextual error message for specific actions
 *
 * @param action - The action that failed
 * @param error - The error that occurred
 * @returns Contextual error message
 */
export function getContextualErrorMessage(
  action: string,
  error: unknown,
): string {
  const baseMessage = getUserFriendlyErrorMessage(error);

  const actionMessages: Record<string, string> = {
    create_project: "Failed to create project",
    update_project: "Failed to update project",
    delete_project: "Failed to delete project",
    import_github: "Failed to import from GitHub",
    connect_github: "Failed to connect GitHub account",
    disconnect_github: "Failed to disconnect GitHub account",
    load_repositories: "Failed to load repositories",
    login: "Login failed",
    signup: "Registration failed",
    logout: "Logout failed",
  };

  const actionMessage = actionMessages[action];

  if (actionMessage) {
    return `${actionMessage}: ${baseMessage}`;
  }

  return baseMessage;
}

/**
 * Error message constants for specific use cases
 */
export const SPECIFIC_ERRORS = {
  GITHUB: {
    NOT_CONNECTED: ERROR_MESSAGES.GITHUB_NOT_CONNECTED,
    RATE_LIMIT: ERROR_MESSAGES.GITHUB_RATE_LIMIT,
    CONNECTION_FAILED: ERROR_MESSAGES.GITHUB_CONNECTION_FAILED,
    REPOSITORY_NOT_FOUND: ERROR_MESSAGES.GITHUB_REPOSITORY_NOT_FOUND,
  },
  PROJECT: {
    NOT_FOUND: ERROR_MESSAGES.PROJECT_NOT_FOUND,
    ACCESS_DENIED: ERROR_MESSAGES.PROJECT_ACCESS_DENIED,
    CREATION_FAILED: ERROR_MESSAGES.PROJECT_CREATION_FAILED,
    UPDATE_FAILED: ERROR_MESSAGES.PROJECT_UPDATE_FAILED,
    DELETE_FAILED: ERROR_MESSAGES.PROJECT_DELETE_FAILED,
  },
  AUTH: {
    UNAUTHORIZED: ERROR_MESSAGES.UNAUTHORIZED,
    FORBIDDEN: ERROR_MESSAGES.FORBIDDEN,
    INVALID_CREDENTIALS: ERROR_MESSAGES.INVALID_CREDENTIALS,
  },
} as const;
