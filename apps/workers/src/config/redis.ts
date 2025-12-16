import { Redis } from "ioredis";

const redis = new Redis({
  host: process.env.REDIS_HOST || "localhost",
  port: parseInt(process.env.REDIS_PORT || "6379"),
  maxRetriesPerRequest: null, // Required for BullMQ
  enableReadyCheck: false,
});

export { redis };

// Cache TTL constants
export const CACHE_TTL = {
  GITHUB_USER: 60 * 60, // 1 hour
  GITHUB_REPOS: 60 * 30, // 30 minutes
  GITHUB_ACTIVITY: 60 * 15, // 15 minutes
  LEETCODE_PROFILE: 60 * 60 * 2, // 2 hours
  LEETCODE_PROBLEMS: 60 * 60 * 6, // 6 hours
  SCORES: 60 * 10, // 10 minutes
  ACTIVITY_SUMMARY: 60 * 30, // 30 minutes
  RECENT_ACTIVITIES: 60 * 15, // 15 minutes
  DETAILED_STATS: 60 * 60, // 1 hour
  LEADERBOARD: 60 * 15, // 15 minutes
  USER_RANK: 60 * 30, // 30 minutes
} as const;
