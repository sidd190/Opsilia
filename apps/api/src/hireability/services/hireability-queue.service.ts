import { Injectable, Logger } from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service";
import { RedisService } from "../../redis/redis.service";
import { HireabilityCacheService } from "./hireability-cache.service";
import { Queue } from "bullmq";

interface HireabilityEligibilityCheck {
  userId: string;
  hasGithubOAuth: boolean;
  hasLeetcodePremium: boolean;
  analysesUsedThisMonth: number;
  analysesRemaining: number;
  monthlyLimit?: number; // Total monthly limit
  isEligible: boolean;
  reason?: string;
  nextResetDate: Date;
}

interface HireabilityAnalysisJob {
  userId: string;
  requestedAt: Date;
  analysisDepth: "detailed" | "basic";
  includeMarketData?: boolean;
  hasGithubOAuth: boolean;
  hasLeetcodePremium: boolean;
}

@Injectable()
export class HireabilityQueueService {
  private readonly logger = new Logger(HireabilityQueueService.name);
  private hireabilityQueue: Queue;

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly cacheService: HireabilityCacheService,
  ) {
    // Initialize the hireability queue
    this.hireabilityQueue = new Queue("hireability-analysis", {
      connection: this.redis.getClient(),
      defaultJobOptions: {
        removeOnComplete: 50,
        removeOnFail: 25,
        attempts: 2,
        backoff: {
          type: "exponential",
          delay: 5000,
        },
      },
    });
  }

  /**
   * Check if user is eligible for hireability analysis with caching
   */
  async checkEligibility(userId: string): Promise<HireabilityEligibilityCheck> {
    try {
      // Check cache first
      const cached = await this.cacheService.getCachedEligibilityCheck(userId);
      if (cached) {
        return cached;
      }

      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          githubToken: true,
          developerProfile: {
            select: {
              isPremium: true,
              premiumUntil: true,
              hireabilityAnalysesThisMonth: true,
              lastAnalysisResetAt: true,
            },
          },
        },
      });

      if (!user) {
        const monthlyLimit = parseInt(
          process.env.HIREABILITY_MONTHLY_LIMIT || "3",
        );
        return {
          userId,
          hasGithubOAuth: false,
          hasLeetcodePremium: false,
          analysesUsedThisMonth: 0,
          analysesRemaining: 0,
          monthlyLimit,
          isEligible: false,
          reason: "User not found",
          nextResetDate: new Date(),
        };
      }

      // Check GitHub OAuth
      const hasGithubOAuth = !!user.githubToken;

      // Check LeetCode Premium
      const hasLeetcodePremium = this.isPremiumActive(user.developerProfile);

      // Check monthly limit (reset if needed)
      const monthlyData = await this.checkAndResetMonthlyLimit(
        userId,
        user.developerProfile,
      );

      // Monthly limit set to 3 for production
      const monthlyLimit = parseInt(
        process.env.HIREABILITY_MONTHLY_LIMIT || "3",
      );
      const analysesRemaining = Math.max(
        0,
        monthlyLimit - monthlyData.analysesUsedThisMonth,
      );
      const hasAnalysesRemaining = analysesRemaining > 0;

      // Determine eligibility
      let isEligible = true;
      let reason: string | undefined;

      if (!hasGithubOAuth) {
        isEligible = false;
        reason = "GitHub OAuth connection required";
      } else if (!hasLeetcodePremium) {
        isEligible = false;
        reason = "LeetCode Premium subscription required";
      } else if (!hasAnalysesRemaining) {
        isEligible = false;
        reason = `Monthly analysis limit reached (${monthlyLimit}/month)`;
      }

      const result: HireabilityEligibilityCheck = {
        userId,
        hasGithubOAuth,
        hasLeetcodePremium,
        analysesUsedThisMonth: monthlyData.analysesUsedThisMonth,
        analysesRemaining,
        monthlyLimit, // Include the limit in the response
        isEligible,
        reason,
        nextResetDate: monthlyData.nextResetDate,
      };

      this.logger.log(`Eligibility check for user ${userId}:`, {
        isEligible,
        hasGithubOAuth,
        hasLeetcodePremium,
        analysesUsedThisMonth: monthlyData.analysesUsedThisMonth,
        analysesRemaining,
        reason,
      });

      // Cache the result
      await this.cacheService.cacheEligibilityCheck(userId, result);

      return result;
    } catch (error) {
      this.logger.error(
        `Failed to check eligibility for user ${userId}:`,
        error,
      );
      throw error;
    }
  }

  /**
   * Queue hireability analysis job
   */
  async queueAnalysis(
    userId: string,
    analysisDepth: "detailed" | "basic" = "detailed",
    includeMarketData: boolean = true,
  ) {
    try {
      // Check eligibility first
      const eligibility = await this.checkEligibility(userId);

      if (!eligibility.isEligible) {
        throw new Error(
          `Hireability analysis not available: ${eligibility.reason}`,
        );
      }

      // Increment analysis count
      await this.incrementAnalysisCount(userId);

      // Clear any cached analysis results to ensure fresh analysis
      const analysisCacheKey = `hireability:analysis:${userId}`;
      await this.redis.getClient().del(analysisCacheKey);
      this.logger.log(
        `Cleared analysis cache for user ${userId} before queuing new analysis`,
      );

      // Queue the analysis job with priority
      const job = await this.hireabilityQueue.add(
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
          attempts: 2,
          backoff: {
            type: "exponential",
            delay: 5000,
          },
          priority: 1, // High priority for user-initiated analyses
        },
      );

      this.logger.log(`Hireability analysis job queued successfully`, {
        jobId: job.id,
        userId,
        queue: "hireability-analysis",
      });

      this.logger.log(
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
      this.logger.error(
        `Failed to queue hireability analysis for user ${userId}:`,
        error,
      );
      throw error;
    }
  }

  /**
   * Increment analysis count for user
   */
  private async incrementAnalysisCount(userId: string): Promise<void> {
    try {
      await this.prisma.developerProfile.update({
        where: { userId },
        data: {
          hireabilityAnalysesThisMonth: {
            increment: 1,
          },
        },
      });

      this.logger.log(`Incremented analysis count for user ${userId}`);
    } catch (error) {
      this.logger.error(
        `Failed to increment analysis count for user ${userId}:`,
        error,
      );
      throw error;
    }
  }

  /**
   * Check if premium is active
   */
  private isPremiumActive(
    profile: { isPremium: boolean; premiumUntil: Date | null } | null,
  ): boolean {
    if (!profile || !profile.isPremium) return false;

    // If no expiration date, premium is active
    if (!profile.premiumUntil) return true;

    // Check if premium hasn't expired
    return profile.premiumUntil > new Date();
  }

  /**
   * Check and reset monthly limit if needed
   */
  private async checkAndResetMonthlyLimit(
    userId: string,
    profile: {
      hireabilityAnalysesThisMonth: number;
      lastAnalysisResetAt: Date;
    } | null,
  ): Promise<{
    analysesUsedThisMonth: number;
    nextResetDate: Date;
  }> {
    if (!profile) {
      // Create profile if it doesn't exist
      await this.prisma.developerProfile.upsert({
        where: { userId },
        create: {
          userId,
          hireabilityAnalysesThisMonth: 0,
          lastAnalysisResetAt: new Date(),
        },
        update: {},
      });

      return {
        analysesUsedThisMonth: 0,
        nextResetDate: this.getNextMonthlyResetDate(new Date()),
      };
    }

    const now = new Date();
    const lastReset = new Date(profile.lastAnalysisResetAt);
    const shouldReset = this.shouldResetMonthlyCount(lastReset, now);

    if (shouldReset) {
      // Reset monthly count
      await this.prisma.developerProfile.update({
        where: { userId },
        data: {
          hireabilityAnalysesThisMonth: 0,
          lastAnalysisResetAt: now,
        },
      });

      this.logger.log(`Reset monthly analysis count for user ${userId}`);

      return {
        analysesUsedThisMonth: 0,
        nextResetDate: this.getNextMonthlyResetDate(now),
      };
    }

    return {
      analysesUsedThisMonth: profile.hireabilityAnalysesThisMonth,
      nextResetDate: this.getNextMonthlyResetDate(lastReset),
    };
  }

  /**
   * Check if monthly count should be reset
   */
  private shouldResetMonthlyCount(lastReset: Date, now: Date): boolean {
    const lastResetMonth = lastReset.getMonth();
    const lastResetYear = lastReset.getFullYear();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    // Reset if we're in a different month or year
    return lastResetMonth !== currentMonth || lastResetYear !== currentYear;
  }

  /**
   * Get next monthly reset date
   */
  private getNextMonthlyResetDate(fromDate: Date): Date {
    const nextReset = new Date(fromDate);
    nextReset.setMonth(nextReset.getMonth() + 1);
    nextReset.setDate(1); // First day of next month
    nextReset.setHours(0, 0, 0, 0); // Start of day
    return nextReset;
  }
}
