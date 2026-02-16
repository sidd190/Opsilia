// Re-export centralized Redis constants
export { CACHE_TTL, REDIS_KEYS } from "@repo/redis";

// Auth-specific TTL constants (using centralized values)
import { CACHE_TTL } from "@repo/redis";
export const REFRESH_TOKEN_TTL_SECONDS = CACHE_TTL.REFRESH_TOKEN;
export const SESSION_TTL_SECONDS = CACHE_TTL.SESSION;

/**
 * Minimal user select for authentication and JWT validation
 * Excludes sensitive developerProfile fields
 */
export const USER_SELECT_MINIMAL = {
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
  username: true, // Username for public profile URLs
  emailVerified: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} as const;

/**
 * Public profile select - safe fields only, no sensitive data
 * Use for public profile views and non-sensitive operations
 */
export const USER_SELECT_PUBLIC = {
  ...USER_SELECT_MINIMAL,
  developerProfile: {
    select: {
      id: true,
      userId: true,
      title: true,
      experience: true,
      skills: true,
      targetRoles: true,
      availability: true,
      portfolioUrl: true,
      githubDataSource: true,
      isPremium: true,
      // Excluded sensitive fields:
      // - expectedSalary (financial PII)
      // - resume (PII document)
      // - jobSeekingStatus (could be sensitive)
      // - hireabilityScore, githubScore, leetcodeScore, combinedScore (internal metrics)
    },
  },
} as const;

/**
 * Full user select - includes all fields including sensitive data
 * Use ONLY for authenticated user's own profile or admin operations
 * Requires proper authorization checks
 */
export const USER_SELECT_FULL = {
  ...USER_SELECT_MINIMAL,
  developerProfile: {
    select: {
      id: true,
      userId: true,
      title: true,
      experience: true,
      skills: true,
      targetRoles: true,
      availability: true,
      expectedSalary: true, // Sensitive: financial PII
      portfolioUrl: true,
      jobSeekingStatus: true, // Sensitive: career status
      resume: true, // Sensitive: PII document
      hireabilityScore: true, // Internal metric
      githubScore: true, // Internal metric
      leetcodeScore: true, // Internal metric
      combinedScore: true, // Internal metric
      leaderboardRank: true, // Pre-calculated rank
      githubRank: true, // Pre-calculated rank
      leetcodeRank: true, // Pre-calculated rank
      leaderboardPercentile: true, // Pre-calculated percentile
      githubPercentile: true, // Pre-calculated percentile
      leetcodePercentile: true, // Pre-calculated percentile
      githubContributions: true, // GitHub contribution calendar data
      githubDataSource: true,
      isPremium: true,
    },
  },
} as const;

/**
 * Default user select - uses public profile for backward compatibility
 * Consider migrating to USER_SELECT_MINIMAL or USER_SELECT_PUBLIC based on use case
 * @deprecated Use USER_SELECT_MINIMAL, USER_SELECT_PUBLIC, or USER_SELECT_FULL based on specific needs
 */
export const DEFAULT_USER_SELECT = USER_SELECT_PUBLIC;

export const DEFAULT_DEVELOPER_PROFILE_DATA = {
  skills: [] as string[],
  targetRoles: [] as string[],
};
