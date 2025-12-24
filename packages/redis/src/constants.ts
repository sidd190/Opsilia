// Cache TTL constants - centralized for all applications
export const CACHE_TTL = {
  // Platform data caching
  GITHUB_USER: 60 * 60, // 1 hour
  GITHUB_REPOS: 60 * 30, // 30 minutes
  GITHUB_ACTIVITY: 60 * 15, // 15 minutes
  LEETCODE_PROFILE: 60 * 60 * 2, // 2 hours
  LEETCODE_PROBLEMS: 60 * 60 * 6, // 6 hours

  // Application data caching
  SCORES: 60 * 10, // 10 minutes
  ACTIVITY_SUMMARY: 60 * 30, // 30 minutes
  RECENT_ACTIVITIES: 60 * 15, // 15 minutes
  DETAILED_STATS: 60 * 60, // 1 hour
  LEADERBOARD: 60 * 15, // 15 minutes
  USER_RANK: 60 * 30, // 30 minutes

  // Authentication & sessions
  REFRESH_TOKEN: 7 * 24 * 60 * 60, // 7 days
  SESSION: 7 * 24 * 60 * 60, // 7 days
  LOGIN_ATTEMPTS: 60 * 15, // 15 minutes
  EMAIL_VERIFICATION: 60 * 60 * 24, // 24 hours
  MERGE_TOKEN: 60 * 15, // 15 minutes

  // System operations
  USER_ACTIVE: 60 * 5, // 5 minutes
  JOB_TRACKING: 60 * 60, // 1 hour
  FAILURE_COUNT: 60 * 60, // 1 hour
  RETRY_INFO: 86400 * 7, // 7 days
  FAILURE_INFO: 86400 * 30, // 30 days
  BATCH_RESULT: 60 * 60, // 1 hour

  // Metrics and analytics
  METRICS_MINUTE: 60 * 60, // 1 hour
  METRICS_HOUR: 86400 * 7, // 1 week
  DAILY_ACTIVITY: 86400 * 7, // 7 days
  WEEKLY_ACTIVITY: 86400 * 30, // 30 days
  MONTHLY_ACTIVITY: 86400 * 365, // 1 year
  STREAK_DATA: 86400 * 365, // 1 year

  // Event streaming
  EVENT_STREAM: 86400 * 30, // 30 days
  TYPE_STREAM: 86400 * 7, // 7 days
  FAILED_EVENT: 86400, // 24 hours
} as const;

// Helper functions for Redis keys
import { createHash } from "crypto";

export const createEmailHash = (email: string): string => {
  return createHash("sha256").update(email.toLowerCase().trim()).digest("hex");
};

// Redis key patterns for consistency
export const REDIS_KEYS = {
  // Authentication & sessions
  refreshToken: (userId: string) => `refresh_token:${userId}`,
  session: (userId: string, tokenId: string) => `session:${userId}:${tokenId}`,
  sessionPattern: (userId: string) => `session:${userId}:*`,
  loginAttempts: (email: string) => `login:attempts:${createEmailHash(email)}`,
  emailVerification: (token: string) => `email_verification:${token}`,
  mergeToken: (token: string) => `merge_token:${token}`,

  // User-related keys
  userActive: (userId: string) => `user:active:${userId}`,
  userMetrics: (userId: string) => `user:metrics:${userId}`,
  userRank: (userId: string) => `user:rank:${userId}`,

  // Job tracking
  jobActive: (jobId: string) => `job:active:${jobId}`,
  jobFailures: (queueName: string, date: string) =>
    `failures:${queueName}:${date}`,

  // Cache keys
  githubUser: (username: string) => `github:user:${username}`,
  githubRepos: (username: string) => `github:repos:${username}`,
  leetcodeProfile: (username: string) => `leetcode:profile:${username}`,
  leaderboard: (type: string) => `leaderboard:${type}`,

  // Metrics
  metricsMinute: (minute: string) => `metrics:minute:${minute}`,
  metricsHour: (hour: string) => `metrics:hour:${hour}`,

  // Activity tracking
  dailyActivity: (userId: string, date: string) =>
    `activity:daily:${userId}:${date}`,
  weeklyActivity: (userId: string, week: string) =>
    `activity:weekly:${userId}:${week}`,
  monthlyActivity: (userId: string, month: string) =>
    `activity:monthly:${userId}:${month}`,
  streakData: (userId: string) => `streak:${userId}`,
} as const;
