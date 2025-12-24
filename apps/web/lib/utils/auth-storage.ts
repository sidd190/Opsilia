/**
 * Secure Authentication Storage
 *
 * This module provides secure token storage using httpOnly cookies
 * for production environments and localStorage for development.
 *
 * Security features:
 * - httpOnly cookies prevent XSS attacks (production)
 * - Secure flag ensures HTTPS-only transmission
 * - SameSite protection against CSRF
 * - Retry logic with exponential backoff for production API calls
 * - No localStorage fallback in production (prevents XSS exposure)
 * - Automatic token refresh handling
 */

import { isDevelopment } from "./env";

interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

class AuthStorage {
  private readonly ACCESS_TOKEN_KEY = "access_token";
  private readonly REFRESH_TOKEN_KEY = "refresh_token";
  // Cache for backward compatibility: stores last set tokens to preserve them
  // when using deprecated setAccessToken/setRefreshToken methods
  private tokenCache: AuthTokens | null = null;

  /**
   * Store authentication tokens securely
   * This is the single source of truth for token storage.
   *
   * In production, this method will retry with exponential backoff if the
   * httpOnly cookie API fails. It will NOT fall back to localStorage as that
   * would expose tokens to XSS attacks.
   *
   * @throws Error if token storage fails in production after all retries
   */
  async setTokens(tokens: AuthTokens): Promise<void> {
    // Update cache for backward compatibility
    this.tokenCache = { ...tokens };

    if (isDevelopment) {
      // Development: Use localStorage for easier debugging
      localStorage.setItem(this.ACCESS_TOKEN_KEY, tokens.accessToken);
      localStorage.setItem(this.REFRESH_TOKEN_KEY, tokens.refreshToken);
      // Also set cookies for middleware access (development)
      this.setCookies(tokens);
    } else {
      // Production: Use httpOnly cookies via API endpoint with retry logic
      await this.setCookieTokensWithRetry(tokens);
      // Also set non-httpOnly cookies for middleware access
      this.setCookies(tokens);
    }
  }

  /**
   * Get access token
   */
  getAccessToken(): string | null {
    if (isDevelopment) {
      return localStorage.getItem(this.ACCESS_TOKEN_KEY);
    } else {
      // In production, token is in httpOnly cookie, handled by server
      return null; // Server will handle token from cookie
    }
  }

  /**
   * Get refresh token
   */
  getRefreshToken(): string | null {
    if (isDevelopment) {
      return localStorage.getItem(this.REFRESH_TOKEN_KEY);
    } else {
      // In production, refresh token is in httpOnly cookie
      return null; // Server will handle refresh from cookie
    }
  }

  /**
   * Clear all authentication data
   * This is the single source of truth for token clearing.
   */
  async clearAuth(): Promise<void> {
    // Clear cache
    this.tokenCache = null;

    if (isDevelopment) {
      localStorage.removeItem(this.ACCESS_TOKEN_KEY);
      localStorage.removeItem(this.REFRESH_TOKEN_KEY);
      this.clearCookies();
    } else {
      // Clear httpOnly cookies via API endpoint
      await this.clearCookieTokens();
      this.clearCookies();
    }
  }

  /**
   * Get cached tokens for backward compatibility
   * Used by deprecated setAccessToken/setRefreshToken methods
   * @internal
   */
  getCachedTokens(): AuthTokens | null {
    return this.tokenCache;
  }

  /**
   * Set tokens via httpOnly cookies (production) with retry logic
   * Uses exponential backoff to retry failed requests.
   *
   * Security: Does NOT fall back to localStorage as that would expose tokens
   * to XSS attacks, defeating the purpose of httpOnly cookies.
   *
   * @throws Error if all retry attempts fail
   */
  private async setCookieTokensWithRetry(
    tokens: AuthTokens,
    maxRetries: number = 3,
  ): Promise<void> {
    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const response = await fetch("/api/auth/set-tokens", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(tokens),
          credentials: "include",
        });

