import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Logger, Inject } from "@nestjs/common";
import { Job } from "bullmq";
import { PrismaService } from "../database/prisma.service";
import { ScoreCalculationService } from "../services/score-calculation.service";
import { LeaderboardOptimizationService } from "../services/leaderboard-optimization.service";

interface ScoreCalculationJob {
  userId: string;
  type: string;
  data?: any;
}

/**
 * NestJS Score calculation worker with proper dependency injection
 * Migrated from legacy ScoreWorker class
 */
@Processor("score-calculation", {
  concurrency: 5,
})
export class ScoreCalculationWorker extends WorkerHost {
  private readonly logger = new Logger(ScoreCalculationWorker.name);

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(ScoreCalculationService)
    private readonly scoreService: ScoreCalculationService,
    @Inject(LeaderboardOptimizationService)
    private readonly leaderboardService: LeaderboardOptimizationService,
  ) {
    super();
    this.logger.log("Score Calculation Worker initialized");
  }

  async process(job: Job<ScoreCalculationJob>) {
    const { userId, type } = job.data;

    this.logger.log(
      `Processing score calculation for user ${userId}, type: ${type}`,
    );

    try {
      if (type === "combined") {
        await this.scoreService.calculateCombinedScore(userId);
        // Update leaderboard rankings
        await this.leaderboardService.updateUserRank(userId);
      } else {
        // Individual platform score already calculated in respective workers
        this.logger.debug(
          `Individual ${type} score already processed for user ${userId}`,
        );
      }

      return {
        success: true,
        userId,
        type,
      };
    } catch (error: any) {
      this.logger.error(`Score calculation failed for user ${userId}:`, {
        error: error?.message || "Unknown error",
        stack: error?.stack,
        userId,
        type,
      });
      throw error;
    }
  }
}
