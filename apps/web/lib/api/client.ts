import axios from "axios";
import { logError } from "@/lib/error-handler";
import { isDevelopment } from "@/lib/utils/env";
import { authStorage } from "@/lib/utils/auth-storage";
import { ROUTES, isAuthRoute } from "@/lib/utils/routes";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";

const refreshClient = axios.create({
  baseURL: API_URL,
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true,
});

export const apiClient = axios.create({
  baseURL: API_URL,
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true,
});

// Request interceptor to add auth token
apiClient.interceptors.request.use((config) => {
  const token = authStorage.getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  // Don't set Content-Type for FormData - let axios handle it
  if (config.data instanceof FormData) {
    delete config.headers["Content-Type"];
  }

  return config;
});

// Response interceptor to handle token refresh
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // Don't log 404 errors in development - they're often expected (e.g., after deletion)
    // Only log if it's not a 404 or if it's a server error
    if (isDevelopment && error.response?.status !== 404) {
      logError("API Error", error, {
        url: error.config?.url,
        method: error.config?.method,
        status: error.response?.status,
      });
    }

    // Handle 401 with token refresh
    // Skip token refresh for auth endpoints (login/signup) - these are expected to return 401
    const isAuthEndpoint =
      originalRequest.url?.includes("/auth/login") ||
      originalRequest.url?.includes("/auth/signup");

    if (
      error.response?.status === 401 &&
      !originalRequest._retry &&
      !isAuthEndpoint
    ) {
      originalRequest._retry = true;

      try {
        const refreshToken = authStorage.getRefreshToken();
        if (!refreshToken) {
          throw new Error("No refresh token available");
        }

        const response = await refreshClient.post("/auth/refresh", {
          refreshToken,
        });

        const { accessToken, refreshToken: newRefreshToken } = response.data;
        try {
          await authStorage.setTokens({
            accessToken,
            refreshToken: newRefreshToken,
          });
        } catch (tokenError) {
          logError("Token Storage Failed", tokenError);
          // If token storage fails, clear auth and redirect to login
          authStorage.clearAuth();
          throw new Error("Failed to store refreshed tokens");
        }

        originalRequest.headers.Authorization = `Bearer ${accessToken}`;
        return apiClient(originalRequest);
      } catch (refreshError) {
        logError("Token Refresh Failed", refreshError);
        authStorage.clearAuth();

        if (!isAuthRoute(window.location.pathname)) {
          window.location.href = `${ROUTES.LOGIN}?session=expired`;
        }
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  },
);
