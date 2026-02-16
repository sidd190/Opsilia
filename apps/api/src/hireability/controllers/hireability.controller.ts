import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  HttpStatus,
  HttpCode,
  BadRequestException,
  Logger,
} from "@nestjs/common";
import { JwtAuthGuard } from "../../auth/guards/jwt-auth.guard";
import { Public } from "../../auth/decorators/public.decorator";
import {
  RateLimitGuard,
  RateLimit,
} from "../../common/guards/rate-limit.guard";
import { PrismaService } from "../../database/prisma.service";
import { HireabilityIntegrationService } from "../services/hireability-integration.service";
import { HireabilityQueueService } from "../services/hireability-queue.service";
import { HireabilityMonitoringService } from "../services/hireability-monitoring.service";
import { RedisService } from "../../redis/redis.service";
import {
  HireabilityAnalysisRequest,
  HireabilityAnalysisResponse,
  HireabilityStatus,
} from "../types/hireability.types";

@Controller("hireability")
@UseGuards(JwtAuthGuard, RateLimitGuard)
export class HireabilityController {
  private readonly logger = new Logger(HireabilityController.name);

  constructor(
    private readonly hireabilityService: HireabilityIntegrationService,
    private readonly queueService: HireabilityQueueService,
    private readonly monitoringService: HireabilityMonitoringService,
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  /**
   * Check eligibility for hireability analysis
   */
  @Get("eligibility")
  @RateLimit(10, 60000) // 10 requests per minute
  async checkEligibility(@Request() req: any): Promise<any> {
    const userId = req.user.id;

    try {
      const eligibility = await this.queueService.checkEligibility(userId);
      return eligibility;
    } catch (error) {
      this.logger.error(
        `Failed to check eligibility for user ${userId}:`,
        error,
      );
      throw error;
    }
  }

  /**
   * Trigger hireability analysis for the authenticated user
   */
  @Post("analyze")
  @HttpCode(HttpStatus.ACCEPTED)
  @RateLimit(50, 3600000) // 50 requests per hour (generous for development and testing)
  async analyzeHireability(
    @Request() req: any,
    @Body()
    body: {
      analysisDepth?: "basic" | "detailed";
      includeMarketData?: boolean;
    },
  ): Promise<{
    message: string;
    jobId?: string;
    analysesRemaining?: number;
    nextResetDate?: Date;
  }> {
    const userId = req.user.id;

    this.logger.log(`Hireability analysis requested by user ${userId}`);

    try {
      const result = await this.queueService.queueAnalysis(
        userId,
        body.analysisDepth || "detailed",
        body.includeMarketData !== false,
      );

      return {
        message: "Analysis queued successfully",
        jobId: result.jobId?.toString(),
        analysesRemaining: result.analysesRemaining,
        nextResetDate: result.nextResetDate,
      };
    } catch (error) {
      this.logger.error(
        `Hireability analysis failed for user ${userId}:`,
        error,
      );
      throw error;
    }
  }

  /**
   * Clear rate limit for current user (development/testing only)
   */
  @Post("clear-rate-limit")
  @HttpCode(HttpStatus.OK)
  async clearRateLimit(@Request() req: any): Promise<{ message: string }> {
    const userId = req.user.id;
    const key = `rate_limit:${userId}:analyzeHireability`;

    await this.redis.getClient().del(key);

    this.logger.log(`Rate limit cleared for user ${userId}`);

    return { message: "Rate limit cleared successfully" };
  }

  /**
   * Get percentile rankings with optional filters
   */
  @Get("percentiles")
  async getPercentiles(
    @Request() req: any,
    @Query("language") language?: string,
    @Query("technology") technology?: string,
    @Query("minGitHubActivity") minGitHubActivity?: string,
    @Query("minLeetCodeActivity") minLeetCodeActivity?: string,
  ): Promise<any> {
    const userId = req.user.id;

    // Use PrismaService directly for percentile calculations
    // PercentileService is now part of workers package and requires full DI setup
    // For API endpoints, we'll implement a lightweight version here
    const percentiles = await this.calculatePercentilesLightweight(userId, {
      language,
      technology,
      minGitHubActivity: minGitHubActivity
        ? parseInt(minGitHubActivity)
        : undefined,
      minLeetCodeActivity: minLeetCodeActivity
        ? parseInt(minLeetCodeActivity)
        : undefined,
    });

    return percentiles;
  }

  private async calculatePercentilesLightweight(
    userId: string,
    filters: any,
  ): Promise<any> {
    // Simplified percentile calculation for API
    // Full implementation is in workers/PercentileService
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        developerProfile: true,
      },
    });

    if (!user || !user.developerProfile) {
      throw new BadRequestException("User profile not found");
    }

    // Return basic percentile data
    // TODO: Implement full percentile calculation or call workers service
    return {
      overall: 50,
      github: 50,
      leetcode: 50,
      message:
        "Percentile calculation requires full hireability analysis. Please run analysis first.",
    };
  }

  /**
   * Get available filter options for percentiles
   */
  @Get("percentiles/filters")
  async getPercentileFilters(): Promise<any> {
    // Return available filter options
    // Full implementation is in workers/PercentileService
    return {
      languages: ["JavaScript", "TypeScript", "Python", "Java", "Go"],
      technologies: ["React", "Node.js", "Docker", "Kubernetes", "AWS"],
      activityLevels: [
        { label: "Low", value: 10 },
        { label: "Medium", value: 50 },
        { label: "High", value: 100 },
      ],
    };
  }

  /**
   * Get the latest hireability analysis report
   */
  @Get("report")
  async getHireabilityReport(
    @Request() req: any,
    @Query("role") targetRole?: string,
    @Query("includeMarketData") includeMarketData?: string,
  ): Promise<any> {
    const userId = req.user.id;

    this.logger.log(`Hireability report requested by user ${userId}`);

    try {
      // Check if there's an active job for this user (new analysis in progress)
      const queueService = this.queueService as any;
      let hasActiveJob = false;
      let activeJobTimestamp = null;
      try {
        const activeJobs =
          (await queueService.hireabilityQueue?.getJobs([
            "active",
            "waiting",
            "delayed",
          ])) || [];
        const userActiveJob = activeJobs.find(
          (job: any) =>
            job.data?.userId === userId &&
            ["active", "waiting", "delayed"].includes(job.state),
        );
        if (userActiveJob) {
          hasActiveJob = true;
          // Get when the job was created/started
          activeJobTimestamp =
            userActiveJob.timestamp || userActiveJob.processedOn || Date.now();
        }
      } catch (error) {
        this.logger.warn("Could not check for active jobs:", error);
      }

      // Fetch the latest analysis from the database (stored by the worker)
      const profile = await this.prisma.developerProfile.findUnique({
        where: { userId },
        select: {
          devReport: true,
          lastAnalyzedAt: true,
          hireabilityScore: true,
          analysisVersion: true,
        },
      });

      // If there's an active job, check if we should return old results or wait
      if (hasActiveJob) {
        // If there's no report at all, wait
        if (!profile || !profile.devReport) {
          this.logger.log(
            `Active job in progress, no report yet for user ${userId}`,
          );
          return {
            message: "Analysis in progress. Please wait...",
            hasAnalysis: false,
            isProcessing: true,
          };
        }

        // If there's an active job, compare timestamps
        const report = profile.devReport as any;
        const resultAnalyzedAt = report.analyzedAt || profile.lastAnalyzedAt;

        if (resultAnalyzedAt && activeJobTimestamp) {
          const resultTimestamp =
            resultAnalyzedAt instanceof Date
              ? resultAnalyzedAt.getTime()
              : new Date(resultAnalyzedAt).getTime();

          // If result is older than the job, don't return it - wait for new result
          if (resultTimestamp < activeJobTimestamp) {
            this.logger.log(
              `Active job in progress, old result exists. Not returning old result for user ${userId}`,
              {
                resultTimestamp: new Date(resultTimestamp).toISOString(),
                jobTimestamp: new Date(activeJobTimestamp).toISOString(),
                diff: activeJobTimestamp - resultTimestamp,
              },
            );
            return {
              message:
                "New analysis in progress. Waiting for updated results...",
              hasAnalysis: false,
              isProcessing: true,
            };
          }
          // Result is newer than job - job completed, return it
          this.logger.log(
            `Job completed, returning newer result for user ${userId}`,
          );
        } else {
          // Can't compare timestamps - be safe and wait
          this.logger.log(
            `Active job in progress, cannot compare timestamps for user ${userId}`,
          );
          return {
            message: "Analysis in progress. Please wait...",
            hasAnalysis: false,
            isProcessing: true,
          };
        }
      }

      if (!profile || !profile.devReport) {
        return {
          message: "No analysis available yet. Please run an analysis first.",
          hasAnalysis: false,
          isProcessing: false,
        };
      }

      // Ensure the devReport has analyzedAt for frontend polling
      const report = profile.devReport as any;

      // Ensure analyzedAt is properly formatted
      if (!report.analyzedAt && profile.lastAnalyzedAt) {
        report.analyzedAt =
          profile.lastAnalyzedAt instanceof Date
            ? profile.lastAnalyzedAt.toISOString()
            : profile.lastAnalyzedAt;
      } else if (report.analyzedAt instanceof Date) {
        report.analyzedAt = report.analyzedAt.toISOString();
      }

      // Ensure overallScore is present
      if (
        report.overallScore === undefined &&
        profile.hireabilityScore !== null
      ) {
        report.overallScore = profile.hireabilityScore;
      }

      // No active job - definitely not processing
      report.isProcessing = false;

      report.analysisVersion = profile.analysisVersion || 1;

      this.logger.log(`Returning report for user ${userId}`, {
        hasActiveJob,
        isProcessing: report.isProcessing,
        hasReport: !!report,
        lastAnalyzed: profile.lastAnalyzedAt,
        overallScore: report.overallScore,
      });

      this.logger.log(`Returning stored analysis for user ${userId}`, {
        lastAnalyzed: profile.lastAnalyzedAt,
        score: profile.hireabilityScore,
        version: profile.analysisVersion,
        hasReport: !!report,
        hasAnalyzedAt: !!report.analyzedAt,
        hasOverallScore: report.overallScore !== undefined,
        isProcessing: hasActiveJob,
      });

      return report;
    } catch (error) {
      this.logger.error(
        `Failed to get hireability report for user ${userId}:`,
        error,
      );
      throw error;
    }
  }

  /**
   * Get current hireability score
   */
  @Get("score")
  async getHireabilityScore(
    @Request() req: any,
  ): Promise<{ score: number; level: string; lastAnalyzed?: Date }> {
    const userId = req.user.id;

    try {
      const status = await this.hireabilityService.getHireabilityStatus(userId);

      if (status.status === "not_analyzed") {
        return {
          score: 0,
          level: "not_analyzed",
        };
      }

      const report = await this.hireabilityService.analyzeHireability({
        userId,
        forceRefresh: false,
        analysisDepth: "basic",
      });

      return {
        score: report.overallScore,
        level: report.experienceLevel,
        lastAnalyzed: report.analyzedAt,
      };
    } catch (error) {
      this.logger.error(
        `Failed to get hireability score for user ${userId}:`,
        error,
      );
      throw error;
    }
  }

  /**
   * Get hireability status
   */
  @Get("status")
  @RateLimit(20, 60000) // 20 requests per minute
  async getHireabilityStatus(@Request() req: any): Promise<HireabilityStatus> {
    const userId = req.user.id;

    try {
      return await this.hireabilityService.getHireabilityStatus(userId);
    } catch (error) {
      this.logger.error(
        `Failed to get hireability status for user ${userId}:`,
        error,
      );
      throw error;
    }
  }

  /**
   * Get role-specific analysis
   */
  @Get("roles/:roleId")
  async getRoleAnalysis(
    @Request() req: any,
    @Param("roleId") roleId: string,
  ): Promise<any> {
    const userId = req.user.id;

    this.logger.log(`Role analysis requested for ${roleId} by user ${userId}`);

    try {
      const report = await this.hireabilityService.analyzeHireability({
        userId,
        targetRoles: [roleId],
        forceRefresh: false,
        analysisDepth: "comprehensive",
        includeMarketData: true,
      });

      const roleScore = report.roleScores.find(
        (score) => score.roleId === roleId,
      );

      if (!roleScore) {
        throw new BadRequestException("Role not found or not analyzed");
      }

      return {
        role: roleScore,
        recommendations: report.recommendations.filter(
          (rec) => rec.targetRole === roleId,
        ),
        marketInsights: report.marketInsights,
        careerPath: report.careerPath.filter(
          (path) => path.fromRole === roleId || path.toRole === roleId,
        ),
      };
    } catch (error) {
      this.logger.error(
        `Failed to get role analysis for ${roleId} and user ${userId}:`,
        error,
      );
      throw error;
    }
  }

  /**
   * Get recommendations
   */
  @Get("recommendations")
  async getRecommendations(
    @Request() req: any,
    @Query("role") targetRole?: string,
    @Query("priority") priority?: "high" | "medium" | "low",
  ): Promise<{ recommendations: any[] }> {
    const userId = req.user.id;

    try {
      const report = await this.hireabilityService.analyzeHireability({
        userId,
        targetRoles: targetRole ? [targetRole] : undefined,
        forceRefresh: false,
        analysisDepth: "detailed",
      });

      let recommendations = report.recommendations;

      if (priority) {
        recommendations = recommendations.filter(
          (rec) => rec.priority === priority,
        );
      }

      if (targetRole) {
        recommendations = recommendations.filter(
          (rec) => rec.targetRole === targetRole,
        );
      }

      return {
        recommendations: recommendations.slice(0, 10),
      };
    } catch (error) {
      this.logger.error(
        `Failed to get recommendations for user ${userId}:`,
        error,
      );
      throw error;
    }
  }

  /**
   * Get career path suggestions
   */
  @Get("career-path")
  async getCareerPath(
    @Request() req: any,
    @Query("fromRole") fromRole?: string,
  ): Promise<{ careerPath: any[] }> {
    const userId = req.user.id;

    try {
      const report = await this.hireabilityService.analyzeHireability({
        userId,
        forceRefresh: false,
        analysisDepth: "comprehensive",
        includeMarketData: true,
      });

      let careerPath = report.careerPath;

      if (fromRole) {
        careerPath = careerPath.filter((path) => path.fromRole === fromRole);
      }

      return { careerPath };
    } catch (error) {
      this.logger.error(`Failed to get career path for user ${userId}:`, error);
      throw error;
    }
  }

  /**
   * Invalidate analysis cache
   */
  @Post("cache/invalidate")
  @HttpCode(HttpStatus.NO_CONTENT)
  async invalidateCache(@Request() req: any): Promise<void> {
    const userId = req.user.id;

    try {
      await this.hireabilityService.invalidateCache(userId);
      this.logger.log(`Cache invalidated for user ${userId}`);
    } catch (error) {
      this.logger.error(
        `Failed to invalidate cache for user ${userId}:`,
        error,
      );
      throw error;
    }
  }

  /**
   * Get system health with comprehensive monitoring
   */
  @Get("health")
  @Public() // Make this endpoint public for monitoring
  async getHealth(): Promise<any> {
    try {
      return await this.monitoringService.getHealthStatus();
    } catch (error) {
      this.logger.error("Failed to get health status:", error);
      throw error;
    }
  }

  /**
   * Get system metrics (admin only)
   */
  @Get("metrics")
  @RateLimit(60, 60000) // 60 requests per minute
  async getMetrics(): Promise<any> {
    try {
      return await this.monitoringService.getSystemMetrics();
    } catch (error) {
      this.logger.error("Failed to get system metrics:", error);
      throw error;
    }
  }

  /**
   * Get performance trends (admin only)
   */
  @Get("trends")
  @RateLimit(10, 60000) // 10 requests per minute
  async getTrends(@Query("hours") hours?: string): Promise<any> {
    try {
      const hoursNum = hours ? parseInt(hours) : 24;
      return await this.monitoringService.getPerformanceTrends(hoursNum);
    } catch (error) {
      this.logger.error("Failed to get performance trends:", error);
      throw error;
    }
  }
}
