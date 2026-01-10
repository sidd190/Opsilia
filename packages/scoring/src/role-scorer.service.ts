import { UserDataSnapshot } from "@repo/core";
import { TechStackAnalysis } from "@repo/analysis";
import { TechnicalAnalysisResponse } from "@repo/llm";
import {
  RoleScoringRequest,
  RoleScoringResponse,
  RoleScore,
  ComponentScore,
  RequirementFulfillment,
  RoleRecommendation,
  ScoringConfig,
} from "./types";
import { getRoleDefinition, getAllRoles } from "./role-definitions";

export class RoleScorerService {
  private readonly defaultConfig: ScoringConfig = {
    globalWeights: {
      technicalSkills: 0.35,
      codeQuality: 0.25,
      experience: 0.15,
      problemSolving: 0.12,
      collaboration: 0.1,
      innovation: 0.03,
    },
    experienceBonus: 1.2,
    modernTechBonus: 1.1,
    rareTechBonus: 1.15,
    minScoreForRecommendation: 40,
    excellentScoreThreshold: 80,
    includeMarketData: true,
    salaryDataSource: "hybrid",
    maxRolesToAnalyze: 15,
    includeEmergingRoles: true,
    includeNicheRoles: false,
  };

  /**
   * Generate comprehensive role-based scoring analysis
   */
  async generateRoleScoring(
    request: RoleScoringRequest,
  ): Promise<RoleScoringResponse> {
    const startTime = Date.now();
    console.log(`Starting role scoring analysis for user ${request.userId}...`);

    try {
      // Determine which roles to analyze
      const rolesToAnalyze = this.determineRolesToAnalyze(request);
      console.log(
        `Analyzing ${rolesToAnalyze.length} roles: ${rolesToAnalyze.map((r) => r.name).join(", ")}`,
      );

      // Score each role
      const roleScores: RoleScore[] = [];
      for (const roleDefinition of rolesToAnalyze) {
        const roleScore = await this.scoreRole(
          roleDefinition,
          request.snapshot,
          request.techAnalysis,
          request.llmAnalysis,
        );
        roleScores.push(roleScore);
      }

      // Sort by overall score
      roleScores.sort((a, b) => b.overallScore - a.overallScore);

      // Generate overall assessment
      const primaryRole = roleScores[0]?.roleId || "generalist";
      const secondaryRoles = roleScores
        .slice(1, 4)
        .filter(
          (score) =>
            score.overallScore >= this.defaultConfig.minScoreForRecommendation,
        )
        .map((score) => score.roleId);

      // Generate career path suggestions
      const careerPath = this.generateCareerPathSuggestions(
        roleScores,
        request.llmAnalysis,
      );

      // Generate market insights
      const marketInsights = this.generateMarketInsights(
        roleScores,
        request.techAnalysis,
      );

      const processingTime = Date.now() - startTime;
      const overallConfidence = this.calculateOverallConfidence(
        roleScores,
        request,
      );

      const response: RoleScoringResponse = {
        userId: request.userId,
        analyzedAt: new Date(),
        roleScores,
        primaryRole,
        secondaryRoles,
        careerPath,
        marketInsights,
        analysisVersion: "1.0.0",
        confidence: overallConfidence,
        processingTime,
      };

      console.log(`Role scoring completed in ${processingTime}ms`);
      console.log(
        `Primary role: ${primaryRole} (${roleScores[0]?.overallScore.toFixed(1)}/100)`,
      );
      console.log(`Secondary roles: ${secondaryRoles.join(", ")}`);

      return response;
    } catch (error) {
      console.error(`Role scoring failed for user ${request.userId}:`, error);
      throw error;
    }
  }

