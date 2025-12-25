import { Injectable, Logger } from "@nestjs/common";
import { PrismaService } from "../database/prisma.service";
import { RedisService } from "../redis/redis.service";
import { GitHubTokenService } from "../github/services/github-token.service";
import { UserTierService } from "./services/user-tier.service";
import { Queue } from "bullmq";

@Injectable()
export class SyncService {
  private readonly logger = new Logger(SyncService.name);
  private githubQueue: Queue;
  private leetcodeQueue: Queue;
  private scoreQueue: Queue;

  constructor(
    private prisma: PrismaService,
    private redisService: RedisService,
    private githubTokenService: GitHubTokenService,
    private userTierService: UserTierService,
  ) {
    // Initialize queues
    this.githubQueue = new Queue("github-sync", {
      connection: {
        host: process.env.REDIS_HOST || "localhost",
        port: parseInt(process.env.REDIS_PORT || "6379"),
        maxRetriesPerRequest: null,
      },
    });

    this.leetcodeQueue = new Queue("leetcode-sync", {
      connection: {
        host: process.env.REDIS_HOST || "localhost",
        port: parseInt(process.env.REDIS_PORT || "6379"),
        maxRetriesPerRequest: null,
      },
    });

    this.scoreQueue = new Queue("score-calculation", {
      connection: {
        host: process.env.REDIS_HOST || "localhost",
        port: parseInt(process.env.REDIS_PORT || "6379"),
        maxRetriesPerRequest: null,
      },
    });
  }

