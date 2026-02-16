import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Logger, Inject } from "@nestjs/common";
import { Job } from "bullmq";
import { PrismaService } from "../database/prisma.service";
import { LeetCodeSyncService } from "../services/leetcode-sync.service";
import { SmartRetryService } from "../services/smart-retry.service";
import { Queue } from "bullmq";
import { InjectQueue } from "@nestjs/bullmq";

interface LeetCodeSyncJob {
  userId: string;
  leetcodeUsername: string;
  tier: number;
  forceRefresh?: boolean;
  isPremium?: boolean;
}

/**
 * NestJS LeetCode sync worker with proper dependency injection
 * Migrated from legacy LeetCodeWorker class
 */
@Processor("leetcode-sync", {
  concurrency: parseInt(process.env.LEETCODE_WORKER_CONCURRENCY || "5"),
  limiter: {
    max: parseInt(process.env.LEETCODE_WORKER_RATE_LIMIT || "10"),
    duration: 60 * 1000,
  },
})
export class LeetCodeSyncWorker extends WorkerHost {
  private readonly logger = new Logger(LeetCodeSyncWorker.name);

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(LeetCodeSyncService)
    private readonly leetcodeService: LeetCodeSyncService,
    @Inject(SmartRetryService) private readonly smartRetry: SmartRetryService,
    @InjectQueue("score-calculation") private readonly scoreQueue: Queue,
  ) {
    super();
    this.logger.log("LeetCode Sync Worker initialized");
  }

  async process(job: Job<LeetCodeSyncJob>) {
    const { userId, leetcodeUsername, tier, forceRefresh, isPremium } =
      job.data;

    this.logger.log(
      `Processing LeetCode sync for user ${userId} (${leetcodeUsername}), tier: ${tier}`,
    );
    const startTime = Date.now();

    try {
      const userTier = isPremium || tier === 0 ? "premium" : "essential";

      this.logger.log(
        `User ${userId} tier: ${userTier} (Premium: ${isPremium || tier === 0})`,
      );

      // Fetch stats using the service
      const stats = await this.leetcodeService.fetchUserStats(
        leetcodeUsername,
        !forceRefresh,
        userId,
        userTier as "essential" | "premium",
      );

      const score = this.leetcodeService.calculateScore(stats);

      // Save stats to database
      await this.leetcodeService.saveStats(
        userId,
        leetcodeUsername,
        stats,
        score,
      );

      // Queue score calculation job
      await this.scoreQueue.add(
        "calculate-combined-score",
        {
          userId,
          type: "leetcode",
          data: {
            score: score,
            stats: stats,
            tier: stats.tier,
          },
        },
        {
          priority: tier === 0 ? 1 : 10,
        },
      );

      const processingTime = Date.now() - startTime;

      this.logger.log(
        `LeetCode sync completed for user ${userId}: ${score} points in ${processingTime}ms`,
      );

      // Record success to reset retry attempts
      await this.smartRetry.recordSuccess(userId, "leetcode");

      const upgradeMessage =
        userTier === "essential"
          ? "Upgrade to Premium for contest analysis, badges, and detailed insights!"
          : null;

      return {
        success: true,
        userId,
        username: leetcodeUsername,
        score: score,
        tier: stats.tier,
        processingTime,
        apiCallsUsed: userTier === "premium" ? 6 : 2,
        upgradeMessage,
        stats: {
          totalSolved: stats.totalSolved,
          easy: stats.easySolved,
          medium: stats.mediumSolved,
          hard: stats.hardSolved,
          ranking: stats.ranking,
          acceptanceRate: stats.acceptanceRate,
          ...(stats.contestRating && {
            contestRating: stats.contestRating,
          }),
          ...(stats.badges && { badges: stats.badges.length }),
          ...(stats.skillStats && {
            topSkills: stats.skillStats.slice(0, 5),
          }),
        },
      };
    } catch (error: any) {
      const processingTime = Date.now() - startTime;

      // Determine if this is a scraping/network error
      const isNetworkError =
        error.message?.includes("timeout") ||
        error.message?.includes("ECONNRESET") ||
        error.message?.includes("ENOTFOUND") ||
        error.code === "ECONNRESET";

      // Record failure for smart retry
      const retryResult = await this.smartRetry.recordFailure(
        userId,
        "leetcode",
        error.message,
        isNetworkError,
      );

      this.logger.error(
        `LeetCode sync failed for user ${userId} (${leetcodeUsername}) in ${processingTime}ms:`,
        {
          message: error.message,
          willRetry: retryResult.willRetry,
          nextRetryAt: retryResult.nextRetryAt?.toISOString(),
          isNetworkError,
          name: error.name,
        },
      );

      throw error;
    }
  }
}
