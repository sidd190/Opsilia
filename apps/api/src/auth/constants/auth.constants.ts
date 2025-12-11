export const REFRESH_TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60;
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

export const REDIS_KEYS = {
  refreshToken: (userId: string) => `refresh_token:${userId}`,
  session: (userId: string, tokenId: string) => `session:${userId}:${tokenId}`,
  sessionPattern: (userId: string) => `session:${userId}:*`,
  loginAttempts: (email: string) => `login:attempts:${email}`,
  emailVerification: (token: string) => `email_verification:${token}`,
} as const;

export const DEFAULT_USER_SELECT = {
  id: true,
  email: true,
  name: true,
  role: true,
} as const;

export const DEFAULT_DEVELOPER_PROFILE_DATA = {
  skills: [] as string[],
  languages: [] as string[],
  targetRoles: [] as string[],
};
