import { Queue } from "bullmq";
import { redis } from "../config/redis";

// Queue names
export const QUEUE_NAMES = {
  GITHUB_SYNC: "github-sync",
  LEETCODE_SYNC: "leetcode-sync",
  SCORE_CALCULATION: "score-calculation",
  BATCH_SYNC: "batch-sync",
} as const;

// Create queues
export const githubQueue = new Queue(QUEUE_NAMES.GITHUB_SYNC, {
  connection: redis,
  defaultJobOptions: {
    removeOnComplete: 100,
    removeOnFail: 50,
    attempts: 3,
    backoff: {
      type: "exponential",
      delay: 2000,
    },
  },
});

export const leetcodeQueue = new Queue(QUEUE_NAMES.LEETCODE_SYNC, {
  connection: redis,
  defaultJobOptions: {
    removeOnComplete: 100,
    removeOnFail: 50,
    attempts: 3,
    backoff: {
      type: "exponential",
      delay: 2000,
    },
  },
});

export const scoreQueue = new Queue(QUEUE_NAMES.SCORE_CALCULATION, {
  connection: redis,
  defaultJobOptions: {
    removeOnComplete: 50,
    removeOnFail: 25,
    attempts: 2,
    backoff: {
      type: "exponential",
      delay: 1000,
    },
  },
});

export const batchQueue = new Queue(QUEUE_NAMES.BATCH_SYNC, {
  connection: redis,
  defaultJobOptions: {
    removeOnComplete: 10,
    removeOnFail: 10,
    attempts: 1,
  },
});

// Processing tiers for priority
export enum ProcessingTier {
  INSTANT = 0, // New signups, premium users
  REAL_TIME = 1, // Active users (< 24h activity)
  HOURLY = 2, // Regular users (< 7d activity)
  DAILY = 3, // Inactive users (> 7d activity)
}

// Job data interfaces
export interface GitHubSyncJob {
  userId: string;
  githubUsername: string;
  githubToken?: string;
  tier: ProcessingTier;
  forceRefresh?: boolean;
}

export interface LeetCodeSyncJob {
  userId: string;
  leetcodeUsername: string;
  tier: ProcessingTier;
  forceRefresh?: boolean;
}

export interface ScoreCalculationJob {
  userId: string;
  type: "github" | "leetcode" | "combined";
  data?: any;
}
