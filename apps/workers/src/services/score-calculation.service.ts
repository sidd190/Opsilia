import { Injectable, Inject, Logger } from "@nestjs/common";
import { PrismaService } from "../database/prisma.service";

/**
 * NestJS-compatible Score calculation service with dependency injection
 * Handles combined score calculation from GitHub and LeetCode scores
 */
@Injectable()
export class ScoreCalculationService {
  private readonly logger = new Logger(ScoreCalculationService.name);

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async calculateCombinedScore(userId: string): Promise<void> {
    try {
      // Get current profile with scores
      const profile = await this.prisma.developerProfile.findUnique({
        where: { userId },
        select: {
          githubScore: true,
          leetcodeScore: true,
        },
      });

      if (!profile) {
        this.logger.warn(
          `No profile found for user ${userId}, creating new profile`,
        );
        // Create profile if it doesn't exist
        await this.prisma.developerProfile.create({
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

      // Calculate combined score (simple addition)
      const combinedScore =
        (profile.githubScore || 0) + (profile.leetcodeScore || 0);

      // Update the combined score
      await this.prisma.developerProfile.update({
        where: { userId },
        data: {
          combinedScore,
          lastAnalyzedAt: new Date(),
        },
      });

      this.logger.log(
        `Combined score updated for user ${userId}: ${combinedScore} (GitHub: ${profile.githubScore}, LeetCode: ${profile.leetcodeScore})`,
      );
    } catch (error: any) {
      // Foreign key constraint will fail if user doesn't exist
      if (error.code === "P2003") {
        this.logger.warn(
          `User ${userId} not found, skipping score calculation`,
        );
        return;
      }

      this.logger.error(
        `Failed to calculate combined score for user ${userId}:`,
        error.message,
      );
      throw error;
    }
  }
}
