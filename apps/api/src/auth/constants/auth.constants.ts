import { createHash } from "crypto";

export const REFRESH_TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60;
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

export const REDIS_KEYS = {
  // Note: Only one refresh token per user is supported (token rotation).
  // Each new login/refresh invalidates the previous token for security.
  // If multi-device support is needed, consider using tokenId similar to sessions.
  refreshToken: (userId: string) => `refresh_token:${userId}`,
  session: (userId: string, tokenId: string) => `session:${userId}:${tokenId}`,
  sessionPattern: (userId: string) => `session:${userId}:*`,
  // Hash email to avoid storing PII (GDPR/CCPA compliance)
  loginAttempts: (email: string) => {
    const emailHash = createHash("sha256")
      .update(email.toLowerCase().trim())
      .digest("hex");
    return `login:attempts:${emailHash}`;
  },
  emailVerification: (token: string) => `email_verification:${token}`,
} as const;

export const DEFAULT_USER_SELECT = {
  id: true,
  email: true,
  name: true,
  role: true,
  avatar: true,
  bio: true,
  location: true,
  website: true,
  githubId: true,
  githubUsername: true,
  emailVerified: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} as const;

export const DEFAULT_DEVELOPER_PROFILE_DATA = {
  skills: [] as string[],
  languages: [] as string[],
  targetRoles: [] as string[],
};