  // Sync user's GitHub data
  async syncGitHub(
    userId: string,
    githubUsername: string,
    githubToken?: string,
    priority: "instant" | "normal" | "low" = "normal",
  ) {
    try {
      // Use Redis lock to prevent duplicate syncs
      const lockKey = `sync_lock:github:${userId}`;
      const lockValue = Date.now().toString();
      const lockTTL = 300; // 5 minutes lock

      // Try to acquire lock - check if key exists first
      const existingLock = await this.redisService.get(lockKey);
      if (existingLock) {
        this.logger.warn(
          `GitHub sync locked for user ${userId}, existing lock: ${existingLock}`,
        );
        return {
          success: false,
          message: "GitHub sync already in progress",
          estimatedTime: "Please wait for current sync to complete",
        };
      }

      // Set the lock
      await this.redisService.set(lockKey, lockValue, lockTTL);

      // Check if there's already an active job for this user
      const activeJobs = await this.githubQueue.getJobs(
        ["waiting", "active"],
        0,
        -1,
      );
      const existingJob = activeJobs.find((job) => job.data.userId === userId);

      if (existingJob) {
        this.logger.warn(
          `GitHub sync already in progress for user ${userId}, job: ${existingJob.id}`,
        );
        return {
          success: true,
          jobId: existingJob.id,
          message: "GitHub sync already in progress",
          estimatedTime: "Already running",
        };
      }

      // Check last sync time to prevent too frequent syncs
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          developerProfile: {
            select: {
              githubAnalyzedAt: true,
            },
          },
        },
      });

      const lastSynced = user?.developerProfile?.githubAnalyzedAt;
      if (lastSynced && priority !== "instant") {
        const timeSinceLastSync = Date.now() - lastSynced.getTime();
        const minInterval = 5 * 60 * 1000; // 5 minutes minimum between syncs

        if (timeSinceLastSync < minInterval) {
          const remainingTime = Math.ceil(
            (minInterval - timeSinceLastSync) / 1000 / 60,
          );
          // Release lock since we're not proceeding
          await this.redisService.del(lockKey);
          this.logger.warn(
            `GitHub sync too frequent for user ${userId}, last synced ${remainingTime}m ago`,
          );
          return {
            success: false,
            message: `Please wait ${remainingTime} more minutes before syncing again`,
            remainingTime: Math.ceil((minInterval - timeSinceLastSync) / 1000),
          };
        }
      }

      const tierMap = {
        instant: 0,
        normal: 1,
        low: 2,
      };

      const job = await this.githubQueue.add(
        "sync-github-user",
        {
          userId,
          githubUsername,
          githubToken,
          tier: tierMap[priority],
          forceRefresh: priority === "instant",
          lockKey, // Pass lock key to worker for cleanup
        },
        {
          priority: tierMap[priority],
          delay: priority === "instant" ? 0 : tierMap[priority] * 1000,
          jobId: `github-${userId}-${Date.now()}`, // Unique job ID
          removeOnComplete: 10,
          removeOnFail: 5,
        },
      );

      this.logger.log(
        `GitHub sync queued for user ${userId} (${githubUsername}), job: ${job.id}`,
      );

      return {
        success: true,
        jobId: job.id,
        message: "GitHub sync job queued successfully",
        estimatedTime: priority === "instant" ? "30 seconds" : "1-2 minutes",
      };
    } catch (error: any) {
      this.logger.error(
        `Failed to queue GitHub sync for user ${userId}:`,
        error,
      );
      throw error;
    }
  }

  // Sync user's LeetCode data
  async syncLeetCode(
    userId: string,
    leetcodeUsername: string,
    priority: "instant" | "normal" | "low" = "normal",
  ) {
    try {
      // Use Redis lock to prevent duplicate syncs
      const lockKey = `sync_lock:leetcode:${userId}`;
      const lockValue = Date.now().toString();
      const lockTTL = 300; // 5 minutes lock

      // Try to acquire lock - check if key exists first
      const existingLock = await this.redisService.get(lockKey);
      if (existingLock) {
        this.logger.warn(
          `LeetCode sync locked for user ${userId}, existing lock: ${existingLock}`,
        );
        return {
          success: false,
          message: "LeetCode sync already in progress",
          estimatedTime: "Please wait for current sync to complete",
        };
      }

      // Set the lock
      await this.redisService.set(lockKey, lockValue, lockTTL);

      // Check if there's already an active job for this user
      const activeJobs = await this.leetcodeQueue.getJobs(
        ["waiting", "active"],
        0,
        -1,
      );
      const existingJob = activeJobs.find((job) => job.data.userId === userId);

      if (existingJob) {
        this.logger.warn(
          `LeetCode sync already in progress for user ${userId}, job: ${existingJob.id}`,
        );
        return {
          success: true,
          jobId: existingJob.id,
          message: "LeetCode sync already in progress",
          estimatedTime: "Already running",
        };
      }

      // Check last sync time to prevent too frequent syncs
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          developerProfile: {
            select: {
              leetcodeAnalyzedAt: true,
            },
          },
        },
      });

      const lastSynced = user?.developerProfile?.leetcodeAnalyzedAt;
      if (lastSynced && priority !== "instant") {
        const timeSinceLastSync = Date.now() - lastSynced.getTime();
        const minInterval = 10 * 60 * 1000; // 10 minutes minimum between syncs for LeetCode

        if (timeSinceLastSync < minInterval) {
          const remainingTime = Math.ceil(
            (minInterval - timeSinceLastSync) / 1000 / 60,
          );
          // Release lock since we're not proceeding
          await this.redisService.del(lockKey);
          this.logger.warn(
            `LeetCode sync too frequent for user ${userId}, last synced ${remainingTime}m ago`,
          );
          return {
            success: false,
            message: `Please wait ${remainingTime} more minutes before syncing again`,
            remainingTime: Math.ceil((minInterval - timeSinceLastSync) / 1000),
          };
        }
      }

      const tierMap = {
        instant: 0,
        normal: 1,
        low: 2,
      };

      const job = await this.leetcodeQueue.add(
        "sync-leetcode-user",
        {
          userId,
          leetcodeUsername,
          tier: tierMap[priority],
          forceRefresh: priority === "instant",
          lockKey, // Pass lock key to worker for cleanup
        },
        {
          priority: tierMap[priority],
          delay: priority === "instant" ? 0 : tierMap[priority] * 1000,
          jobId: `leetcode-${userId}-${Date.now()}`, // Unique job ID
          removeOnComplete: 10,
          removeOnFail: 5,
        },
      );

      this.logger.log(
        `LeetCode sync queued for user ${userId} (${leetcodeUsername}), job: ${job.id}`,
      );

      return {
        success: true,
        jobId: job.id,
        message: "LeetCode sync job queued successfully",
        estimatedTime: priority === "instant" ? "15 seconds" : "30-60 seconds",
      };
    } catch (error: any) {
      this.logger.error(
        `Failed to queue LeetCode sync for user ${userId}:`,
        error,
      );
      throw error;
    }
  }

  // Sync both platforms for a user
  async syncUser(
    userId: string,
    options: {
      githubUsername?: string;
      githubToken?: string;
      leetcodeUsername?: string;
      priority?: "instant" | "normal" | "low";
    } = {},
  ) {
    const {
      githubUsername,
      githubToken,
      leetcodeUsername,
      priority = "normal",
    } = options;
    const results = [];

    if (githubUsername) {
      const githubResult = await this.syncGitHub(
        userId,
        githubUsername,
        githubToken,
        priority,
      );
      results.push({ platform: "github", ...githubResult });
    }

    if (leetcodeUsername) {
      const leetcodeResult = await this.syncLeetCode(
        userId,
        leetcodeUsername,
        priority,
      );
      results.push({ platform: "leetcode", ...leetcodeResult });
    }

    if (results.length === 0) {
      return {
        success: false,
        message: "No platforms specified for sync",
      };
    }

    // Queue combined score calculation if both platforms are being synced
    if (results.length > 1) {
      await this.scoreQueue.add(
        "calculate-combined-score",
        {
          userId,
          type: "combined",
        },
        {
          priority: priority === "instant" ? 0 : 1,
          delay: 10000, // Wait 10 seconds for individual syncs to complete
        },
      );
    }

    return {
      success: true,
      message: `Sync jobs queued for ${results.length} platform(s)`,
      results,
    };
  }

  // Get user's current sync status and scores
  async getUserSyncStatus(userId: string) {
    try {
      // Fix N+1 query by using a single query with include
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          githubUsername: true,
          githubToken: true,
          leetcodeUsername: true,
          developerProfile: {
            select: {
              githubScore: true,
              leetcodeScore: true,
              combinedScore: true,
              githubAnalyzedAt: true,
              leetcodeAnalyzedAt: true,
              lastAnalyzedAt: true,
              githubStats: true,
              leetcodeStats: true,
            },
          },
        },
      });

      if (!user || !user.developerProfile) {
        return {
          github: { connected: false, score: 0, tier: "essential" },
          leetcode: { connected: false, score: 0, tier: "essential" },
          combined: { score: 0 },
          message: "Profile not found",
        };
      }

      const profile = user.developerProfile;

      const now = new Date();
      const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);

      // Check if there are active jobs in the queue
      const [githubActiveJobs, leetcodeActiveJobs] = await Promise.all([
        this.githubQueue.getJobs(["waiting", "active"], 0, -1),
        this.leetcodeQueue.getJobs(["waiting", "active"], 0, -1),
      ]);

      const hasActiveGithubJob = githubActiveJobs.some(
        (job) => job.data.userId === userId,
      );
      const hasActiveLeetcodeJob = leetcodeActiveJobs.some(
        (job) => job.data.userId === userId,
      );

      // Determine GitHub tier
      const hasGithubToken = await this.githubTokenService.hasToken(userId);
      const githubTier = hasGithubToken ? "premium" : "essential";

      // Determine LeetCode tier (for now, assume essential unless premium user)
      const leetcodeTier = "essential"; // This could be enhanced with premium user detection

      return {
        github: {
          connected: !!user.githubUsername,
          hasToken: hasGithubToken,
          username: user.githubUsername,
          score: profile.githubScore || 0,
          lastSynced: profile.githubAnalyzedAt,
          needsSync:
            hasActiveGithubJob ||
            !profile.githubAnalyzedAt ||
            profile.githubAnalyzedAt < oneHourAgo ||
            (hasGithubToken && !profile.githubAnalyzedAt),
          stats: profile.githubStats || {
            totalCommits: 0,
            totalPRs: 0,
            totalIssues: 0,
            reviews: 0,
            stars: 0,
            activityLevel: "low",
            primaryLanguage: "Unknown",
          },
          tier: githubTier,
        },
        leetcode: {
          connected: !!user.leetcodeUsername,
          username: user.leetcodeUsername,
          score: profile.leetcodeScore || 0,
          lastSynced: profile.leetcodeAnalyzedAt,
          needsSync:
            hasActiveLeetcodeJob ||
            !profile.leetcodeAnalyzedAt ||
            profile.leetcodeAnalyzedAt < oneHourAgo,
          stats: profile.leetcodeStats || {
            totalSolved: 0,
            easySolved: 0,
            mediumSolved: 0,
            hardSolved: 0,
            ranking: 0,
            acceptanceRate: 0,
            contestRating: 0,
            badges: 0,
          },
          tier: leetcodeTier,
        },
        combined: {
          score: profile.combinedScore || 0,
          lastCalculated: profile.lastAnalyzedAt,
        },
      };
    } catch (error: any) {
      this.logger.error(`Failed to get sync status for user ${userId}:`, error);
      throw error;
    }
  }

  // Trigger instant sync for a user (used after OAuth or profile updates)
  async triggerInstantSync(userId: string) {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          githubUsername: true,
          githubToken: true,
          leetcodeUsername: true,
        },
      });

      if (!user) {
        throw new Error("User not found");
      }

      // Get encrypted token from secure storage
      const githubToken = user.githubUsername
        ? await this.githubTokenService.getToken(userId)
        : undefined;

      return await this.syncUser(userId, {
        githubUsername: user.githubUsername || undefined,
        githubToken,
        leetcodeUsername: user.leetcodeUsername || undefined,
        priority: "instant",
      });
    } catch (error: any) {
      this.logger.error(
        `Failed to trigger instant sync for user ${userId}:`,
        error,
      );
      throw error;
    }
  }

  // Get queue statistics (for admin/monitoring)
  async getQueueStats() {
    try {
      const [githubStats, leetcodeStats, scoreStats] = await Promise.all([
        Promise.all([
          this.githubQueue.getWaiting(),
          this.githubQueue.getActive(),
          this.githubQueue.getCompleted(),
          this.githubQueue.getFailed(),
        ]).then(([waiting, active, completed, failed]) => ({
          name: "github-sync",
          waiting,
          active,
          completed,
          failed,
        })),
        Promise.all([
          this.leetcodeQueue.getWaiting(),
          this.leetcodeQueue.getActive(),
          this.leetcodeQueue.getCompleted(),
          this.leetcodeQueue.getFailed(),
        ]).then(([waiting, active, completed, failed]) => ({
          name: "leetcode-sync",
          waiting,
          active,
          completed,
          failed,
        })),
        Promise.all([
          this.scoreQueue.getWaiting(),
          this.scoreQueue.getActive(),
          this.scoreQueue.getCompleted(),
          this.scoreQueue.getFailed(),
        ]).then(([waiting, active, completed, failed]) => ({
          name: "score-calculation",
          waiting,
          active,
          completed,
          failed,
        })),
      ]);

      return {
        github: {
          ...githubStats,
          waiting: githubStats.waiting.length,
          active: githubStats.active.length,
          completed: githubStats.completed.length,
          failed: githubStats.failed.length,
        },
        leetcode: {
          ...leetcodeStats,
          waiting: leetcodeStats.waiting.length,
          active: leetcodeStats.active.length,
          completed: leetcodeStats.completed.length,
          failed: leetcodeStats.failed.length,
        },
        score: {
          ...scoreStats,
          waiting: scoreStats.waiting.length,
          active: scoreStats.active.length,
          completed: scoreStats.completed.length,
          failed: scoreStats.failed.length,
        },
      };
    } catch (error: any) {
      this.logger.error("Failed to get queue stats:", error);
      throw error;
    }
  }
}