  /**
   * Score a specific role for the user
   */
  private async scoreRole(
    roleDefinition: any,
    snapshot: UserDataSnapshot,
    techAnalysis: TechStackAnalysis,
    llmAnalysis: TechnicalAnalysisResponse,
  ): Promise<RoleScore> {
    // Calculate component scores
    const technicalSkills = this.scoreTechnicalSkills(
      roleDefinition,
      techAnalysis,
    );
    const codeQuality = this.scoreCodeQuality(roleDefinition, llmAnalysis);
    const experience = this.scoreExperience(
      roleDefinition,
      snapshot,
      llmAnalysis,
    );
    const problemSolving = this.scoreProblemSolving(
      roleDefinition,
      snapshot,
      llmAnalysis,
    );
    const collaboration = this.scoreCollaboration(
      roleDefinition,
      snapshot,
      llmAnalysis,
    );
    const innovation = this.scoreInnovation(
      roleDefinition,
      snapshot,
      llmAnalysis,
    );

    // Calculate weighted overall score
    const weights = roleDefinition.scoringWeights;
    const overallScore = Math.round(
      technicalSkills.score * weights.technicalSkills +
        codeQuality.score * weights.codeQuality +
        experience.score * weights.experience +
        problemSolving.score * weights.problemSolving +
        collaboration.score * weights.collaboration +
        innovation.score * weights.innovation,
    );

    // Analyze requirements fulfillment
    const requirementsFulfillment = this.analyzeRequirementsFulfillment(
      roleDefinition,
      techAnalysis,
    );

    // Generate insights
    const { strengths, gaps } = this.generateRoleInsights(
      roleDefinition,
      techAnalysis,
      llmAnalysis,
    );
    const recommendations = this.generateRoleRecommendations(
      roleDefinition,
      gaps,
      llmAnalysis,
    );

    // Calculate market fit
    const marketFit = this.calculateMarketFit(
      roleDefinition,
      techAnalysis,
      overallScore,
    );

    // Determine fit level
    const fitLevel = this.determineFitLevel(overallScore);

    // Calculate confidence
    const confidence = this.calculateRoleConfidence(
      roleDefinition,
      snapshot,
      techAnalysis,
      requirementsFulfillment,
    );

    return {
      roleId: roleDefinition.id,
      roleName: roleDefinition.name,
      overallScore,
      fitLevel,
      breakdown: {
        technicalSkills,
        codeQuality,
        experience,
        problemSolving,
        collaboration,
        innovation,
      },
      requirementsFulfillment,
      strengths,
      gaps,
      recommendations,
      marketFit,
      confidence,
      dataCompleteness: this.calculateDataCompleteness(snapshot, techAnalysis),
    };
  }

  /**
   * Score technical skills alignment with role requirements
   */
  private scoreTechnicalSkills(
    roleDefinition: any,
    techAnalysis: TechStackAnalysis,
  ): ComponentScore {
    const userTechs = [
      ...techAnalysis.languages,
      ...techAnalysis.frameworks,
      ...techAnalysis.libraries,
      ...techAnalysis.tools,
      ...techAnalysis.databases,
    ];

    let totalScore = 0;
    let maxPossibleScore = 0;
    const evidence: string[] = [];
    const strengths: string[] = [];
    const improvements: string[] = [];

    // Evaluate core requirements
    for (const requirement of roleDefinition.requirements.core) {
      const userTech = this.findMatchingTech(requirement, userTechs);
      const requirementScore = this.scoreRequirement(requirement, userTech);

      totalScore += requirementScore * 3; // Core requirements weighted 3x
      maxPossibleScore += 300; // 100 * 3

      if (userTech) {
        evidence.push(
          `${requirement.skill}: ${userTech.proficiencyLevel} level`,
        );
        if (
          userTech.proficiencyLevel === "advanced" ||
          userTech.proficiencyLevel === "expert"
        ) {
          strengths.push(`Strong ${requirement.skill} expertise`);
        }
      } else {
        improvements.push(
          `Learn ${requirement.skill} (${requirement.importance})`,
        );
      }
    }

    // Evaluate advanced requirements
    for (const requirement of roleDefinition.requirements.advanced) {
      const userTech = this.findMatchingTech(requirement, userTechs);
      const requirementScore = this.scoreRequirement(requirement, userTech);

      totalScore += requirementScore * 2; // Advanced requirements weighted 2x
      maxPossibleScore += 200;

      if (userTech) {
        evidence.push(
          `${requirement.skill}: ${userTech.proficiencyLevel} level`,
        );
        if (
          userTech.proficiencyLevel === "advanced" ||
          userTech.proficiencyLevel === "expert"
        ) {
          strengths.push(`Advanced ${requirement.skill} knowledge`);
        }
      }
    }

    // Evaluate bonus requirements
    for (const requirement of roleDefinition.requirements.bonus) {
      const userTech = this.findMatchingTech(requirement, userTechs);
      const requirementScore = this.scoreRequirement(requirement, userTech);

      totalScore += requirementScore; // Bonus requirements weighted 1x
      maxPossibleScore += 100;

      if (userTech) {
        evidence.push(
          `${requirement.skill}: ${userTech.proficiencyLevel} level`,
        );
        strengths.push(`Bonus skill: ${requirement.skill}`);
      }
    }

    const finalScore =
      maxPossibleScore > 0
        ? Math.round((totalScore / maxPossibleScore) * 100)
        : 0;

    return {
      score: Math.min(100, finalScore),
      weight: roleDefinition.scoringWeights.technicalSkills,
      evidence,
      strengths,
      improvements,
    };
  }

