import { Injectable, Inject, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { InjectQueue } from "@nestjs/bullmq";
import { Queue } from "bullmq";
import { SmartRetryService } from "../services/smart-retry.service";
import { PrismaService } from "../database/prisma.service";

@Injectable()
export class RetrySchedulerService {
  private readonly logger = new Logger(RetrySchedulerService.name);
  private readonly MAX_GITHUB_RETRIES = 5;
  private readonly MAX_LEETCODE_RETRIES = 8;

  constructor(
    @Inject(SmartRetryService)
    private readonly smartRetry: SmartRetryService,
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
    @InjectQueue("github-sync") private readonly githubQueue: Queue,
    @InjectQueue("leetcode-sync") private readonly leetcodeQueue: Queue,
  ) {
    this.logger.log("🔄 Retry scheduler initialized");
  }

  @Cron(CronExpression.EVERY_5_MINUTES)
  async processRetries(): Promise<void> {
    try {
      this.logger.debug("⏰ Processing scheduled retries...");

      // Get retry statistics
      const stats = await this.smartRetry.getRetryStats();

      if (
        stats.github.pendingRetries > 0 ||
        stats.leetcode.pendingRetries > 0
      ) {
        this.logger.log(
          `📊 Retry stats - GitHub: ${stats.github.pendingRetries} pending, ${stats.github.permanentFailures} failed | LeetCode: ${stats.leetcode.pendingRetries} pending, ${stats.leetcode.permanentFailures} failed`,
        );
      }

      // Process GitHub retries
      await this.processGitHubRetries();

      // Process LeetCode retries
      await this.processLeetCodeRetries();

      // Log circuit breaker status
      if (stats.github.circuitBreakerOpen) {
        this.logger.warn("⚠️ GitHub circuit breaker is OPEN - retries blocked");
      }
      if (stats.leetcode.circuitBreakerOpen) {
        this.logger.warn(
          "⚠️ LeetCode circuit breaker is OPEN - retries blocked",
        );
      }
    } catch (error: any) {
      this.logger.error("❌ Retry scheduler processing failed:", error);
    }
  }

  private async processGitHubRetries(): Promise<void> {
    try {
      const githubRetries = await this.smartRetry.getUsersReadyForRetry(
        "github",
        this.MAX_GITHUB_RETRIES,
      );

      for (const userId of githubRetries) {
        try {
          const user = await this.getUserInfo(userId);
          if (user && user.githubUsername) {
            await this.githubQueue.add(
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

            this.logger.log(
              `🔄 Scheduled GitHub retry for user ${userId} (${user.githubUsername})`,
            );
          }
        } catch (error: any) {
          this.logger.error(
            `Failed to schedule GitHub retry for user ${userId}:`,
            error,
          );
        }
      }
    } catch (error: any) {
      this.logger.error("Failed to process GitHub retries:", error);
    }
  }

  private async processLeetCodeRetries(): Promise<void> {
    try {
      const leetcodeRetries = await this.smartRetry.getUsersReadyForRetry(
        "leetcode",
        this.MAX_LEETCODE_RETRIES,
      );

      for (const userId of leetcodeRetries) {
        try {
          const user = await this.getUserInfo(userId);
          if (user && user.leetcodeUsername) {
            await this.leetcodeQueue.add(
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

            this.logger.log(
              `🔄 Scheduled LeetCode retry for user ${userId} (${user.leetcodeUsername})`,
            );
          }
        } catch (error: any) {
          this.logger.error(
            `Failed to schedule LeetCode retry for user ${userId}:`,
            error,
          );
        }
      }
    } catch (error: any) {
      this.logger.error("Failed to process LeetCode retries:", error);
    }
  }

  private async getUserInfo(
    userId: string,
  ): Promise<{ githubUsername?: string; leetcodeUsername?: string } | null> {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          githubUsername: true,
          leetcodeUsername: true,
        },
      });

      return user;
    } catch (error: any) {
      this.logger.error(`Failed to get user info for ${userId}:`, error);
      return null;
    }
  }

  // Manual trigger for immediate retry processing
  async triggerNow(): Promise<void> {
    this.logger.log("🔄 Manual retry processing trigger requested");
    await this.processRetries();
  }

  // Get current retry statistics
  async getStats(): Promise<any> {
    return await this.smartRetry.getRetryStats();
  }
}
