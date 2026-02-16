import { Injectable, Inject, Logger } from "@nestjs/common";
import { PrismaService } from "../database/prisma.service";
import { HireabilityEligibilityCheck } from "../queues";

@Injectable()
export class HireabilityEligibilityService {
  private readonly logger = new Logger(HireabilityEligibilityService.name);

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  /**
   * Check if user is eligible for hireability analysis
   */
  async checkEligibility(userId: string): Promise<HireabilityEligibilityCheck> {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          githubToken: true,
          leetcodeUsername: true,
          developerProfile: {
            select: {
              hireabilityAnalysesThisMonth: true,
              lastAnalysisResetAt: true,
            },
          },
        },
      });

      if (!user) {
        return {
          userId,
          hasGithubOAuth: false,
          hasLeetcodeConnected: false,
          analysesUsedThisMonth: 0,
          analysesRemaining: 0,
          isEligible: false,
          reason: "User not found",
          nextResetDate: new Date(),
        };
      }

      // Check GitHub OAuth
      const hasGithubOAuth = !!user.githubToken;

      // Check LeetCode connection (just needs username, not premium)
      const hasLeetcodeConnected = !!user.leetcodeUsername;

      // Check monthly limit (reset if needed)
      const monthlyData = await this.checkAndResetMonthlyLimit(
        userId,
        user.developerProfile,
      );

      const analysesRemaining = Math.max(
        0,
        3 - monthlyData.analysesUsedThisMonth,
      );
      const hasAnalysesRemaining = analysesRemaining > 0;

      // Determine eligibility - only GitHub is required, LeetCode is optional
      let isEligible = true;
      let reason: string | undefined;

      if (!hasGithubOAuth) {
        isEligible = false;
        reason = "GitHub OAuth connection required";
      } else if (!hasAnalysesRemaining) {
        isEligible = false;
        reason = "Monthly analysis limit reached (3/month)";
      }

      const result: HireabilityEligibilityCheck = {
        userId,
        hasGithubOAuth,
        hasLeetcodeConnected,
        analysesUsedThisMonth: monthlyData.analysesUsedThisMonth,
        analysesRemaining,
        isEligible,
        reason,
        nextResetDate: monthlyData.nextResetDate,
      };

      this.logger.log(`Eligibility check for user ${userId}:`, {
        isEligible,
        hasGithubOAuth,
        hasLeetcodeConnected,
        analysesUsedThisMonth: monthlyData.analysesUsedThisMonth,
        analysesRemaining,
        reason,
      });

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
   * Increment analysis count for user (call this when analysis starts)
   */
  async incrementAnalysisCount(userId: string): Promise<void> {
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
