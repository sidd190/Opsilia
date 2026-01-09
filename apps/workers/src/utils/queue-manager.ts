import {
  githubQueue,
  leetcodeQueue,
  scoreQueue,
  hireabilityQueue,
  ProcessingTier,
  HireabilityAnalysisJob,
} from "../queues";
import { logger } from "../config/logger";
import { QueueBackpressureManager } from "./queue-backpressure";
import { BatchProcessorService } from "../services/batch-processor";
import { HireabilityEligibilityService } from "../services/hireability-eligibility.service";

export class QueueManager {
  private static backpressureManager = QueueBackpressureManager.getInstance();
  private static batchProcessor = BatchProcessorService.getInstance();
  private static eligibilityService = new HireabilityEligibilityService();

  // Add GitHub sync job with backpressure control
  static async syncGitHub(
    userId: string,
    githubUsername: string,
    githubToken?: string,
    tier: ProcessingTier = ProcessingTier.REAL_TIME,
    forceRefresh = false,
  ) {
    try {
      // Check if we can accept this job
      const backpressureCheck = await this.backpressureManager.canAcceptJob(
        "github-sync",
        tier,
      );

      if (!backpressureCheck.canAccept) {
        // Try batch processing for non-urgent jobs
        if (tier >= ProcessingTier.HOURLY) {
          const batchResult = await this.batchProcessor.addToBatch({
            userId,
            username: githubUsername,
            priority: tier,
            requestedAt: new Date(),
          });

          return {
            id: `batch-${userId}`,
            batched: true,
            estimatedTime: batchResult.estimatedTime,
            message: "Added to batch processing queue",
          };
        }

        // Return backpressure response
        throw new Error(
          `Queue overloaded: ${backpressureCheck.reason}. ${backpressureCheck.suggestedAction}`,
        );
      }

      const job = await githubQueue.add(
        "sync-github-user",
        {
          userId,
          githubUsername,
          githubToken,
          tier,
          forceRefresh,
        },
        {
          priority: tier, // Lower number = higher priority
          delay: tier === ProcessingTier.INSTANT ? 0 : tier * 1000, // Instant = no delay
          removeOnComplete: 100,
          removeOnFail: 50,
        },
      );

      // Track job start
      await this.backpressureManager.jobStarted(
        "github-sync",
        job.id!.toString(),
      );

      logger.info(
        `GitHub sync job queued for user ${userId} (${githubUsername}), job ID: ${job.id}`,
      );
      return job;
    } catch (error: any) {
      logger.error(`Failed to queue GitHub sync for user ${userId}:`, error);
      throw error;
    }
  }

  // Add LeetCode sync job
  static async syncLeetCode(
    userId: string,
    leetcodeUsername: string,
    tier: ProcessingTier = ProcessingTier.REAL_TIME,
    forceRefresh = false,
  ) {
    try {
      // Check if we can accept this job
      const backpressureCheck = await this.backpressureManager.canAcceptJob(
        "leetcode-sync",
        tier,
      );

      if (!backpressureCheck.canAccept) {
        // Try batch processing for non-urgent jobs
        if (tier >= ProcessingTier.HOURLY) {
          const batchResult = await this.batchProcessor.addToBatch({
            userId,
            username: leetcodeUsername,
            priority: tier,
            requestedAt: new Date(),
          });

          return {
            id: `batch-${userId}`,
            batched: true,
            estimatedTime: batchResult.estimatedTime,
            message: "Added to batch processing queue",
          };
        }

        // Return backpressure response
        throw new Error(
          `Queue overloaded: ${backpressureCheck.reason}. ${backpressureCheck.suggestedAction}`,
        );
      }

      const job = await leetcodeQueue.add(
        "sync-leetcode-user",
        {
          userId,
          leetcodeUsername,
          tier,
          forceRefresh,
        },
        {
          priority: tier, // Lower number = higher priority
          delay: tier === ProcessingTier.INSTANT ? 0 : tier * 1000, // Instant = no delay
          removeOnComplete: 100,
          removeOnFail: 50,
        },
      );

      // Track job start
      await this.backpressureManager.jobStarted(
        "leetcode-sync",
        job.id!.toString(),
      );

      logger.info(
        `LeetCode sync job queued for user ${userId} (${leetcodeUsername}), job ID: ${job.id}`,
      );
      return job;
    } catch (error: any) {
      logger.error(`Failed to queue LeetCode sync for user ${userId}:`, error);
      throw error;
    }
  }

  // Sync both platforms for a user
  static async syncUser(
    userId: string,
    githubUsername?: string,
    githubToken?: string,
    leetcodeUsername?: string,
    tier: ProcessingTier = ProcessingTier.REAL_TIME,
    forceRefresh = false,
  ) {
    const jobs = [];

    if (githubUsername) {
      jobs.push(
        this.syncGitHub(
          userId,
          githubUsername,
          githubToken,
          tier,
          forceRefresh,
        ),
      );
    }

    if (leetcodeUsername) {
      jobs.push(
        this.syncLeetCode(userId, leetcodeUsername, tier, forceRefresh),
      );
    }

    if (jobs.length === 0) {
      logger.warn(`No platforms to sync for user ${userId}`);
      return [];
    }

    try {
      const results = await Promise.all(jobs);

      // Queue combined score calculation after both platforms are done
      if (jobs.length > 1) {
        await scoreQueue.add(
          "calculate-combined-score",
          {
            userId,
            type: "combined",
          },
          {
            priority: tier,
            delay: 5000, // Wait 5 seconds for individual syncs to complete
          },
        );
      }

      logger.info(
        `Sync jobs queued for user ${userId}: ${jobs.length} platforms`,
      );
      return results;
    } catch (error: any) {
      logger.error(`Failed to queue sync jobs for user ${userId}:`, error);
      throw error;
    }
  }

