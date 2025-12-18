import { Injectable, Logger } from "@nestjs/common";
import { PrismaService } from "../database/prisma.service";
import { RedisService } from "../redis/redis.service";
import { GitHubTokenService } from "../github/services/github-token.service";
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
        },
        {
          priority: tierMap[priority],
          delay: priority === "instant" ? 0 : tierMap[priority] * 1000,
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
        },
        {
          priority: tierMap[priority],
          delay: priority === "instant" ? 0 : tierMap[priority] * 1000,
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
          github: { connected: false, score: 0 },
          leetcode: { connected: false, score: 0 },
          combined: { score: 0 },
          message: "Profile not found",
        };
      }

      const profile = user.developerProfile;

      const now = new Date();
      const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);

      return {
        github: {
          connected: !!user.githubUsername,
          hasToken: await this.githubTokenService.hasToken(userId),
          username: user.githubUsername,
          score: profile.githubScore || 0,
          lastSynced: profile.githubAnalyzedAt,
          needsSync:
            !profile.githubAnalyzedAt || profile.githubAnalyzedAt < oneHourAgo,
          stats: profile.githubStats,
        },
        leetcode: {
          connected: !!user.leetcodeUsername,
          username: user.leetcodeUsername,
          score: profile.leetcodeScore || 0,
          lastSynced: profile.leetcodeAnalyzedAt,
          needsSync:
            !profile.leetcodeAnalyzedAt ||
            profile.leetcodeAnalyzedAt < oneHourAgo,
          stats: profile.leetcodeStats,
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
