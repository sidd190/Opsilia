// Register tsconfig-paths for runtime path resolution
import "tsconfig-paths/register";
import dotenv from "dotenv";

// Load environment variables FIRST before any imports that might use them
dotenv.config({ path: "../../.env" });

import { GitHubWorker } from "./workers/github-worker";
import { LeetCodeWorker } from "./workers/leetcode-worker";
import { ScoreWorker } from "./workers/score-worker";
import { hireabilityWorker } from "./workers/hireability-worker";
import { QueueManager } from "./utils/queue-manager";
import { EventDrivenWorker } from "./event-driven-worker";
import { LeaderboardPrecomputeJob } from "./jobs/leaderboard-precompute.job";
import { RetrySchedulerJob } from "./jobs/retry-scheduler.job";
import { AutoSyncSchedulerJob } from "./jobs/auto-sync-scheduler.job";
import { logger } from "./config/logger";

class WorkerManager {
  private cleanupInterval: NodeJS.Timeout | null = null;
  private githubWorker: GitHubWorker;
  private leetcodeWorker: LeetCodeWorker;
  private scoreWorker: ScoreWorker;
  private eventDrivenWorker: EventDrivenWorker;
  private leaderboardJob: LeaderboardPrecomputeJob;
  private retryScheduler: RetrySchedulerJob;
  private autoSyncScheduler: AutoSyncSchedulerJob;

  constructor() {
    logger.info("Starting Opsilia Workers");

    this.githubWorker = new GitHubWorker();
    this.leetcodeWorker = new LeetCodeWorker();
    this.scoreWorker = new ScoreWorker();
    // Hireability worker is initialized in its own file
    logger.info("Hireability worker initialized and listening...");
    this.eventDrivenWorker = new EventDrivenWorker();
    this.leaderboardJob = new LeaderboardPrecomputeJob();
    this.retryScheduler = new RetrySchedulerJob();
    this.autoSyncScheduler = new AutoSyncSchedulerJob();

    this.setupGracefulShutdown();
    this.startPeriodicCleanup();
    this.initializeEventDrivenSystem();
    this.startLeaderboardOptimization();
    this.startRetryScheduler();
    this.startAutoSyncScheduler();

    logger.debug("Workers initialized successfully");
  }

  private async initializeEventDrivenSystem() {
    try {
      await this.eventDrivenWorker.start();

      // Set the exported variable for type-safe access
      eventDrivenWorker = this.eventDrivenWorker;

      logger.debug("Event-driven system ready for production scale");
    } catch (error: any) {
      logger.error("Failed to initialize event-driven system:", error);
    }
  }

  private startLeaderboardOptimization() {
    try {
      this.leaderboardJob.start();
      logger.debug("Leaderboard optimization started");
    } catch (error: any) {
      logger.error("Failed to start leaderboard optimization:", error);
    }
  }

  private startRetryScheduler() {
    try {
      this.retryScheduler.start();
      logger.debug("Smart retry scheduler started");
    } catch (error: any) {
      logger.error("Failed to start retry scheduler:", error);
    }
  }

  private startAutoSyncScheduler() {
    try {
      this.autoSyncScheduler.start();
      logger.info("🤖 Auto-sync scheduler started - automatic syncing enabled");
    } catch (error: any) {
      logger.error("Failed to start auto-sync scheduler:", error);
    }
  }

  private setupGracefulShutdown() {
    const shutdown = async (signal: string) => {
      logger.info(`Received ${signal}, shutting down gracefully...`);

      try {
        if (this.cleanupInterval) {
          clearInterval(this.cleanupInterval);
        }
        await Promise.all([
          this.githubWorker.close(),
          this.leetcodeWorker.close(),
          this.scoreWorker.close(),
          hireabilityWorker.close(),
          this.eventDrivenWorker.stop(),
        ]);

        this.leaderboardJob.stop();
        this.retryScheduler.stop();
        this.autoSyncScheduler.stop();

        logger.info("All workers and event systems closed successfully");
        process.exit(0);
      } catch (error) {
        logger.error("Error during shutdown:", error);
        process.exit(1);
      }
    };

    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("SIGINT", () => shutdown("SIGINT"));
  }

  private startPeriodicCleanup() {
    // Clean up old jobs every hour
    this.cleanupInterval = setInterval(
      async () => {
        try {
          await QueueManager.cleanupQueues();
        } catch (error) {
          logger.error("Periodic cleanup failed:", error);
        }
      },
      60 * 60 * 1000,
    ); // 1 hour
  }
}

// Export for external access (replaces global object mutation)
export let eventDrivenWorker: EventDrivenWorker | null = null;

// Start the workers
new WorkerManager();

// Export QueueManager for external use
export { QueueManager };
