import { Queue } from "bullmq";
import { redis } from "../config/redis";

// Queue names
export const QUEUE_NAMES = {
  GITHUB_SYNC: "github-sync",
  LEETCODE_SYNC: "leetcode-sync",
  SCORE_CALCULATION: "score-calculation",
  BATCH_SYNC: "batch-sync",
  HIREABILITY_ANALYSIS: "hireability-analysis",
} as const;

// Create queues
export const githubQueue = new Queue(QUEUE_NAMES.GITHUB_SYNC, {
  connection: redis,
  defaultJobOptions: {
    removeOnComplete: 100,
    removeOnFail: 50,
    attempts: 2,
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
    attempts: 2,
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

export const hireabilityQueue = new Queue(QUEUE_NAMES.HIREABILITY_ANALYSIS, {
  connection: redis,
  defaultJobOptions: {
    removeOnComplete: 50,
    removeOnFail: 25,
    attempts: 2,
    backoff: {
      type: "exponential",
      delay: 5000, // 5s delay for retries
    },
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

export interface HireabilityAnalysisJob {
  userId: string;
  requestedAt: Date;
  analysisDepth: "detailed" | "basic";
  includeMarketData?: boolean;
  // Validation flags (set during job creation)
  hasGithubOAuth: boolean;
  hasLeetcodeConnected: boolean;
}

export interface HireabilityEligibilityCheck {
  userId: string;
  hasGithubOAuth: boolean;
  hasLeetcodeConnected: boolean;
  analysesUsedThisMonth: number;
  analysesRemaining: number;
  isEligible: boolean;
  reason?: string; // Why not eligible
  nextResetDate: Date;
}
