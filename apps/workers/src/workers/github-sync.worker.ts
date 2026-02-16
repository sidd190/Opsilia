import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Logger, Inject } from "@nestjs/common";
import { Job } from "bullmq";
import { PrismaService } from "../database/prisma.service";
import { GitHubSyncService } from "../services/github-sync.service";
import { SmartRetryService } from "../services/smart-retry.service";
import { Queue } from "bullmq";
import { InjectQueue } from "@nestjs/bullmq";

interface GitHubSyncJob {
  userId: string;
  githubUsername: string;
  githubToken?: string;
  tier: number;
  forceRefresh?: boolean;
}

/**
 * NestJS GitHub sync worker with proper dependency injection
 * Migrated from legacy GitHubWorker class
 */
@Processor("github-sync", {
  concurrency: parseInt(process.env.GITHUB_WORKER_CONCURRENCY || "10"),
  limiter: {
    max: parseInt(process.env.GITHUB_WORKER_RATE_LIMIT || "60"),
    duration: 60 * 1000,
  },
})
export class GitHubSyncWorker extends WorkerHost {
  private readonly logger = new Logger(GitHubSyncWorker.name);

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(GitHubSyncService)
    private readonly githubService: GitHubSyncService,
    @Inject(SmartRetryService) private readonly smartRetry: SmartRetryService,
    @InjectQueue("score-calculation") private readonly scoreQueue: Queue,
  ) {
    super();
    this.logger.log("GitHub Sync Worker initialized");
  }

  async process(job: Job<GitHubSyncJob>) {
    const { userId, githubUsername, githubToken, tier, forceRefresh } =
      job.data;

    this.logger.log(
      `Processing GitHub sync for user ${userId} (${githubUsername}), tier: ${tier}`,
    );
    const startTime = Date.now();

    try {
      const userTier = githubToken ? "premium" : "essential";

      this.logger.log(
        `User ${userId} tier: ${userTier} (OAuth: ${!!githubToken})`,
      );

      // Use enhanced GitHub service with tiered approach
      const stats = await this.githubService.fetchUserStatsEfficiently(
        githubUsername,
        !forceRefresh, // Use cache unless force refresh
        userId,
        githubToken, // Pass OAuth token for higher rate limits
        userTier as "essential" | "premium",
      );

      // Save stats to database
      await this.githubService.saveStats(userId, githubUsername, stats);

      // Fetch and save contribution calendar (only for OAuth users)
      if (githubToken) {
        try {
          const contributionData =
            await this.githubService.fetchContributionCalendar(
              githubUsername,
              githubToken,
            );

          if (contributionData) {
            await this.prisma.developerProfile.update({
              where: { userId },
              data: {
                githubContributions: contributionData as any,
                githubContributionsLastSynced: new Date(),
              },
            });

            this.logger.log(
              `Saved contribution calendar for user ${userId}: ${contributionData.totalContributions} contributions`,
            );
          }
        } catch (error: any) {
          // Don't fail the entire job if contribution calendar fetch fails
          this.logger.warn(
            `Failed to fetch contribution calendar for user ${userId}: ${error.message}`,
          );
        }
      }

      // Queue score calculation job
      await this.scoreQueue.add(
        "calculate-combined-score",
        {
          userId,
          type: "github",
          data: {
            score: stats.score,
            stats: stats,
          },
        },
        {
          priority: tier === 0 ? 1 : 10, // Higher priority for instant tier
        },
      );

      const processingTime = Date.now() - startTime;
      this.logger.log(
        `GitHub sync completed for user ${userId}: ${stats.score} points in ${processingTime}ms`,
      );

      // Record success to reset retry attempts
      await this.smartRetry.recordSuccess(userId, "github");

      return {
        success: true,
        userId,
        username: githubUsername,
        score: stats.score,
        processingTime,
        apiCallsUsed: userTier === "premium" ? 8 : 4,
        stats: {
          commits: stats.totalCommits,
          prs: stats.totalPRs,
          issues: stats.totalIssues,
          reviews: stats.totalReviews,
          stars: stats.totalStars,
          activityLevel: stats.activityLevel,
          primaryLanguage: stats.primaryLanguage,
        },
      };
    } catch (error: any) {
      const processingTime = Date.now() - startTime;

      // Determine if this is a rate limit error
      const isRateLimit =
        error.message?.includes("rate limit") ||
        error.message?.includes("API rate limit exceeded") ||
        error.status === 403;

      // Record failure for smart retry
      const retryResult = await this.smartRetry.recordFailure(
        userId,
        "github",
        error.message,
        isRateLimit,
      );

      this.logger.error(
        `GitHub sync failed for user ${userId} (${githubUsername}) in ${processingTime}ms:`,
        {
          message: error.message,
          willRetry: retryResult.willRetry,
          nextRetryAt: retryResult.nextRetryAt?.toISOString(),
          isRateLimit,
          name: error.name,
        },
      );

      throw error;
    }
  }
}
