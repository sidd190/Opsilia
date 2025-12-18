import { LeaderboardOptimizationService } from "../services/leaderboard-optimization.service";
import { logger } from "../config/logger";

export class LeaderboardPrecomputeJob {
  private intervalId: NodeJS.Timeout | null = null;
  private leaderboardService: LeaderboardOptimizationService;
  private readonly INTERVAL_MS = 10 * 60 * 1000; // 10 minutes

  constructor() {
    this.leaderboardService = new LeaderboardOptimizationService();
  }

  start(): void {
    // Run immediately on start
    this.precomputeLeaderboard();

    // Then run every 10 minutes
    this.intervalId = setInterval(
      this.precomputeLeaderboard.bind(this),
      this.INTERVAL_MS,
    );

    logger.debug("Leaderboard precompute job started (every 10 minutes)");
  }

  stop(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
      logger.info("Leaderboard precompute job stopped");
    }
  }

  private async precomputeLeaderboard(): Promise<void> {
    try {
      logger.debug("Starting scheduled leaderboard precomputation...");
      await this.leaderboardService.preComputeLeaderboard();
      logger.debug("Scheduled leaderboard precomputation completed");
    } catch (error: any) {
      logger.error("Scheduled leaderboard precomputation failed:", error);
    }
  }

  // Manual trigger for immediate precomputation
  async triggerNow(): Promise<void> {
    await this.precomputeLeaderboard();
  }
}