  /**
   * Score code quality based on LLM analysis
   */
  private scoreCodeQuality(
    roleDefinition: any,
    llmAnalysis: TechnicalAnalysisResponse,
  ): ComponentScore {
    const codeQuality = llmAnalysis.codeQualityAssessment;
    const evidence: string[] = [];
    const strengths: string[] = [];
    const improvements: string[] = [];

    // Extract evidence from LLM analysis
    if (codeQuality.aspects) {
      Object.entries(codeQuality.aspects).forEach(
        ([aspect, data]: [string, any]) => {
          evidence.push(`${aspect}: ${data.score}/100 (${data.level})`);

          if (data.score >= 80) {
            strengths.push(`Excellent ${aspect}`);
          } else if (data.score < 60) {
            improvements.push(`Improve ${aspect}`);
          }
        },
      );
    }

    // Add modern practices evidence
    if (codeQuality.modernPractices) {
      codeQuality.modernPractices.forEach((practice: string) => {
        evidence.push(`Modern practice: ${practice}`);
        strengths.push(practice);
      });
    }

    return {
      score: codeQuality.overallScore || 70,
      weight: roleDefinition.scoringWeights.codeQuality,
      evidence,
      strengths,
      improvements,
    };
  }

  /**
   * Score experience level alignment
   */
  private scoreExperience(
    roleDefinition: any,
    snapshot: UserDataSnapshot,
    llmAnalysis: TechnicalAnalysisResponse,
  ): ComponentScore {
    const userExperience = llmAnalysis.experienceAssessment;
    const evidence: string[] = [];
    const strengths: string[] = [];
    const improvements: string[] = [];

    // Map experience levels to scores
    const experienceLevelScores = {
      junior: 60,
      mid: 75,
      senior: 85,
      staff: 95,
      principal: 100,
    };

    const baseScore =
      experienceLevelScores[
        userExperience.level as keyof typeof experienceLevelScores
      ] || 60;

    evidence.push(`Experience level: ${userExperience.level}`);
    evidence.push(`Estimated years: ${userExperience.yearsEstimate}`);

    // Analyze experience indicators
    if (userExperience.indicators) {
      Object.entries(userExperience.indicators).forEach(
        ([indicator, score]: [string, any]) => {
          evidence.push(`${indicator}: ${score}/100`);

          if (score >= 80) {
            strengths.push(
              `Strong ${indicator.replace(/([A-Z])/g, " $1").toLowerCase()}`,
            );
          } else if (score < 40) {
            improvements.push(
              `Develop ${indicator.replace(/([A-Z])/g, " $1").toLowerCase()}`,
            );
          }
        },
      );
    }

    // Project complexity alignment
    const complexProjects = snapshot.projects.filter(
      (p) => p.complexity === "complex",
    ).length;
    if (complexProjects > 0) {
      evidence.push(`${complexProjects} complex projects`);
      strengths.push("Complex project experience");
    }

    return {
      score: Math.min(100, baseScore),
      weight: roleDefinition.scoringWeights.experience,
      evidence,
      strengths,
      improvements,
    };
  }