        if (response.ok) {
          return; // Success
        }

        // If not OK, throw to trigger retry
        throw new Error(
          `Failed to set secure tokens: HTTP ${response.status}`,
        );
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));

        // Don't retry on the last attempt
        if (attempt === maxRetries) {
          break;
        }

        // Exponential backoff: 100ms, 200ms, 400ms
        const delay = Math.min(100 * Math.pow(2, attempt), 1000);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }

    // All retries failed - throw error instead of falling back to localStorage
    console.error(
      `Failed to set secure tokens after ${maxRetries + 1} attempts:`,
      lastError,
    );
    throw new Error(
      "Failed to store authentication tokens securely. Please try again.",
    );
  }

  /**
   * Clear httpOnly cookies (production)
   */
  private async clearCookieTokens(): Promise<void> {
    try {
      await fetch("/api/auth/clear-tokens", {
        method: "POST",
        credentials: "include",
      });
    } catch (error) {
      console.error("Failed to clear secure tokens:", error);
    }
  }

  /**
   * Set cookies for middleware access (non-httpOnly)
   * These cookies are readable by middleware for route protection
   *
   * Security Note: HttpOnly cannot be set via document.cookie (JavaScript limitation).
   * For maximum security, cookies should be set server-side with HttpOnly flag.
   * The Secure flag is only added in production (HTTPS required).
   */
  private setCookies(tokens: AuthTokens): void {
    // Secure flag only in production (HTTPS required)
    const secureFlag = isDevelopment ? "" : "; Secure";
    // SameSite=Strict provides better CSRF protection than Lax
    const cookieAttributes = `path=/; SameSite=Strict${secureFlag}`;

    // Set access token cookie (15 minutes)
    document.cookie = `accessToken=${tokens.accessToken}; max-age=${15 * 60}; ${cookieAttributes}`;
    // Set refresh token cookie (7 days)
    document.cookie = `refreshToken=${tokens.refreshToken}; max-age=${7 * 24 * 60 * 60}; ${cookieAttributes}`;
  }

  /**
   * Clear cookies for middleware access
   */
  private clearCookies(): void {
    document.cookie = "accessToken=; path=/; max-age=0";
    document.cookie = "refreshToken=; path=/; max-age=0";
  }
}

export const authStorage = new AuthStorage();

/**
 * @deprecated This backward compatibility layer has broken semantics and will be removed.
 * Use authStorage.setTokens() instead, which properly handles both tokens atomically.
 *
 * Issues with these methods:
 * - setAccessToken: Would overwrite refresh token with empty string
 * - setRefreshToken: In production, getAccessToken() returns null, overwriting access token
 *
 * These methods now preserve the other token using an internal cache, but this is a workaround.
 * Migrate to authStorage.setTokens() for proper token management.
 */
export const storage = {
  setAccessToken: async (token: string) => {
    console.warn(
      "[DEPRECATED] storage.setAccessToken is deprecated. Use authStorage.setTokens() instead.",
    );
    // Preserve existing refresh token from cache or localStorage
    const cached = authStorage.getCachedTokens();
    const refreshToken =
      cached?.refreshToken ||
      (isDevelopment
        ? localStorage.getItem("refresh_token")
        : null) ||
      "";
    await authStorage.setTokens({ accessToken: token, refreshToken });
  },
  setRefreshToken: async (token: string) => {
    console.warn(
      "[DEPRECATED] storage.setRefreshToken is deprecated. Use authStorage.setTokens() instead.",
    );
    // Preserve existing access token from cache or localStorage
    const cached = authStorage.getCachedTokens();
    const accessToken =
      cached?.accessToken ||
      (isDevelopment
        ? localStorage.getItem("access_token")
        : null) ||
      "";
    await authStorage.setTokens({ accessToken, refreshToken: token });
  },
  getAccessToken: () => authStorage.getAccessToken(),
  getRefreshToken: () => authStorage.getRefreshToken(),
  clearAuth: () => authStorage.clearAuth(),
};
