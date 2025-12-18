import { SmartRetryService } from "../services/smart-retry.service";
import { githubQueue, leetcodeQueue } from "../queues";
import { logger } from "../config/logger";

export class RetrySchedulerJob {
  private intervalId: NodeJS.Timeout | null = null;
  private smartRetry: SmartRetryService;
  private readonly INTERVAL_MS = 5 * 60 * 1000; // Check every 5 minutes

  constructor() {
    this.smartRetry = new SmartRetryService();
  }

  start(): void {
    // Run immediately on start
    this.processRetries();

    // Then run every 5 minutes
    this.intervalId = setInterval(
      this.processRetries.bind(this),
      this.INTERVAL_MS,
    );

    logger.debug("Retry scheduler started (every 5 minutes)");
  }

  stop(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
      logger.info("Retry scheduler stopped");
    }
  }

  private async processRetries(): Promise<void> {
    try {
      logger.debug("Processing scheduled retries...");

      // Get retry statistics
      const stats = await this.smartRetry.getRetryStats();

      if (
        stats.github.pendingRetries > 0 ||
        stats.leetcode.pendingRetries > 0
      ) {
        logger.info(
          `Retry stats - GitHub: ${stats.github.pendingRetries} pending, ${stats.github.permanentFailures} failed | LeetCode: ${stats.leetcode.pendingRetries} pending, ${stats.leetcode.permanentFailures} failed`,
        );
      }

      // Process GitHub retries (limited to avoid overwhelming the system)
      const githubRetries = await this.smartRetry.getUsersReadyForRetry(
        "github",
        5,
      );
      for (const userId of githubRetries) {
        try {
          // Get user info to retry
          const user = await this.getUserInfo(userId);
          if (user && user.githubUsername) {
            await githubQueue.add(
              "github-sync-retry",
              {
                userId,
                githubUsername: user.githubUsername,
                tier: 3, // Low priority for retries
                forceRefresh: false,
              },
              {
                priority: 20, // Lower priority than new jobs
                delay: Math.random() * 30000, // Random delay up to 30 seconds
              },
            );

            logger.info(
              `Scheduled GitHub retry for user ${userId} (${user.githubUsername})`,
            );
          }
        } catch (error: any) {
          logger.error(
            `Failed to schedule GitHub retry for user ${userId}:`,
            error,
          );
        }
      }

      // Process LeetCode retries (limited to avoid overwhelming the system)
      const leetcodeRetries = await this.smartRetry.getUsersReadyForRetry(
        "leetcode",
        8,
      );
      for (const userId of leetcodeRetries) {
        try {
          // Get user info to retry
          const user = await this.getUserInfo(userId);
          if (user && user.leetcodeUsername) {
            await leetcodeQueue.add(
              "leetcode-sync-retry",
              {
                userId,
                leetcodeUsername: user.leetcodeUsername,
                tier: 3, // Low priority for retries
                forceRefresh: false,
              },
              {
                priority: 20, // Lower priority than new jobs
                delay: Math.random() * 15000, // Random delay up to 15 seconds
              },
            );

            logger.info(
              `Scheduled LeetCode retry for user ${userId} (${user.leetcodeUsername})`,
            );
          }
        } catch (error: any) {
          logger.error(
            `Failed to schedule LeetCode retry for user ${userId}:`,
            error,
          );
        }
      }

      // Log circuit breaker status
      if (stats.github.circuitBreakerOpen) {
        logger.warn("GitHub circuit breaker is OPEN - retries blocked");
      }
      if (stats.leetcode.circuitBreakerOpen) {
        logger.warn("LeetCode circuit breaker is OPEN - retries blocked");
      }
    } catch (error: any) {
      logger.error("Retry scheduler processing failed:", error);
    }
  }

  private async getUserInfo(
    userId: string,
  ): Promise<{ githubUsername?: string; leetcodeUsername?: string } | null> {
    try {
      // Import prisma dynamically to avoid circular dependencies
      const { prisma } = await import("@repo/database");

      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
          githubUsername: true,
          leetcodeUsername: true,
        },
      });

      return user;
    } catch (error: any) {
      logger.error(`Failed to get user info for ${userId}:`, error);
      return null;
    }
  }

  // Manual trigger for immediate retry processing
  async triggerNow(): Promise<void> {
    await this.processRetries();
  }

  // Get current retry statistics
  async getStats(): Promise<any> {
    return await this.smartRetry.getRetryStats();
  }
}
