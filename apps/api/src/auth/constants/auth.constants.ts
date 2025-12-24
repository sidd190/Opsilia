// Re-export centralized Redis constants
export { CACHE_TTL, REDIS_KEYS } from "@repo/redis";

// Auth-specific TTL constants (using centralized values)
import { CACHE_TTL } from "@repo/redis";
export const REFRESH_TOKEN_TTL_SECONDS = CACHE_TTL.REFRESH_TOKEN;
export const SESSION_TTL_SECONDS = CACHE_TTL.SESSION;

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
  googleId: true,
  leetcodeUsername: true,
  twitter: true,
  linkedin: true,
  social3: true,
  social4: true,
  pronouns: true,
  emailVerified: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  developerProfile: {
    select: {
      id: true,
      userId: true,
      title: true,
      experience: true,
      skills: true,
      targetRoles: true,
      availability: true,
      expectedSalary: true,
      portfolioUrl: true,
      jobSeekingStatus: true,
      resume: true,
      hireabilityScore: true,
      githubScore: true,
      leetcodeScore: true,
      combinedScore: true,
      githubDataSource: true,
      leetcodeUsername: true,
      isPremium: true,
    },
  },
} as const;

export const DEFAULT_DEVELOPER_PROFILE_DATA = {
  skills: [] as string[],
  targetRoles: [] as string[],
};
