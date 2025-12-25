import { QueueManager } from "../utils/queue-manager";
import { StaleDataDetectorService } from "../services/stale-data-detector.service";
import { ProcessingTier } from "../queues";
import { logger } from "../config/logger";

export class AutoSyncSchedulerJob {
  private intervalId: NodeJS.Timeout | null = null;
  private staleDataDetector: StaleDataDetectorService;
  private readonly INTERVAL_MS = 15 * 60 * 1000; // Check every 15 minutes
  private readonly MAX_USERS_PER_BATCH = 50; // Limit concurrent syncs

  constructor() {
    this.staleDataDetector = StaleDataDetectorService.getInstance();
  }

  start(): void {
    // Run immediately on start
    this.processAutoSync();

    // Then run every 15 minutes
    this.intervalId = setInterval(
      this.processAutoSync.bind(this),
      this.INTERVAL_MS,
    );

    logger.info("🤖 Auto-sync scheduler started (every 15 minutes)");
  }

  stop(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
      logger.info("Auto-sync scheduler stopped");
    }
  }

  private async processAutoSync(): Promise<void> {
    try {
      logger.debug("🔍 Processing automatic sync jobs...");

      // Get stale data statistics for monitoring
      const stats = await this.staleDataDetector.getStaleDataStats();

      if (stats.github.total > 0 || stats.leetcode.total > 0) {
        logger.info(
          `📊 Stale data found - GitHub: ${stats.github.total} users (${stats.github.oauth} OAuth, ${stats.github.essential} Essential) | LeetCode: ${stats.leetcode.total} users (${stats.leetcode.premium} Premium, ${stats.leetcode.essential} Essential)`,
        );
      }

      // Find users with stale data
      const staleUsers = await this.staleDataDetector.findStaleUsers(
        this.MAX_USERS_PER_BATCH,
        ["github", "leetcode"],
      );

      if (staleUsers.length === 0) {
        logger.debug("✅ No stale data found, all users are up to date");
        return;
      }

      logger.info(`🚀 Queuing ${staleUsers.length} auto-sync jobs`);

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
      logger.info(
        `✅ Auto-sync batch completed: ${githubUsers.length} GitHub + ${leetcodeUsers.length} LeetCode jobs queued`,
      );
    } catch (error: any) {
      logger.error("❌ Auto-sync scheduler processing failed:", error);
    }
  }

  private async processGitHubSyncs(githubUsers: any[]): Promise<void> {
    if (githubUsers.length === 0) return;

    logger.debug(`Processing ${githubUsers.length} GitHub auto-syncs`);

    for (const user of githubUsers) {
      try {
        // Convert priority to ProcessingTier
        const tier = this.mapPriorityToTier(user.priority);

        // Add jitter to prevent thundering herd (±20% random delay)
        const baseDelay = tier * 1000;
        const jitter = Math.random() * 0.4 - 0.2; // -20% to +20%
        const delay = Math.max(0, baseDelay + baseDelay * jitter);

        await QueueManager.syncGitHub(
          user.userId,
          user.username,
          undefined, // No token needed, will be fetched by worker
          tier,
          false, // Don't force refresh for auto-sync
        );

        logger.debug(
          `📤 Queued GitHub auto-sync: ${user.username} (${user.tier}, priority ${user.priority}, delay ${Math.round(delay / 1000)}s)`,
        );

        // Small delay between queuing to avoid overwhelming Redis
        await this.sleep(100);
      } catch (error: any) {
        logger.error(
          `Failed to queue GitHub auto-sync for ${user.username}:`,
          error,
        );
      }
    }
  }

  private async processLeetCodeSyncs(leetcodeUsers: any[]): Promise<void> {
    if (leetcodeUsers.length === 0) return;

    logger.debug(`Processing ${leetcodeUsers.length} LeetCode auto-syncs`);

    for (const user of leetcodeUsers) {
      try {
        // Convert priority to ProcessingTier
        const tier = this.mapPriorityToTier(user.priority);

        await QueueManager.syncLeetCode(
          user.userId,
          user.username,
          tier,
          false, // Don't force refresh for auto-sync
        );

        logger.debug(
          `📤 Queued LeetCode auto-sync: ${user.username} (${user.tier}, priority ${user.priority})`,
        );

        // Small delay between queuing to avoid overwhelming Redis
        await this.sleep(100);
      } catch (error: any) {
        logger.error(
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
    logger.info("🔄 Manual auto-sync trigger requested");
    await this.processAutoSync();
  }

  // Get current auto-sync statistics
  async getStats(): Promise<{
    staleData: any;
    nextRun: Date;
    isRunning: boolean;
  }> {
    const staleData = await this.staleDataDetector.getStaleDataStats();
    const nextRun = new Date(Date.now() + this.INTERVAL_MS);

    return {
      staleData,
      nextRun,
      isRunning: this.intervalId !== null,
    };
  }

  // Emergency methods for admin control
  async pauseAutoSync(): Promise<void> {
    this.stop();
    logger.warn("⏸️ Auto-sync scheduler PAUSED by admin");
  }

  async resumeAutoSync(): Promise<void> {
    if (!this.intervalId) {
      this.start();
      logger.info("▶️ Auto-sync scheduler RESUMED by admin");
    }
  }

  // Adjust sync frequency (for dynamic scaling)
  setInterval(minutes: number): void {
    const newInterval = minutes * 60 * 1000;

    if (this.intervalId) {
      this.stop();
      (this as any).INTERVAL_MS = newInterval;
      this.start();
      logger.info(`🔧 Auto-sync interval changed to ${minutes} minutes`);
    } else {
      (this as any).INTERVAL_MS = newInterval;
      logger.info(
        `🔧 Auto-sync interval set to ${minutes} minutes (will apply on next start)`,
      );
    }
  }
}
