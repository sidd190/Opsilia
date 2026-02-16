import { Injectable, Inject, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { LeaderboardOptimizationService } from "../services/leaderboard-optimization.service";

@Injectable()
export class LeaderboardSchedulerService {
  private readonly logger = new Logger(LeaderboardSchedulerService.name);

  constructor(
    @Inject(LeaderboardOptimizationService)
    private readonly leaderboard: LeaderboardOptimizationService,
  ) {
    this.logger.log("📊 Leaderboard scheduler initialized");
  }

  @Cron(CronExpression.EVERY_10_MINUTES)
  async precomputeLeaderboard(): Promise<void> {
    try {
      this.logger.debug("⏰ Starting scheduled leaderboard precomputation...");
      await this.leaderboard.preComputeLeaderboard();
      this.logger.debug("✅ Scheduled leaderboard precomputation completed");
    } catch (error: any) {
      this.logger.error(
        "❌ Scheduled leaderboard precomputation failed:",
        error,
      );
    }
  }

  // Manual trigger for immediate precomputation
  async triggerNow(): Promise<void> {
    this.logger.log("🔄 Manual leaderboard precomputation trigger requested");
    await this.precomputeLeaderboard();
  }
}
