import { Worker } from "bullmq";
import { prisma } from "@repo/database";
import { redis } from "../config/redis";
import { logger } from "../config/logger";
import { QUEUE_NAMES, ScoreCalculationJob } from "../queues";
import { LeaderboardOptimizationService } from "../services/leaderboard-optimization.service";

export class ScoreWorker {
  private worker: Worker;
  private leaderboardService: LeaderboardOptimizationService;

  constructor() {
    this.leaderboardService = new LeaderboardOptimizationService();
    this.worker = new Worker(
      QUEUE_NAMES.SCORE_CALCULATION,
      async (job) => {
        const jobData = job.data as ScoreCalculationJob;
        const { userId, type } = jobData;

        logger.info(
          `Processing score calculation for user ${userId}, type: ${type}`,
        );

        try {
          if (type === "combined") {
            await this.calculateCombinedScore(userId);
          } else {
            // Individual platform score already calculated in respective workers
            logger.debug(
              `Individual ${type} score already processed for user ${userId}`,
            );
          }

          return {
            success: true,
            userId,
            type,
          };
        } catch (error: any) {
          logger.error(`Score calculation failed for user ${userId}:`, {
            error: error?.message || "Unknown error",
            stack: error?.stack,
            userId,
            type,
            jobData,
          });
          throw error;
        }
      },
      {
        connection: redis,
        concurrency: 5, // Reduced concurrency
      },
    );

    this.worker.on("completed", (job) => {
      logger.debug(`Score job ${job.id} completed for user ${job.data.userId}`);
    });

    this.worker.on("failed", (job, err) => {
      logger.error(
        `Score job ${job?.id} failed for user ${job?.data?.userId}:`,
        {
          error: err?.message || "Unknown error",
          stack: err?.stack,
          jobData: job?.data,
          failedReason: job?.failedReason,
        },
      );
    });

    this.worker.on("error", (err) => {
      logger.error("Score worker error:", {
        error: err?.message || "Unknown error",
        stack: err?.stack,
        name: err?.name,
      });
    });
  }

  private async calculateCombinedScore(userId: string): Promise<void> {
    try {
      // First check if user exists
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true },
      });

      if (!user) {
        logger.warn(
          ` User ${userId} not found in database, skipping score calculation`,
        );
        return;
      }

      // Get current profile with scores
      const profile = await prisma.developerProfile.findUnique({
        where: { userId },
        select: {
          githubScore: true,
          leetcodeScore: true,
        },
      });

      if (!profile) {
        logger.warn(
          `No profile found for user ${userId}, creating new profile`,
        );
        // Create profile if it doesn't exist
        await prisma.developerProfile.create({
          data: {
            userId,
            githubScore: 0,
            leetcodeScore: 0,
            combinedScore: 0,
            lastAnalyzedAt: new Date(),
          },
        });
        return;
      }

      // Calculate combined score (simple addition for now)
      const combinedScore =
        (profile.githubScore || 0) + (profile.leetcodeScore || 0);

      // Update the combined score
      await prisma.developerProfile.update({
        where: { userId },
        data: {
          combinedScore,
          lastAnalyzedAt: new Date(),
        },
      });

      logger.info(
        `Combined score updated for user ${userId}: ${combinedScore} (GitHub: ${profile.githubScore}, LeetCode: ${profile.leetcodeScore})`,
      );

      // Update leaderboard rankings using optimized service
      await this.leaderboardService.updateUserRank(userId);
    } catch (error: any) {
      logger.error(
        `Failed to calculate combined score for user ${userId}:`,
        error.message,
      );
      // Don't throw error to prevent job failure
    }
  }

  private async updateRankings(userId: string): Promise<void> {
    try {
      // Get user's current scores
      const userProfile = await prisma.developerProfile.findUnique({
        where: { userId },
        select: {
          combinedScore: true,
          githubScore: true,
          leetcodeScore: true,
        },
      });

      if (!userProfile) return;

      // Calculate rankings (keeping individual platform ranks for now)
      const [combinedRank, githubRank, leetcodeRank] = await Promise.all([
        this.calculateRank("combinedScore", userProfile.combinedScore),
        this.calculateRank("githubScore", userProfile.githubScore || 0),
        this.calculateRank("leetcodeScore", userProfile.leetcodeScore || 0),
      ]);

      // Update rankings in database
      await prisma.developerProfile.update({
        where: { userId },
        data: {
          leaderboardRank: combinedRank,
          githubRank,
          leetcodeRank,
        },
      });

      logger.debug(
        `Rankings updated for user ${userId}: Combined #${combinedRank}, GitHub #${githubRank}, LeetCode #${leetcodeRank}`,
      );
    } catch (error: any) {
      logger.error(`Failed to update rankings for user ${userId}:`, error);
    }
  }

  private async calculateRank(field: string, score: number): Promise<number> {
    const count = await prisma.developerProfile.count({
      where: {
        [field]: {
          gt: score,
        },
      },
    });

    return count + 1;
  }

  async close(): Promise<void> {
    await this.worker.close();
  }
}