  // Add Hireability Analysis job with eligibility checks
  static async analyzeHireability(
    userId: string,
    analysisDepth: "detailed" | "basic" = "detailed",
    includeMarketData: boolean = true,
  ) {
    try {
      // Check eligibility first
      const eligibility =
        await this.eligibilityService.checkEligibility(userId);

      if (!eligibility.isEligible) {
        throw new Error(
          `Hireability analysis not available: ${eligibility.reason}`,
        );
      }

      // Increment analysis count
      await this.eligibilityService.incrementAnalysisCount(userId);

      // Queue the analysis job
      const job = await hireabilityQueue.add(
        "analyze-hireability",
        {
          userId,
          requestedAt: new Date(),
          analysisDepth,
          includeMarketData,
          hasGithubOAuth: eligibility.hasGithubOAuth,
          hasLeetcodePremium: eligibility.hasLeetcodePremium,
        } as HireabilityAnalysisJob,
        {
          removeOnComplete: 50,
          removeOnFail: 25,
        },
      );

      logger.info(
        `Hireability analysis job queued for user ${userId}, job ID: ${job.id}`,
        {
          analysisDepth,
          includeMarketData,
          analysesRemaining: eligibility.analysesRemaining - 1,
        },
      );

      return {
        jobId: job.id,
        analysesRemaining: eligibility.analysesRemaining - 1,
        nextResetDate: eligibility.nextResetDate,
      };
    } catch (error: any) {
      logger.error(
        `Failed to queue hireability analysis for user ${userId}:`,
        error,
      );
      throw error;
    }
  }

  // Check hireability analysis eligibility without queuing
  static async checkHireabilityEligibility(userId: string) {
    try {
      return await this.eligibilityService.checkEligibility(userId);
    } catch (error: any) {
      logger.error(
        `Failed to check hireability eligibility for user ${userId}:`,
        error,
      );
      throw error;
    }
  }

  // Get queue statistics
  static async getQueueStats() {
    try {
      const [githubStats, leetcodeStats, scoreStats, hireabilityStats] =
        await Promise.all([
          {
            name: "github-sync",
            waiting: await githubQueue.getWaiting(),
            active: await githubQueue.getActive(),
            completed: await githubQueue.getCompleted(),
            failed: await githubQueue.getFailed(),
          },
          {
            name: "leetcode-sync",
            waiting: await leetcodeQueue.getWaiting(),
            active: await leetcodeQueue.getActive(),
            completed: await leetcodeQueue.getCompleted(),
            failed: await leetcodeQueue.getFailed(),
          },
          {
            name: "score-calculation",
            waiting: await scoreQueue.getWaiting(),
            active: await scoreQueue.getActive(),
            completed: await scoreQueue.getCompleted(),
            failed: await scoreQueue.getFailed(),
          },
          {
            name: "hireability-analysis",
            waiting: await hireabilityQueue.getWaiting(),
            active: await hireabilityQueue.getActive(),
            completed: await hireabilityQueue.getCompleted(),
            failed: await hireabilityQueue.getFailed(),
          },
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
        hireability: {
          ...hireabilityStats,
          waiting: hireabilityStats.waiting.length,
          active: hireabilityStats.active.length,
          completed: hireabilityStats.completed.length,
          failed: hireabilityStats.failed.length,
        },
      };
    } catch (error: any) {
      logger.error("Failed to get queue stats:", error);
      throw error;
    }
  }

  // Clean up completed and failed jobs
  static async cleanupQueues() {
    try {
      await Promise.all([
        githubQueue.clean(24 * 60 * 60 * 1000, 100, "completed"), // Keep completed jobs for 24h
        githubQueue.clean(7 * 24 * 60 * 60 * 1000, 50, "failed"), // Keep failed jobs for 7 days
        leetcodeQueue.clean(24 * 60 * 60 * 1000, 100, "completed"),
        leetcodeQueue.clean(7 * 24 * 60 * 60 * 1000, 50, "failed"),
        scoreQueue.clean(24 * 60 * 60 * 1000, 50, "completed"),
        scoreQueue.clean(7 * 24 * 60 * 60 * 1000, 25, "failed"),
        hireabilityQueue.clean(24 * 60 * 60 * 1000, 50, "completed"),
        hireabilityQueue.clean(7 * 24 * 60 * 60 * 1000, 25, "failed"),
      ]);

      logger.debug("Queue cleanup completed");
    } catch (error: any) {
      logger.error("Failed to cleanup queues:", error);
    }
  }
}
