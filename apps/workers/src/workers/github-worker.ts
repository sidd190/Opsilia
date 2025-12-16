import { Worker } from "bullmq";
import { redis } from "../config/redis";
import { logger } from "../config/logger";
import { QUEUE_NAMES, GitHubSyncJob } from "../queues";
import { GitHubService } from "../services/github.service";
import { GitHubBatchService } from "../services/github-batch.service";
import { SmartRetryService } from "../services/smart-retry.service";
import { scoreQueue } from "../queues";

export class GitHubWorker {
  private worker: Worker;
  private githubService: GitHubService;
  private batchProcessor: GitHubBatchService;
  private smartRetry: SmartRetryService;

  constructor() {
    this.githubService = new GitHubService();
    this.batchProcessor = new GitHubBatchService();
    this.smartRetry = new SmartRetryService();

    this.worker = new Worker(
      QUEUE_NAMES.GITHUB_SYNC,
      async (job) => {
        const { userId, githubUsername, githubToken, tier, forceRefresh } =
          job.data as GitHubSyncJob;

        logger.info(
          `Processing GitHub sync for user ${userId} (${githubUsername}), tier: ${tier}`,
        );
        const startTime = Date.now();

        // Check if we should attempt processing
        const shouldAttempt = await this.smartRetry.shouldAttempt(
          userId,
          "github",
        );
        if (!shouldAttempt.shouldAttempt) {
          logger.warn(
            `Skipping GitHub sync for user ${userId}: ${shouldAttempt.reason}`,
          );
          throw new Error(`Retry blocked: ${shouldAttempt.reason}`);
        }

        try {
          const userTier = githubToken ? "premium" : "essential";

          logger.info(
            `User ${userId} tier: ${userTier} (OAuth: ${!!githubToken})`,
          );

          // Use enhanced GitHub service with tiered approach
          const stats = await this.githubService.fetchUserStatsEfficiently(
            githubUsername,
            !forceRefresh, // Use cache unless force refresh
            userId,
            githubToken, // Pass OAuth token for higher rate limits
            userTier as "essential" | "premium",
          );

          // Save stats to database
          await this.githubService.saveStats(userId, githubUsername, stats);

          // Queue score calculation job
          await scoreQueue.add(
            "calculate-combined-score",
            {
              userId,
              type: "github",
              data: {
                score: stats.score,
                stats: stats,
              },
            },
            {
              priority: tier === 0 ? 1 : 10, // Higher priority for instant tier
            },
          );

          const processingTime = Date.now() - startTime;
          logger.info(
            `GitHub sync completed for user ${userId}: ${stats.score} points in ${processingTime}ms`,
          );

          // Record success to reset retry attempts
          await this.smartRetry.recordSuccess(userId, "github");

          return {
            success: true,
            userId,
            username: githubUsername,
            score: stats.score,
            processingTime,
            apiCallsUsed: userTier === "premium" ? 8 : 4,
            stats: {
              commits: stats.totalCommits,
              prs: stats.totalPRs,
              issues: stats.totalIssues,
              reviews: stats.totalReviews,
              stars: stats.totalStars,
              activityLevel: stats.activityLevel,
              primaryLanguage: stats.primaryLanguage,
            },
          };
        } catch (error: any) {
          const processingTime = Date.now() - startTime;

          // Determine if this is a rate limit error
          const isRateLimit =
            error.message?.includes("rate limit") ||
            error.message?.includes("API rate limit exceeded") ||
            error.status === 403;

          // Record failure for smart retry
          const retryResult = await this.smartRetry.recordFailure(
            userId,
            "github",
            error.message,
            isRateLimit,
          );

          logger.error(
            `GitHub sync failed for user ${userId} (${githubUsername}) in ${processingTime}ms:`,
            {
              message: error.message,
              willRetry: retryResult.willRetry,
              nextRetryAt: retryResult.nextRetryAt?.toISOString(),
              isRateLimit,
              name: error.name,
            },
          );

          throw error;
        }
      },
      {
        connection: redis,
        concurrency: 100,
        limiter: {
          max: 120,
          duration: 60 * 1000,
        },
      },
    );

    this.worker.on("completed", (job) => {
      logger.debug(
        `GitHub job ${job.id} completed for user ${job.data.userId}`,
      );
    });

    this.worker.on("failed", (job, err) => {
      logger.error(
        `GitHub job ${job?.id} failed for user ${job?.data?.userId}:`,
        err,
      );
    });

    this.worker.on("error", (err) => {
      logger.error("GitHub worker error:", err);
    });
  }

  async close(): Promise<void> {
    await this.worker.close();
  }
}
