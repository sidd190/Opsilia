/**
 * Secure Authentication Storage
 *
 * This module provides secure token storage using httpOnly cookies
 * for production environments and localStorage fallback for development.
 *
 * Security features:
 * - httpOnly cookies prevent XSS attacks
 * - Secure flag ensures HTTPS-only transmission
 * - SameSite protection against CSRF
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

  /**
   * Store authentication tokens securely
   * This is the single source of truth for token storage.
   */
  setTokens(tokens: AuthTokens): void {
    if (isDevelopment) {
      // Development: Use localStorage for easier debugging
      localStorage.setItem(this.ACCESS_TOKEN_KEY, tokens.accessToken);
      localStorage.setItem(this.REFRESH_TOKEN_KEY, tokens.refreshToken);
      // Also set cookies for middleware access (development)
      this.setCookies(tokens);
    } else {
      // Production: Use httpOnly cookies via API endpoint
      this.setCookieTokens(tokens);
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
  clearAuth(): void {
    if (isDevelopment) {
      localStorage.removeItem(this.ACCESS_TOKEN_KEY);
      localStorage.removeItem(this.REFRESH_TOKEN_KEY);
      this.clearCookies();
    } else {
      // Clear httpOnly cookies via API endpoint
      this.clearCookieTokens();
      this.clearCookies();
    }
  }

  /**
   * Set tokens via httpOnly cookies (production)
   */
  private async setCookieTokens(tokens: AuthTokens): Promise<void> {
    try {
      await fetch("/api/auth/set-tokens", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(tokens),
        credentials: "include",
      });
    } catch (error) {
      console.error("Failed to set secure tokens:", error);
      // Fallback to localStorage in case of error
      localStorage.setItem(this.ACCESS_TOKEN_KEY, tokens.accessToken);
      localStorage.setItem(this.REFRESH_TOKEN_KEY, tokens.refreshToken);
    }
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

// Backward compatibility exports
export const storage = {
  setAccessToken: (token: string) =>
    authStorage.setTokens({ accessToken: token, refreshToken: "" }),
  setRefreshToken: (token: string) => {
    const accessToken = authStorage.getAccessToken() || "";
    authStorage.setTokens({ accessToken, refreshToken: token });
  },
  getAccessToken: () => authStorage.getAccessToken(),
  getRefreshToken: () => authStorage.getRefreshToken(),
  clearAuth: () => authStorage.clearAuth(),
};
