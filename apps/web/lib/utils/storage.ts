/**
 * SECURITY WARNING: localStorage XSS Vulnerability
 *
 * Storing authentication tokens in localStorage exposes them to XSS attacks.
 * Any malicious JavaScript injected into the page can access these tokens.
 *
 * RECOMMENDED SOLUTION: Migrate to httpOnly cookies (requires backend changes)
 * - Backend sets httpOnly cookies on login/refresh
 * - Cookies are automatically sent with requests (withCredentials: true)
 * - Cookies are inaccessible to JavaScript, preventing XSS token theft
 *
 * CURRENT MITIGATIONS:
 * - Short token expiration (access: 15min, refresh: 7 days)
 * - Token rotation on refresh
 * - CSP headers enabled in production (backend)
 * - Input sanitization on user inputs
 * - HTTPS/TLS for all connections
 *
 * TODO: Implement httpOnly cookie-based authentication for production
 */

const TOKEN_KEYS = {
  ACCESS_TOKEN: "accessToken",
  REFRESH_TOKEN: "refreshToken",
  USER: "user",
} as const;

const ACCESS_TOKEN_TTL = 15 * 60 * 1000;
const REFRESH_TOKEN_TTL = 7 * 24 * 60 * 60 * 1000;

const isBrowser =
  typeof window !== "undefined" && typeof localStorage !== "undefined";

export const storage = {
  getAccessToken: (): string | null => {
    if (!isBrowser) return null;

    const token = localStorage.getItem(TOKEN_KEYS.ACCESS_TOKEN);
    if (!token) return null;

    const storedAt = localStorage.getItem(
      `${TOKEN_KEYS.ACCESS_TOKEN}_storedAt`,
    );
    if (storedAt) {
      const age = Date.now() - parseInt(storedAt, 10);
      if (age > ACCESS_TOKEN_TTL) {
        // Only clear access token, keep refresh token for refresh flow
        localStorage.removeItem(TOKEN_KEYS.ACCESS_TOKEN);
        localStorage.removeItem(`${TOKEN_KEYS.ACCESS_TOKEN}_storedAt`);
        return null;
      }
    }

    return token;
  },

  getRefreshToken: (): string | null => {
    if (!isBrowser) return null;

    const token = localStorage.getItem(TOKEN_KEYS.REFRESH_TOKEN);
    if (!token) return null;

    const storedAt = localStorage.getItem(
      `${TOKEN_KEYS.REFRESH_TOKEN}_storedAt`,
    );
    if (storedAt) {
      const age = Date.now() - parseInt(storedAt, 10);
      if (age > REFRESH_TOKEN_TTL) {
        storage.clearAuth();
        return null;
      }
    }

    return token;
  },

  getUser: () => {
    if (!isBrowser) return null;

    const user = localStorage.getItem(TOKEN_KEYS.USER);
    if (!user) return null;

    try {
      return JSON.parse(user);
    } catch (error) {
      console.error("Failed to parse user data from localStorage:", error);
      localStorage.removeItem(TOKEN_KEYS.USER);
      return null;
    }
  },

  setAccessToken: (token: string): void => {
    if (!isBrowser) return;

    localStorage.setItem(TOKEN_KEYS.ACCESS_TOKEN, token);
    localStorage.setItem(
      `${TOKEN_KEYS.ACCESS_TOKEN}_storedAt`,
      Date.now().toString(),
    );
  },

  setRefreshToken: (token: string): void => {
    if (!isBrowser) return;

    localStorage.setItem(TOKEN_KEYS.REFRESH_TOKEN, token);
    localStorage.setItem(
      `${TOKEN_KEYS.REFRESH_TOKEN}_storedAt`,
      Date.now().toString(),
    );
  },

  setUser: (user: unknown): void => {
    if (!isBrowser) return;

    localStorage.setItem(TOKEN_KEYS.USER, JSON.stringify(user));
  },

  clearAuth: (): void => {
    if (!isBrowser) return;

    localStorage.removeItem(TOKEN_KEYS.ACCESS_TOKEN);
    localStorage.removeItem(TOKEN_KEYS.REFRESH_TOKEN);
    localStorage.removeItem(TOKEN_KEYS.USER);
    localStorage.removeItem(`${TOKEN_KEYS.ACCESS_TOKEN}_storedAt`);
    localStorage.removeItem(`${TOKEN_KEYS.REFRESH_TOKEN}_storedAt`);
  },

  hasAuthData: (): boolean => {
    return !!(
      storage.getAccessToken() &&
      storage.getRefreshToken() &&
      storage.getUser()
    );
  },
};
