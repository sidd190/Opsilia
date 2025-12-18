import { Worker } from "bullmq";
import { redis } from "../config/redis";
import { logger } from "../config/logger";
import { QUEUE_NAMES, LeetCodeSyncJob } from "../queues";
import { LeetCodeService } from "../services/leetcode.service";
import { SmartRetryService } from "../services/smart-retry.service";
import { scoreQueue } from "../queues";

export class LeetCodeWorker {
  private worker: Worker;
  private leetcodeService: LeetCodeService;
  private smartRetry: SmartRetryService;

  constructor() {
    this.leetcodeService = new LeetCodeService();
    this.smartRetry = new SmartRetryService();

    logger.debug("LeetCode worker initialized with proxy support");
    this.worker = new Worker(
      QUEUE_NAMES.LEETCODE_SYNC,
      async (job) => {
        const { userId, leetcodeUsername, tier, forceRefresh, isPremium } =
          job.data as LeetCodeSyncJob & { isPremium?: boolean };

        logger.info(
          `Processing LeetCode sync for user ${userId} (${leetcodeUsername}), tier: ${tier}`,
        );
        const startTime = Date.now();

        // const shouldAttempt = await this.smartRetry.shouldAttempt(userId, "leetcode");
        // if (!shouldAttempt.shouldAttempt) {
        //   logger.warn(`Skipping LeetCode sync for user ${userId}: ${shouldAttempt.reason}`);
        //   return { success: false, skipped: true, userId, reason: shouldAttempt.reason };
        // }

        try {
          const userTier = isPremium || tier === 0 ? "premium" : "essential";

          logger.info(
            `User ${userId} tier: ${userTier} (Premium: ${isPremium || tier === 0})`,
          );

          // Use enhanced LeetCode service with tiered approach
          const stats = await this.leetcodeService.fetchUserStats(
            leetcodeUsername,
            !forceRefresh, // Use cache unless force refresh
            userId,
            userTier as "essential" | "premium",
          );

          const score = this.leetcodeService.calculateScore(stats);

          await this.leetcodeService.saveStats(
            userId,
            leetcodeUsername,
            stats,
            score,
          );
          await scoreQueue.add(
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
              priority: tier === 0 ? 1 : 10, // Higher priority for instant tier
            },
          );

          const processingTime = Date.now() - startTime;

          logger.info(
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

          logger.error(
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
      },
      {
        connection: redis,
        concurrency: parseInt(process.env.LEETCODE_WORKER_CONCURRENCY || "5"), // Reduce concurrency
        stalledInterval: 30 * 1000, // 30 seconds stall check
        maxStalledCount: 1, // Max 1 stall before failing
        limiter: {
          max: parseInt(process.env.LEETCODE_WORKER_RATE_LIMIT || "10"), // Reduce rate limit
          duration: 60 * 1000,
        },
      },
    );

    // Add comprehensive debug logging
    this.worker.on("ready", () => {
      logger.info("Worker ready");
    });

    this.worker.on("active", (job) => {
      logger.debug(`Processing job ${job.id}`);
    });

    this.worker.on("completed", (job) => {
      logger.info(
        ` LeetCode job ${job.id} COMPLETED for user ${job.data.userId} in ${Date.now() - job.processedOn}ms`,
      );
    });

    this.worker.on("failed", (job, err) => {
      logger.error(
        ` LeetCode job ${job?.id} FAILED for user ${job?.data?.userId}:`,
        {
          error: err?.message || "Unknown error",
          stack: err?.stack,
          jobData: job?.data,
          failedReason: job?.failedReason,
          leetcodeUsername: job?.data?.leetcodeUsername,
        },
      );
    });

    this.worker.on("error", (err) => {
      logger.error(" LeetCode worker ERROR:", {
        error: err?.message || "Unknown error",
        stack: err?.stack,
        name: err?.name,
      });
    });

    this.worker.on("stalled", (jobId) => {
      logger.warn(` LeetCode job ${jobId} STALLED`);
    });

    logger.info(" LeetCode Worker initialized and listening...");
  }

  async close(): Promise<void> {
    await this.worker.close();
  }
}
