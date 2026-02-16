import { Injectable, Inject, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { InjectQueue } from "@nestjs/bullmq";
import { Queue } from "bullmq";
import { StaleDataDetectorService } from "../services/stale-data-detector.service";
import { ProcessingTier } from "../queues";

@Injectable()
export class AutoSyncSchedulerService {
  private readonly logger = new Logger(AutoSyncSchedulerService.name);
  private readonly MAX_USERS_PER_BATCH = 50;

  constructor(
    @Inject(StaleDataDetectorService)
    private readonly staleDataDetector: StaleDataDetectorService,
    @InjectQueue("github-sync") private readonly githubQueue: Queue,
    @InjectQueue("leetcode-sync") private readonly leetcodeQueue: Queue,
  ) {
    this.logger.log("🤖 Auto-sync scheduler initialized");
  }

  @Cron(CronExpression.EVERY_10_MINUTES)
  async processAutoSync(): Promise<void> {
    try {
      this.logger.debug(" Processing automatic sync jobs...");

      // Get stale data statistics for monitoring
      const stats = await this.staleDataDetector.getStaleDataStats();

      if (stats.github.total > 0 || stats.leetcode.total > 0) {
        this.logger.log(
          ` Stale data found - GitHub: ${stats.github.total} users (${stats.github.oauth} OAuth, ${stats.github.essential} Essential) | LeetCode: ${stats.leetcode.total} users (${stats.leetcode.premium} Premium, ${stats.leetcode.essential} Essential)`,
        );
      }

      // Find users with stale data
      const staleUsers = await this.staleDataDetector.findStaleUsers(
        this.MAX_USERS_PER_BATCH,
        ["github", "leetcode"],
      );

      if (staleUsers.length === 0) {
        this.logger.debug(" No stale data found, all users are up to date");
        return;
      }

      this.logger.log(` Queuing ${staleUsers.length} auto-sync jobs`);

      // Group users by platform for batch processing
      const githubUsers = staleUsers.filter(
        (user) => user.platform === "github",
      );
      const leetcodeUsers = staleUsers.filter(
        (user) => user.platform === "leetcode",
      );

      // Process GitHub syncs
      await this.processGitHubSyncs(githubUsers);

      // Process LeetCode syncs
      await this.processLeetCodeSyncs(leetcodeUsers);

      // Log completion
      this.logger.log(
        ` Auto-sync batch completed: ${githubUsers.length} GitHub + ${leetcodeUsers.length} LeetCode jobs queued`,
      );
    } catch (error: any) {
      this.logger.error(" Auto-sync scheduler processing failed:", error);
    }
  }

  private async processGitHubSyncs(githubUsers: any[]): Promise<void> {
    if (githubUsers.length === 0) return;

    this.logger.debug(`Processing ${githubUsers.length} GitHub auto-syncs`);

    for (const user of githubUsers) {
      try {
        const tier = this.mapPriorityToTier(user.priority);

        // Add jitter to prevent thundering herd (±20% random delay)
        const baseDelay = tier * 1000;
        const jitter = Math.random() * 0.4 - 0.2;
        const delay = Math.max(0, baseDelay + baseDelay * jitter);

        await this.githubQueue.add(
          "github-sync-auto",
          {
            userId: user.userId,
            githubUsername: user.username,
            tier,
            forceRefresh: false,
          },
          {
            priority: tier,
            delay: Math.floor(delay),
          },
        );

        this.logger.debug(
          `📤 Queued GitHub auto-sync: ${user.username} (tier ${tier}, priority ${user.priority}, delay ${Math.round(delay / 1000)}s)`,
        );

        // Small delay between queuing to avoid overwhelming Redis
        await this.sleep(100);
      } catch (error: any) {
        this.logger.error(
          `Failed to queue GitHub auto-sync for ${user.username}:`,
          error,
        );
      }
    }
  }

  private async processLeetCodeSyncs(leetcodeUsers: any[]): Promise<void> {
    if (leetcodeUsers.length === 0) return;

    this.logger.debug(`Processing ${leetcodeUsers.length} LeetCode auto-syncs`);

    for (const user of leetcodeUsers) {
      try {
        const tier = this.mapPriorityToTier(user.priority);

        await this.leetcodeQueue.add(
          "leetcode-sync-auto",
          {
            userId: user.userId,
            leetcodeUsername: user.username,
            tier,
            forceRefresh: false,
          },
          {
            priority: tier,
          },
        );

        this.logger.debug(
          `📤 Queued LeetCode auto-sync: ${user.username} (tier ${tier}, priority ${user.priority})`,
        );

        // Small delay between queuing to avoid overwhelming Redis
        await this.sleep(100);
      } catch (error: any) {
        this.logger.error(
          `Failed to queue LeetCode auto-sync for ${user.username}:`,
          error,
        );
      }
    }
  }

  private mapPriorityToTier(priority: number): ProcessingTier {
    switch (priority) {
      case 0:
        return ProcessingTier.INSTANT;
      case 1:
        return ProcessingTier.REAL_TIME;
      case 2:
        return ProcessingTier.HOURLY;
      case 3:
      default:
        return ProcessingTier.DAILY;
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  // Manual trigger for immediate auto-sync processing
  async triggerNow(): Promise<void> {
    this.logger.log("🔄 Manual auto-sync trigger requested");
    await this.processAutoSync();
  }

  // Get current auto-sync statistics
  async getStats(): Promise<{
    staleData: any;
    nextRun: string;
    isRunning: boolean;
  }> {
    const staleData = await this.staleDataDetector.getStaleDataStats();
    const nextRun = "Every 10 minutes (NestJS Cron)";

    return {
      staleData,
      nextRun,
      isRunning: true,
    };
  }
}
