import { Injectable, Inject, Logger } from "@nestjs/common";
import { PrismaService } from "../database/prisma.service";
import { RedisService } from "@repo/redis";
import { SnapshotService } from "@repo/core";
import { LLMAnalysisService } from "./llm-analysis.service";
import { PercentileService } from "./percentile.service";
import { HireabilityAnalysisJob } from "../queues";

@Injectable()
export class HireabilityService {
  private readonly logger = new Logger(HireabilityService.name);

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(RedisService) private readonly redis: RedisService,
    @Inject(SnapshotService) private readonly snapshotService: SnapshotService,
    @Inject(LLMAnalysisService)
    private readonly llmAnalysisService: LLMAnalysisService,
    @Inject(PercentileService)
    private readonly percentileService: PercentileService,
  ) {}

  /**
   * Process hireability analysis job with real-time data and LLM analysis
   */
  async processHireabilityAnalysis(
    jobData: HireabilityAnalysisJob,
  ): Promise<any> {
    const startTime = Date.now();

    this.logger.log(
      ` Starting hireability analysis for user ${jobData.userId}`,
      {
        analysisDepth: jobData.analysisDepth,
        includeMarketData: jobData.includeMarketData,
        hasGithubOAuth: jobData.hasGithubOAuth,
        hasLeetcodeConnected: jobData.hasLeetcodeConnected,
      },
    );

    try {
      // Step 1: Create fresh data snapshot with README content
      this.logger.log(
        ` Step 1/6: Creating data snapshot for user ${jobData.userId}`,
      );
      const userSnapshot = await this.snapshotService.createSnapshot(
        jobData.userId,
      );

      if (!userSnapshot) {
        throw new Error(
          "Failed to create user data snapshot - insufficient data",
        );
      }

      // Step 2: Save snapshot for future reference
      this.logger.log(
        `💾 Step 2/6: Saving snapshot for user ${jobData.userId}`,
      );
      await this.snapshotService.saveSnapshot(userSnapshot);
      this.logger.log(` Snapshot saved`, {
        projectCount: userSnapshot.projects?.length || 0,
        hasGithubData: !!userSnapshot.github?.username,
        hasLeetcodeData: !!userSnapshot.leetcode?.username,
        dataCompleteness: this.calculateDataCompleteness(userSnapshot),
      });

      // Step 3: Perform quantitative scoring analysis
      this.logger.log(
        `🔢 Step 3/6: Calculating quantitative scores for user ${jobData.userId}`,
      );
      const quantitativeScores = this.calculateQuantitativeScores(userSnapshot);
      this.logger.log(` Quantitative scores calculated`, {
        technical: quantitativeScores.technical,
        professional: quantitativeScores.professional,
        growth: quantitativeScores.growth,
      });

      // Step 4: Perform LLM-powered qualitative analysis
      this.logger.log(
        `🧠 Step 4/6: Starting LLM analysis for user ${jobData.userId}`,
      );
      let llmAnalysis;
      let llmAnalysisFailed = false;
      try {
        llmAnalysis = await this.llmAnalysisService.analyzeUserProfile({
          userId: jobData.userId,
          userSnapshot,
          analysisDepth: jobData.analysisDepth,
          includeMarketData: jobData.includeMarketData,
        });
        const isFallback = llmAnalysis.confidence < 70;
        llmAnalysisFailed = isFallback;
        this.logger.log(` LLM analysis completed`, {
          confidence: llmAnalysis.confidence,
          hiringRecommendation:
            llmAnalysis.recruiterInsights?.hiringRecommendation,
          isFallback,
          note: isFallback
            ? "Using quantitative-only analysis due to API rate limits"
            : "Full LLM analysis successful",
        });
      } catch (error: any) {
        this.logger.error(` LLM analysis failed for user ${jobData.userId}:`, {
          error: error?.message || String(error),
          stack: error?.stack,
          note: "This should not happen - LLM service should return fallback instead of throwing",
        });
        throw error;
      }

      // Step 5: Calculate percentiles
      this.logger.log(
        ` Step 5/7: Calculating percentiles for user ${jobData.userId}`,
      );
      const percentiles = await this.percentileService.calculatePercentiles(
        jobData.userId,
      );
      this.logger.log(` Percentiles calculated`, {
        overall: percentiles.overall,
        github: percentiles.github,
        leetcode: percentiles.leetcode,
      });

      // Step 6: Combine quantitative and qualitative insights
      this.logger.log(
        `⚡ Step 6/7: Combining analysis results for user ${jobData.userId}`,
      );
      const finalAnalysis = this.combineAnalysisResults(
        userSnapshot,
        quantitativeScores,
        llmAnalysis,
        jobData,
        percentiles,
      );

      // Add processing time to final analysis
      finalAnalysis.processingTime = Date.now() - startTime;

      // Add note if LLM analysis was unavailable
      if (llmAnalysisFailed || llmAnalysis.confidence < 70) {
        finalAnalysis.llmAnalysisNote =
          "Detailed AI analysis temporarily unavailable due to API rate limits. Showing quantitative analysis based on your GitHub, LeetCode, and project data. Please try again later for comprehensive insights.";
        this.logger.warn(
          `⚠️ Analysis completed with fallback (quantitative-only) for user ${jobData.userId}`,
        );
      }

      // Step 7: Store results in database with caching
      this.logger.log(
        `💾 Step 7/7: Storing results for user ${jobData.userId}`,
      );
      await this.storeAnalysisResults(jobData.userId, finalAnalysis);
      this.logger.log(` Results stored successfully`);

      const processingTime = Date.now() - startTime;

      this.logger.log(
        ` Hireability analysis completed for user ${jobData.userId}`,
        {
          processingTime: `${(processingTime / 1000).toFixed(1)}s`,
          overallScore: finalAnalysis.overallScore,
          experienceLevel: finalAnalysis.experienceLevel,
          primaryRole: finalAnalysis.primaryRole,
          confidence: finalAnalysis.confidence,
          dataCompleteness: finalAnalysis.dataCompleteness,
          llmConfidence: llmAnalysis.confidence,
          hiringRecommendation:
            llmAnalysis.recruiterInsights?.hiringRecommendation,
        },
      );

      return {
        success: true,
        data: finalAnalysis,
        processingTime,
        snapshotUsed: true,
        llmAnalysisUsed: true,
        dataCompleteness: finalAnalysis.dataCompleteness,
        overallScore: finalAnalysis.overallScore,
        analyzedAt: finalAnalysis.analyzedAt,
      };
    } catch (error: any) {
      const processingTime = Date.now() - startTime;
      this.logger.error(
        `Real-time hireability analysis failed for user ${jobData.userId}:`,
        {
          error: error.message,
          processingTime,
          stack: error.stack,
        },
      );

      return {
        success: false,
        error: {
          code: "ANALYSIS_FAILED",
          message: error.message,
          retryable: !error.message.includes("insufficient data"),
        },
        processingTime,
      };
    }
  }

  /**
   * Calculate quantitative scores based on real user data
   */
  private calculateQuantitativeScores(userSnapshot: any) {
    const github = userSnapshot.github || {};
    const leetcode = userSnapshot.leetcode || {};
    const projects = userSnapshot.projects || [];
    const profile = userSnapshot.profile || {};

    // Import scoring functions from helper
    const {
      calculateGitHubScore,
      calculateLeetCodeScore,
      calculateProjectScore,
      calculateExperienceScore,
      calculateCollaborationScore,
      calculateCodeQualityScore,
      calculateTechnicalDiversityScore,
      calculateRecentPerformanceScore,
      calculateLeadershipScore,
      calculateDocumentationScore,
      calculateArchitecturalMaturityScore,
      calculateLearningTrajectoryScore,
    } = require("./hireability-scoring.helper");

    // GitHub-based scoring
    const githubScore = calculateGitHubScore(github);

    // LeetCode-based scoring
    const leetcodeScore = calculateLeetCodeScore(leetcode);

    // Project-based scoring
    const projectScore = calculateProjectScore(projects);

    // Skills and experience scoring
    const experienceScore = calculateExperienceScore(
      profile,
      userSnapshot.computedMetrics,
    );

    // Collaboration and leadership scoring
    const collaborationScore = calculateCollaborationScore(
      github,
      userSnapshot.activitySummary,
    );

    // Technical diversity scoring
    const diversityScore = calculateTechnicalDiversityScore(userSnapshot);

    // Calculate problem-solving score from LeetCode performance
    const problemSolvingScore = Math.round(
      leetcodeScore * 0.7 + // 70% from LeetCode performance
        ((github?.stats?.totalIssues || 0) / 50) * 10 + // 10% from issue resolution
        Math.min(
          20,
          (projects.filter((p: any) => p.complexity === "complex").length / 5) *
            20,
        ), // 20% from complex projects
    );

    const scores = {
      technical: {
        proficiency: Math.round(
          (githubScore + leetcodeScore + projectScore) / 3,
        ),
        codeQuality: Math.round(calculateCodeQualityScore(projects, github)),
        diversity: Math.round(diversityScore),
        recentPerformance: Math.round(
          calculateRecentPerformanceScore(userSnapshot),
        ),
        problemSolving: Math.min(100, problemSolvingScore),
      },
      professional: {
        experience: Math.round(experienceScore),
        collaboration: Math.round(collaborationScore),
        leadership: Math.round(
          calculateLeadershipScore(github, projects, profile),
        ),
        documentationProfessionalism: Math.round(
          calculateDocumentationScore(projects),
        ),
      },
      growth: {
        architecturalMaturity: Math.round(
          calculateArchitecturalMaturityScore(projects),
        ),
        adaptability: Math.round((diversityScore + experienceScore) / 2),
        learningTrajectory: Math.round(
          calculateLearningTrajectoryScore(userSnapshot),
        ),
      },
    };

    this.logger.debug(`Quantitative scores calculated:`, scores);
    return scores;
  }

  /**
   * Combine quantitative scores with LLM qualitative analysis
   */
  private combineAnalysisResults(
    userSnapshot: any,
    quantitativeScores: any,
    llmAnalysis: any,
    jobData: any,
    percentiles: any,
  ) {
    const {
      determineExperienceLevel,
      calculateQuantitativeConfidence,
      calculateDataCompleteness,
    } = require("./hireability-scoring.helper");

    // Calculate overall score (weighted combination)
    const overallScore = Math.round(
      quantitativeScores.technical.proficiency * 0.2 +
        quantitativeScores.technical.codeQuality * 0.15 +
        quantitativeScores.professional.experience * 0.2 +
        quantitativeScores.professional.collaboration * 0.15 +
        quantitativeScores.professional.leadership * 0.1 +
        quantitativeScores.growth.architecturalMaturity * 0.1 +
        quantitativeScores.technical.diversity * 0.1,
    );

    this.logger.log(`Overall score calculated: ${overallScore}/100`);

    // Determine experience level (prefer LLM assessment if confident)
    const experienceLevel =
      llmAnalysis.confidence > 75
        ? llmAnalysis.skillAssessment.technicalMaturity
        : determineExperienceLevel(overallScore, userSnapshot);

    // Generate role scores
    const roleScores = this.generateRoleScores(
      quantitativeScores,
      llmAnalysis,
      userSnapshot,
    );

    // Radar/polygon-ready score vector
    const radarScores = [
      {
        key: "proficiency",
        label: "Proficiency",
        value: Math.round(quantitativeScores.technical?.proficiency || 0),
      },
      {
        key: "codeQuality",
        label: "Code Quality",
        value: Math.round(quantitativeScores.technical?.codeQuality || 0),
      },
      {
        key: "problemSolving",
        label: "Problem Solving",
        value: Math.round(quantitativeScores.technical?.problemSolving || 0),
      },
      {
        key: "collaboration",
        label: "Collaboration",
        value: Math.round(quantitativeScores.professional?.collaboration || 0),
      },
      {
        key: "leadership",
        label: "Leadership",
        value: Math.round(quantitativeScores.professional?.leadership || 0),
      },
      {
        key: "growth",
        label: "Growth",
        value: Math.round(
          quantitativeScores.growth?.architecturalMaturity || 0,
        ),
      },
    ].map((a) => ({
      ...a,
      value: Math.max(0, Math.min(100, a.value)),
    }));

    return {
      userId: userSnapshot.userId,
      analyzedAt: new Date().toISOString(),
      overallScore,
      primaryRole:
        llmAnalysis.recruiterInsights.bestFitRoles[0] || "Software Developer",
      secondaryRoles: llmAnalysis.recruiterInsights.bestFitRoles.slice(1) || [
        "Full-Stack Developer",
      ],
      experienceLevel,

      quantitativeScores: {
        technical: quantitativeScores.technical,
        professional: quantitativeScores.professional,
        growth: quantitativeScores.growth,
      },

      radarScores: {
        max: 100,
        axes: radarScores,
      },

      technicalSummary: llmAnalysis.technicalSummary,
      whyHireInsights: llmAnalysis.whyHireInsights,
      uniqueDifferentiators: llmAnalysis.uniqueDifferentiators,

      strengths: [
        ...llmAnalysis.skillAssessment.strengths,
        ...this.extractQuantitativeStrengths(quantitativeScores),
      ],
      weaknesses: llmAnalysis.skillAssessment.growthAreas,

      roleScores,
      recommendations: this.generateEnhancedRecommendations(
        quantitativeScores,
        llmAnalysis,
      ),
      careerPath: this.generateCareerPath(
        experienceLevel,
        overallScore,
        llmAnalysis,
      ),

      recruiterInsights: llmAnalysis.recruiterInsights,

      percentiles: {
        overall: percentiles.overall,
        github: percentiles.github,
        leetcode: percentiles.leetcode,
        language: percentiles.language,
        technology: percentiles.technology,
        totalDevelopers: percentiles.totalDevelopers,
      },

      confidence: Math.round(
        (llmAnalysis.confidence +
          calculateQuantitativeConfidence(userSnapshot)) /
          2,
      ),
      dataCompleteness: calculateDataCompleteness(userSnapshot),
      processingTime: 0,
      analysisVersion: "3.0.0-realtime-llm",
      cached: false,

      marketInsights: jobData.includeMarketData
        ? this.generateMarketInsights(experienceLevel, llmAnalysis)
        : undefined,
      projectAnalysis: llmAnalysis.projectAnalysis,

      leetcodeTopicAnalysis: llmAnalysis.leetcodeTopicAnalysis,

      llmAnalysisNote: undefined as string | undefined,
    };
  }

  private generateRoleScores(
    quantitativeScores: any,
    llmAnalysis: any,
    userSnapshot: any,
  ) {
    const roles = [];

    llmAnalysis.recruiterInsights.bestFitRoles.forEach(
      (roleName: string, index: number) => {
        const baseScore = Math.max(50, 90 - index * 10);

        roles.push({
          roleId: `role-${index}`,
          roleName,
          overallScore: Math.min(
            100,
            baseScore + quantitativeScores.technical.proficiency / 5,
          ),
          fitLevel:
            baseScore >= 80 ? "excellent" : baseScore >= 65 ? "good" : "fair",
          confidence: llmAnalysis.confidence,
          breakdown: {
            technicalSkills: quantitativeScores.technical.proficiency,
            codeQuality: quantitativeScores.technical.codeQuality,
            experience: quantitativeScores.professional.experience,
            problemSolving: Math.min(
              85,
              quantitativeScores.technical.proficiency + 10,
            ),
            collaboration: quantitativeScores.professional.collaboration,
            innovation: quantitativeScores.growth.architecturalMaturity,
          },
          strengths: llmAnalysis.skillAssessment.strengths.slice(0, 3),
          gaps: llmAnalysis.skillAssessment.growthAreas.slice(0, 3),
        });
      },
    );

    return roles;
  }

  private extractQuantitativeStrengths(scores: any): string[] {
    const strengths = [];

    if (scores.technical.proficiency >= 75) {
      strengths.push(
        "Strong technical proficiency with consistent development activity",
      );
    }

    if (scores.professional.documentationProfessionalism >= 70) {
      strengths.push("Excellent documentation and communication practices");
    }

    if (scores.technical.diversity >= 70) {
      strengths.push("Diverse technical skill set and adaptability");
    }

    return strengths;
  }

  private generateEnhancedRecommendations(
    quantitativeScores: any,
    llmAnalysis: any,
  ) {
    const recommendations = [];

    llmAnalysis.skillAssessment.growthAreas.forEach(
      (area: string, index: number) => {
        recommendations.push({
          id: `recommendation-${index}`,
          type: "skill_gap",
          priority: index === 0 ? "high" : "medium",
          title: area,
          description: `Focus on developing ${area.toLowerCase()} to advance your career`,
          impact: "Important for career progression",
          timeEstimate: "3-6 months",
          resources: ["Online courses", "Practice projects", "Mentorship"],
          successMetrics: [`Demonstrate improvement in ${area.toLowerCase()}`],
        });
      },
    );

    return recommendations;
  }

  private generateCareerPath(
    experienceLevel: string,
    overallScore: number,
    llmAnalysis: any,
  ) {
    const paths = [];

    if (experienceLevel === "junior") {
      paths.push({
        fromRole: "Junior Developer",
        toRole: "Mid-Level Developer",
        timeframe: "12-18 months",
        requiredSkills: llmAnalysis.skillAssessment.growthAreas.slice(0, 3),
        recommendedProjects: [
          "Complex full-stack application",
          "Open source contributions",
        ],
        marketDemand: "high",
        difficulty: "medium",
      });
    } else if (experienceLevel === "mid") {
      paths.push({
        fromRole: "Mid-Level Developer",
        toRole: "Senior Developer",
        timeframe: "18-24 months",
        requiredSkills: [
          "System Architecture",
          "Technical Leadership",
          "Mentoring",
        ],
        recommendedProjects: [
          "Microservices architecture",
          "Team technical leadership",
        ],
        marketDemand: "high",
        difficulty: "medium",
      });
    }

    return paths;
  }

  private generateMarketInsights(experienceLevel: string, llmAnalysis: any) {
    return {
      marketDemand: "high",
      competitiveAdvantages: llmAnalysis.uniqueDifferentiators,
      hiringRecommendation: llmAnalysis.recruiterInsights.hiringRecommendation,
      redFlags: llmAnalysis.recruiterInsights.redFlags,
      greenFlags: llmAnalysis.recruiterInsights.greenFlags,
    };
  }

  private calculateDataCompleteness(userSnapshot: any): number {
    const {
      calculateDataCompleteness,
    } = require("./hireability-scoring.helper");
    return calculateDataCompleteness(userSnapshot);
  }

  /**
   * Store analysis results in database with caching
   */
  private async storeAnalysisResults(userId: string, analysisResult: any) {
    try {
      const analyzedAtDate =
        typeof analysisResult.analyzedAt === "string"
          ? new Date(analysisResult.analyzedAt)
          : analysisResult.analyzedAt || new Date();

      await this.prisma.developerProfile.update({
        where: { userId },
        data: {
          hireabilityScore: analysisResult.overallScore || 0,
          devReport: analysisResult,
          lastAnalyzedAt: analyzedAtDate,
          analysisVersion: 3,
        },
      });

      const cacheKey = `hireability:analysis:${userId}`;
      await this.redis
        .getClient()
        .setex(cacheKey, 24 * 60 * 60, JSON.stringify(analysisResult));

      this.logger.log(`Analysis results stored for user ${userId}`, {
        overallScore: analysisResult.overallScore,
        analyzedAt: analysisResult.analyzedAt,
        cached: true,
      });
    } catch (error) {
      this.logger.error(
        `Failed to store analysis results for user ${userId}:`,
        error,
      );
      throw error;
    }
  }
}