  // Helper methods
  private findMatchingTech(requirement: any, userTechs: any[]): any | null {
    // Direct match
    let match = userTechs.find(
      (tech) => tech.name.toLowerCase() === requirement.skill.toLowerCase(),
    );

    if (match) return match;

    // Alternative match
    if (requirement.alternatives) {
      for (const alternative of requirement.alternatives) {
        match = userTechs.find(
          (tech) => tech.name.toLowerCase() === alternative.toLowerCase(),
        );
        if (match) return match;
      }
    }

    return null;
  }

  private scoreRequirement(requirement: any, userTech: any | null): number {
    if (!userTech) return 0;

    const proficiencyScores = {
      basic: 25,
      intermediate: 50,
      advanced: 75,
      expert: 100,
    };

    const userScore =
      proficiencyScores[
        userTech.proficiencyLevel as keyof typeof proficiencyScores
      ] || 0;
    const requiredScore =
      proficiencyScores[
        requirement.minProficiency as keyof typeof proficiencyScores
      ] || 50;

    // Score based on how well user meets requirement
    if (userScore >= requiredScore) {
      return Math.min(100, userScore);
    } else {
      return Math.round((userScore / requiredScore) * 60); // Partial credit
    }
  }

  private scoreProblemSolving(
    roleDefinition: any,
    snapshot: UserDataSnapshot,
    llmAnalysis: TechnicalAnalysisResponse,
  ): ComponentScore {
    const evidence: string[] = [];
    const strengths: string[] = [];
    const improvements: string[] = [];

    let score = 50; // Base score

    // LeetCode performance
    const leetcodeStats = snapshot.leetcode.stats;
    if (leetcodeStats.totalSolved > 0) {
      const leetcodeScore = Math.min(
        100,
        (leetcodeStats.easySolved * 1 +
          leetcodeStats.mediumSolved * 2 +
          leetcodeStats.hardSolved * 3) /
          5,
      );

      score = Math.max(score, leetcodeScore);
      evidence.push(`LeetCode: ${leetcodeStats.totalSolved} problems solved`);

      if (leetcodeStats.hardSolved > 10) {
        strengths.push("Strong algorithmic problem solving");
      }

      if (leetcodeStats.totalSolved < 50) {
        improvements.push("Practice more algorithmic problems");
      }
    }

    // Project complexity indicates problem-solving ability
    const complexProjects = snapshot.projects.filter(
      (p) => p.complexity === "complex",
    ).length;
    if (complexProjects > 0) {
      score += complexProjects * 10;
      evidence.push(`${complexProjects} complex projects`);
      strengths.push("Complex problem-solving experience");
    }

    return {
      score: Math.min(100, score),
      weight: roleDefinition.scoringWeights.problemSolving,
      evidence,
      strengths,
      improvements,
    };
  }

  private scoreCollaboration(
    roleDefinition: any,
    snapshot: UserDataSnapshot,
    llmAnalysis: TechnicalAnalysisResponse,
  ): ComponentScore {
    const evidence: string[] = [];
    const strengths: string[] = [];
    const improvements: string[] = [];

    let score = 50; // Base score

    // GitHub collaboration indicators
    const githubStats = snapshot.github.stats;

    if (githubStats.totalReviews > 0) {
      score += Math.min(30, githubStats.totalReviews * 2);
      evidence.push(`${githubStats.totalReviews} code reviews`);
      strengths.push("Active code reviewer");
    }

    if (githubStats.totalPRs > 0) {
      score += Math.min(20, githubStats.totalPRs);
      evidence.push(`${githubStats.totalPRs} pull requests`);
      strengths.push("Collaborative development");
    }

    if (githubStats.totalIssues > 0) {
      score += Math.min(15, githubStats.totalIssues);
      evidence.push(`${githubStats.totalIssues} issues created`);
    }

    // Documentation indicates collaboration
    const projectsWithDocs = snapshot.projects.filter(
      (p) => p.hasReadme,
    ).length;
    if (projectsWithDocs > 0) {
      score += projectsWithDocs * 5;
      evidence.push(`${projectsWithDocs} projects with documentation`);
      strengths.push("Good documentation practices");
    }

    if (score < 60) {
      improvements.push(
        "Increase collaboration through code reviews and contributions",
      );
    }

    return {
      score: Math.min(100, score),
      weight: roleDefinition.scoringWeights.collaboration,
      evidence,
      strengths,
      improvements,
    };
  }

