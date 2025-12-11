import { AxiosError } from "axios";
import { isDevelopment } from "./utils/env";

export interface ApiError {
  message: string;
  statusCode: number;
  errors?: Record<string, string[]>;
}

export function handleApiError(error: unknown): string {
  if (error instanceof AxiosError) {
    const response = error.response;

    if (!response) {
      return "Network error. Please check your connection and try again.";
    }

    const status = response.status;
    const data = response.data;

    if (status === 400) {
      if (data.message) {
        if (Array.isArray(data.message)) {
          return data.message[0];
        }
        return data.message;
      }
      return "Invalid request. Please check your input and try again.";
    }

    if (status === 401) {
      return data.message || "Invalid credentials. Please try again.";
    }

    if (status === 403) {
      return "Access denied. You do not have permission to perform this action.";
    }

    if (status === 404) {
      return "Resource not found. Please try again.";
    }

    if (status === 409) {
      return data.message || "This resource already exists.";
    }

    if (status === 429) {
      return "Too many requests. Please wait a moment and try again.";
    }

    if (status >= 500) {
      logError("Server Error", error, {
        status,
        url: error.config?.url,
        method: error.config?.method,
        data: error.config?.data,
        response: data,
      });
      return "Server error. Please try again later.";
    }

    if (data.message) {
      return data.message;
    }

    return `Request failed with status ${status}`;
  }

  if (error instanceof Error) {
    logError("Application Error", error);
    return error.message;
  }

  logError("Unknown Error", error);
  return "An unexpected error occurred. Please try again.";
}

export function logError(
  context: string,
  error: unknown,
  additionalData?: Record<string, unknown>,
) {
  const timestamp = new Date().toISOString();
  const errorInfo = {
    timestamp,
    context,
    error:
      error instanceof Error
        ? {
            name: error.name,
            message: error.message,
            stack: error.stack,
          }
        : error,
    ...additionalData,
  };

  if (isDevelopment) {
    console.error(`[${timestamp}] ${context}:`, errorInfo);
  }
}
