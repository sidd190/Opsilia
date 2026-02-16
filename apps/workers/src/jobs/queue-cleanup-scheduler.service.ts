import { Injectable, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { InjectQueue } from "@nestjs/bullmq";
import { Queue } from "bullmq";

@Injectable()
export class QueueCleanupSchedulerService {
  private readonly logger = new Logger(QueueCleanupSchedulerService.name);

  constructor(
    @InjectQueue("github-sync") private readonly githubQueue: Queue,
    @InjectQueue("leetcode-sync") private readonly leetcodeQueue: Queue,
    @InjectQueue("score-calculation") private readonly scoreQueue: Queue,
    @InjectQueue("hireability-analysis")
    private readonly hireabilityQueue: Queue,
  ) {
    this.logger.log("🧹 Queue cleanup scheduler initialized");
  }

  @Cron(CronExpression.EVERY_HOUR)
  async cleanupQueues(): Promise<void> {
    try {
      this.logger.debug("⏰ Starting queue cleanup...");

      await Promise.all([
        // Keep completed jobs for 24 hours
        this.githubQueue.clean(24 * 60 * 60 * 1000, 100, "completed"),
        // Keep failed jobs for 7 days
        this.githubQueue.clean(7 * 24 * 60 * 60 * 1000, 50, "failed"),

        this.leetcodeQueue.clean(24 * 60 * 60 * 1000, 100, "completed"),
        this.leetcodeQueue.clean(7 * 24 * 60 * 60 * 1000, 50, "failed"),

        this.scoreQueue.clean(24 * 60 * 60 * 1000, 50, "completed"),
        this.scoreQueue.clean(7 * 24 * 60 * 60 * 1000, 25, "failed"),

        this.hireabilityQueue.clean(24 * 60 * 60 * 1000, 50, "completed"),
        this.hireabilityQueue.clean(7 * 24 * 60 * 60 * 1000, 25, "failed"),
      ]);

      this.logger.debug("✅ Queue cleanup completed");
    } catch (error: any) {
      this.logger.error("❌ Failed to cleanup queues:", error);
    }
  }

  // Manual trigger for immediate cleanup
  async triggerNow(): Promise<void> {
    this.logger.log("🔄 Manual queue cleanup trigger requested");
    await this.cleanupQueues();
  }
}