  private scoreInnovation(
    roleDefinition: any,
    snapshot: UserDataSnapshot,
    llmAnalysis: TechnicalAnalysisResponse,
  ): ComponentScore {
    const evidence: string[] = [];
    const strengths: string[] = [];
    const improvements: string[] = [];

    let score = 40; // Base score

    // GitHub stars indicate innovation/quality
    const totalStars = snapshot.github.stats.totalStars;
    if (totalStars > 0) {
      score += Math.min(40, totalStars / 5);
      evidence.push(`${totalStars} GitHub stars`);

      if (totalStars > 50) {
        strengths.push("High-quality, innovative projects");
      }
    }

    // Modern practices indicate innovation
    const modernPracticesCount =
      llmAnalysis.codeQualityAssessment.modernPractices?.length || 0;
    if (modernPracticesCount > 0) {
      score += modernPracticesCount * 8;
      evidence.push(`${modernPracticesCount} modern practices`);
      strengths.push("Adopts modern development practices");
    }

    // Project diversity indicates innovation
    const uniqueTechs = new Set([
      ...snapshot.projects.flatMap((p) => p.technologies),
      ...snapshot.projects.flatMap((p) => p.languages),
    ]).size;

    if (uniqueTechs > 10) {
      score += 15;
      evidence.push(`${uniqueTechs} different technologies used`);
      strengths.push("Technology diversity and experimentation");
    }

    if (score < 50) {
      improvements.push(
        "Experiment with new technologies and contribute to open source",
      );
    }

    return {
      score: Math.min(100, score),
      weight: roleDefinition.scoringWeights.innovation,
      evidence,
      strengths,
      improvements,
    };
  }

  // Additional helper methods would continue here...
  // (analyzeRequirementsFulfillment, generateRoleInsights, etc.)

  private determineRolesToAnalyze(request: RoleScoringRequest): any[] {
    if (request.targetRoles && request.targetRoles.length > 0) {
      return request.targetRoles
        .map((roleId) => getRoleDefinition(roleId))
        .filter((role) => role !== undefined);
    }

    // Return all roles, limited by config
    return getAllRoles().slice(0, this.defaultConfig.maxRolesToAnalyze);
  }

  private determineFitLevel(
    score: number,
  ): "poor" | "fair" | "good" | "excellent" | "perfect" {
    if (score >= 95) return "perfect";
    if (score >= 80) return "excellent";
    if (score >= 65) return "good";
    if (score >= 45) return "fair";
    return "poor";
  }

  private calculateOverallConfidence(
    roleScores: RoleScore[],
    request: RoleScoringRequest,
  ): number {
    const avgConfidence =
      roleScores.reduce((sum, score) => sum + score.confidence, 0) /
      roleScores.length;
    return Math.round(avgConfidence);
  }

  private calculateDataCompleteness(
    snapshot: UserDataSnapshot,
    techAnalysis: TechStackAnalysis,
  ): number {
    let completeness = 0;

    if (snapshot.github.stats.totalCommits > 0) completeness += 25;
    if (snapshot.leetcode.stats.totalSolved > 0) completeness += 25;
    if (snapshot.projects.length > 0) completeness += 25;
    if (techAnalysis.languages.length > 0) completeness += 25;

    return completeness;
  }

  private calculateRoleConfidence(
    roleDefinition: any,
    snapshot: UserDataSnapshot,
    techAnalysis: TechStackAnalysis,
    fulfillment: any,
  ): number {
    let confidence = 60; // Base confidence

    // Higher confidence with more data
    const dataCompleteness = this.calculateDataCompleteness(
      snapshot,
      techAnalysis,
    );
    confidence += (dataCompleteness - 50) * 0.4;

    // Higher confidence with better requirement fulfillment
    if (fulfillment.core.fulfillmentRate > 70) confidence += 20;
    if (fulfillment.advanced.fulfillmentRate > 50) confidence += 10;

    return Math.min(100, Math.max(0, Math.round(confidence)));
  }

  // Placeholder methods for remaining functionality
  private analyzeRequirementsFulfillment(
    roleDefinition: any,
    techAnalysis: TechStackAnalysis,
  ): any {
    // Implementation would analyze how well user meets role requirements
    return {
      core: {
        totalRequirements: 4,
        fulfilled: 2,
        partiallyFulfilled: 1,
        missing: 1,
        fulfillmentRate: 62.5,
        details: [],
      },
      advanced: {
        totalRequirements: 4,
        fulfilled: 1,
        partiallyFulfilled: 2,
        missing: 1,
        fulfillmentRate: 50,
        details: [],
      },
      bonus: {
        totalRequirements: 3,
        fulfilled: 1,
        partiallyFulfilled: 0,
        missing: 2,
        fulfillmentRate: 33.3,
        details: [],
      },
    };
  }

  private generateRoleInsights(
    roleDefinition: any,
    techAnalysis: TechStackAnalysis,
    llmAnalysis: TechnicalAnalysisResponse,
  ): { strengths: string[]; gaps: string[] } {
    return {
      strengths: ["Strong technical foundation", "Good problem-solving skills"],
      gaps: [
        "Limited experience with advanced frameworks",
        "Could improve testing practices",
      ],
    };
  }

  private generateRoleRecommendations(
    roleDefinition: any,
    gaps: string[],
    llmAnalysis: TechnicalAnalysisResponse,
  ): RoleRecommendation[] {
    return [
      {
        type: "skill_gap",
        priority: "high",
        title: "Learn Advanced Framework Features",
        description:
          "Deepen knowledge of advanced framework patterns and best practices",
        impact: "Significant improvement in role fit",
        timeEstimate: "2-3 months",
        resources: ["Official documentation", "Advanced courses"],
        successMetrics: ["Build complex project", "Contribute to open source"],
      },
    ];
  }

  private calculateMarketFit(
    roleDefinition: any,
    techAnalysis: TechStackAnalysis,
    overallScore: number,
  ): any {
    return {
      demandAlignment: 85,
      salaryExpectation: roleDefinition.marketData.averageSalary,
      competitiveAdvantage: ["Modern tech stack", "Strong problem-solving"],
      marketRisks: ["High competition in market"],
    };
  }

  private generateCareerPathSuggestions(
    roleScores: RoleScore[],
    llmAnalysis: TechnicalAnalysisResponse,
  ): any[] {
    return [
      {
        fromRole: roleScores[0]?.roleId || "current",
        toRole: "senior_" + roleScores[0]?.roleId,
        timeframe: "2-3 years",
        requiredSkills: ["Advanced architecture", "Team leadership"],
        recommendedProjects: [
          "Lead a team project",
          "Mentor junior developers",
        ],
        salaryIncrease: "20-30%",
        marketDemand: "high",
      },
    ];
  }

  private generateMarketInsights(
    roleScores: RoleScore[],
    techAnalysis: TechStackAnalysis,
  ): any {
    return {
      bestOpportunities: roleScores.slice(0, 3).map((score) => score.roleName),
      emergingRoles: ["AI/ML Engineer", "DevOps Specialist"],
      salaryPotential: {
        min: 80000,
        max: 150000,
        currency: "USD",
        location: "US",
      },
      demandTrends: [
        "High demand for full-stack skills",
        "Growing need for cloud expertise",
      ],
    };
  }
}
