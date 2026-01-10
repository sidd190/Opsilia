import { Worker } from "bullmq";
import { redis } from "../config/redis";
import { logger } from "../config/logger";
import { QUEUE_NAMES, HireabilityAnalysisJob } from "../queues";
import { PrismaClient } from "@prisma/client";
import { SnapshotService } from "@repo/core";
import { LLMAnalysisService } from "../services/llm-analysis.service";
import { PercentileService } from "../services/percentile.service";
import dotenv from "dotenv";

// Load environment variables before initializing services
dotenv.config({ path: "../../.env" });

// Initialize services
const prisma = new PrismaClient();
const snapshotService = new SnapshotService();
const llmAnalysisService = new LLMAnalysisService();
const percentileService = new PercentileService();

/**
 * Process hireability analysis job with real-time data and LLM analysis
 */
async function processHireabilityAnalysis(job: any): Promise<any> {
  const startTime = Date.now();
  const jobData: HireabilityAnalysisJob = job.data;

  logger.info(` Starting hireability analysis for user ${jobData.userId}`, {
    jobId: job.id,
    analysisDepth: jobData.analysisDepth,
    includeMarketData: jobData.includeMarketData,
    hasGithubOAuth: jobData.hasGithubOAuth,
    hasLeetcodePremium: jobData.hasLeetcodePremium,
  });

  try {
    // Step 1: Create fresh data snapshot with README content
    logger.info(` Step 1/6: Creating data snapshot for user ${jobData.userId}`);
    const userSnapshot = await snapshotService.createSnapshot(jobData.userId);

    if (!userSnapshot) {
      throw new Error(
        "Failed to create user data snapshot - insufficient data",
      );
    }

    // Step 2: Save snapshot for future reference
    logger.info(`💾 Step 2/6: Saving snapshot for user ${jobData.userId}`);
    await snapshotService.saveSnapshot(userSnapshot);
    logger.info(` Snapshot saved`, {
      projectCount: userSnapshot.projects?.length || 0,
      hasGithubData: !!userSnapshot.github?.username,
      hasLeetcodeData: !!userSnapshot.leetcode?.username,
      dataCompleteness: calculateDataCompleteness(userSnapshot),
    });

    // Step 3: Perform quantitative scoring analysis
    logger.info(
      `🔢 Step 3/6: Calculating quantitative scores for user ${jobData.userId}`,
    );
    const quantitativeScores = calculateQuantitativeScores(userSnapshot);
    logger.info(` Quantitative scores calculated`, {
      technical: quantitativeScores.technical,
      professional: quantitativeScores.professional,
      growth: quantitativeScores.growth,
    });

    // Step 4: Perform LLM-powered qualitative analysis
    logger.info(
      `🧠 Step 4/6: Starting LLM analysis for user ${jobData.userId}`,
    );
    let llmAnalysis;
    let llmAnalysisFailed = false;
    try {
      llmAnalysis = await llmAnalysisService.analyzeUserProfile({
        userId: jobData.userId,
        userSnapshot,
        analysisDepth: jobData.analysisDepth,
        includeMarketData: jobData.includeMarketData,
      });
      const isFallback = llmAnalysis.confidence < 70; // Fallback has lower confidence
      llmAnalysisFailed = isFallback;
      logger.info(` LLM analysis completed`, {
        confidence: llmAnalysis.confidence,
        hiringRecommendation:
          llmAnalysis.recruiterInsights?.hiringRecommendation,
        isFallback,
        note: isFallback
          ? "Using quantitative-only analysis due to API rate limits"
          : "Full LLM analysis successful",
      });
    } catch (error: any) {
      logger.error(` LLM analysis failed for user ${jobData.userId}:`, {
        error: error?.message || String(error),
        stack: error?.stack,
        note: "This should not happen - LLM service should return fallback instead of throwing",
      });
      // This shouldn't happen since LLM service catches errors and returns fallback
      // But if it does, we need to handle it gracefully
      throw error;
    }

    // Step 5: Calculate percentiles
    logger.info(
      ` Step 5/7: Calculating percentiles for user ${jobData.userId}`,
    );
    const percentiles = await percentileService.calculatePercentiles(
      jobData.userId,
    );
    logger.info(` Percentiles calculated`, {
      overall: percentiles.overall,
      github: percentiles.github,
      leetcode: percentiles.leetcode,
    });

    // Step 6: Combine quantitative and qualitative insights
    logger.info(
      `⚡ Step 6/7: Combining analysis results for user ${jobData.userId}`,
    );
    const finalAnalysis = combineAnalysisResults(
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
      logger.warn(
        `⚠️ Analysis completed with fallback (quantitative-only) for user ${jobData.userId}`,
      );
    }

    // Step 7: Store results in database with caching
    logger.info(`💾 Step 7/7: Storing results for user ${jobData.userId}`);
    await storeAnalysisResults(jobData.userId, finalAnalysis);
    logger.info(` Results stored successfully`);

    const processingTime = Date.now() - startTime;

    logger.info(` Hireability analysis completed for user ${jobData.userId}`, {
      processingTime: `${(processingTime / 1000).toFixed(1)}s`,
      overallScore: finalAnalysis.overallScore,
      experienceLevel: finalAnalysis.experienceLevel,
      primaryRole: finalAnalysis.primaryRole,
      confidence: finalAnalysis.confidence,
      dataCompleteness: finalAnalysis.dataCompleteness,
      llmConfidence: llmAnalysis.confidence,
      hiringRecommendation: llmAnalysis.recruiterInsights?.hiringRecommendation,
    });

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
    logger.error(
      `Real-time hireability analysis failed for user ${jobData.userId}:`,
      {
        error: error.message,
        processingTime,
        jobId: job.id,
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
function calculateQuantitativeScores(userSnapshot: any) {
  const github = userSnapshot.github || {};
  const leetcode = userSnapshot.leetcode || {};
  const projects = userSnapshot.projects || [];
  const profile = userSnapshot.profile || {};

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
      proficiency: Math.round((githubScore + leetcodeScore + projectScore) / 3),
      codeQuality: Math.round(calculateCodeQualityScore(projects, github)),
      diversity: Math.round(diversityScore),
      recentPerformance: Math.round(
        calculateRecentPerformanceScore(userSnapshot),
      ),
      problemSolving: Math.min(100, problemSolvingScore), // Add problem-solving score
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

  logger.debug(`Quantitative scores calculated:`, scores);
  return scores;
}

function calculateGitHubScore(github: any): number {
  if (!github.stats) return 0;

  const stats = github.stats;
  let score = 0;

  // Commit activity (0-30 points)
  score += Math.min(30, (stats.totalCommits || 0) / 100);

  // Repository quality (0-20 points)
  score += Math.min(20, (stats.publicRepos || 0) * 2);

  // Community engagement (0-25 points)
  score += Math.min(15, (stats.totalPRs || 0) / 5);
  score += Math.min(10, (stats.totalReviews || 0) / 10);

  // Recognition (0-25 points)
  score += Math.min(15, (stats.totalStars || 0) / 10);
  score += Math.min(10, (stats.followers || 0) / 5);

  return Math.min(100, score);
}

function calculateLeetCodeScore(leetcode: any): number {
  if (!leetcode.stats) return 0;

  const stats = leetcode.stats;
  let score = 0;

  // Problem solving volume (0-40 points)
  score += Math.min(25, (stats.totalSolved || 0) / 10);
  score += Math.min(15, (stats.hardSolved || 0) * 2);

  // Problem solving quality (0-30 points)
  score += Math.min(30, (stats.acceptanceRate || 0) * 0.3);

  // Competitive performance (0-30 points)
  if (stats.ranking && stats.ranking < 100000) {
    score += Math.min(30, 30 - stats.ranking / 3333);
  }

  return Math.min(100, score);
}

function calculateProjectScore(projects: any[]): number {
  if (!projects.length) return 0;

  let score = 0;

  projects.forEach((project) => {
    let projectScore = 0;

    // Base score for having a project
    projectScore += 10;

    // Complexity bonus
    if (project.complexity === "complex") projectScore += 15;
    else if (project.complexity === "medium") projectScore += 8;
    else projectScore += 3;

    // Documentation quality (README analysis)
    if (project.readmeAnalysis) {
      projectScore += Math.min(
        10,
        project.readmeAnalysis.documentationQuality / 10,
      );
      projectScore += Math.min(5, project.readmeAnalysis.technicalDepth);
      projectScore += Math.min(5, project.readmeAnalysis.codeExamples);
    }

    // Technology diversity
    const techCount =
      (project.technologies?.length || 0) + (project.languages?.length || 0);
    projectScore += Math.min(8, techCount);

    // External validation
    if (project.stars > 0) projectScore += Math.min(5, project.stars / 2);
    if (project.hasDemo) projectScore += 5;
    if (project.githubUrl) projectScore += 3;

    score += Math.min(50, projectScore); // Cap individual project score
  });

  return Math.min(100, (score / Math.max(1, projects.length)) * 2); // Normalize and scale
}

function calculateExperienceScore(profile: any, computedMetrics: any): number {
  let score = 0;

  // Years of experience
  if (profile.experience) {
    score += Math.min(40, profile.experience * 8);
  }

  // Skill breadth
  if (profile.skills) {
    score += Math.min(25, profile.skills.length * 2);
  }

  // Experience level assessment
  const experienceLevel = computedMetrics?.experienceLevel;
  if (experienceLevel === "senior") score += 25;
  else if (experienceLevel === "mid") score += 15;
  else if (experienceLevel === "junior") score += 5;

  // Target roles clarity
  if (profile.targetRoles?.length > 0) {
    score += 10;
  }

  return Math.min(100, score);
}

function calculateCollaborationScore(
  github: any,
  activitySummary: any,
): number {
  let score = 0;

  if (github.stats) {
    // Code reviews indicate collaboration
    score += Math.min(40, (github.stats.totalReviews || 0) / 5);

    // Pull requests show contribution to others' work
    score += Math.min(30, (github.stats.totalPRs || 0) / 3);

    // Issues show community engagement
    score += Math.min(20, (github.stats.totalIssues || 0) / 2);
  }

  // Activity consistency
  if (activitySummary) {
    score += Math.min(10, activitySummary.averageActivityPerWeek || 0);
  }

  return Math.min(100, score);
}

function calculateCodeQualityScore(projects: any[], github: any): number {
  let score = 0;

  // README quality indicates attention to detail
  const readmeScores = projects
    .filter((p) => p.readmeAnalysis)
    .map((p) => p.readmeAnalysis.documentationQuality);

  if (readmeScores.length > 0) {
    const avgReadmeQuality =
      readmeScores.reduce((sum, score) => sum + score, 0) / readmeScores.length;
    score += Math.min(40, avgReadmeQuality * 0.4);
  }

  // Code review participation
  if (github.stats?.totalReviews) {
    score += Math.min(30, github.stats.totalReviews / 5);
  }

  // Testing evidence
  const hasTestingEvidence = projects.some(
    (p) =>
      p.readmeAnalysis?.hasTestingInstructions ||
      p.technologies?.some((tech: string) =>
        tech.toLowerCase().includes("test"),
      ),
  );
  if (hasTestingEvidence) score += 15;

  // Documentation evidence
  const hasGoodDocs = projects.some(
    (p) =>
      p.readmeAnalysis?.hasApiDocumentation ||
      p.readmeAnalysis?.documentationQuality > 70,
  );
  if (hasGoodDocs) score += 15;

  return Math.min(100, score);
}

function calculateTechnicalDiversityScore(userSnapshot: any): number {
  const allTechnologies = new Set<string>();

  // From GitHub languages
  userSnapshot.github?.languages?.forEach((lang: any) => {
    allTechnologies.add(lang.name);
  });

  // From projects
  userSnapshot.projects?.forEach((project: any) => {
    project.technologies?.forEach((tech: string) => allTechnologies.add(tech));
    project.languages?.forEach((lang: string) => allTechnologies.add(lang));
    project.readmeAnalysis?.uniqueTechnologies?.forEach((tech: string) =>
      allTechnologies.add(tech),
    );
  });

  // From profile skills
  userSnapshot.profile?.skills?.forEach((skill: string) =>
    allTechnologies.add(skill),
  );

  const uniqueCount = allTechnologies.size;

  // Score based on technology diversity
  let score = Math.min(60, uniqueCount * 3);

  // Bonus for modern/in-demand technologies
  const modernTech = [
    "TypeScript",
    "React",
    "Node.js",
    "Python",
    "Go",
    "Rust",
    "Kubernetes",
    "Docker",
    "AWS",
  ];
  const modernCount = modernTech.filter((tech) =>
    Array.from(allTechnologies).some((userTech) =>
      userTech.toLowerCase().includes(tech.toLowerCase()),
    ),
  ).length;

  score += Math.min(40, modernCount * 5);

  return Math.min(100, score);
}

// Additional scoring functions
function calculateRecentPerformanceScore(userSnapshot: any): number {
  let score = 50; // Base score

  const activityLevel = userSnapshot.computedMetrics?.activityLevel;
  if (activityLevel === "very-high") score += 30;
  else if (activityLevel === "high") score += 20;
  else if (activityLevel === "medium") score += 10;

  const recentSubmissions = userSnapshot.leetcode?.recentSubmissions || [];
  if (recentSubmissions.length > 0) {
    score += Math.min(20, recentSubmissions.length * 2);
  }

  return Math.min(100, score);
}

function calculateLeadershipScore(
  github: any,
  projects: any[],
  profile: any,
): number {
  let score = 0;

  if (github.stats?.totalReviews > 50) {
    score += Math.min(30, github.stats.totalReviews / 10);
  }

  const complexProjects = projects.filter(
    (p) => p.complexity === "complex",
  ).length;
  score += Math.min(25, complexProjects * 8);

  const wellDocumentedProjects = projects.filter(
    (p) => p.readmeAnalysis?.documentationQuality > 80,
  ).length;
  score += Math.min(20, wellDocumentedProjects * 10);

  if (profile.experience >= 5) score += 15;
  else if (profile.experience >= 3) score += 10;

  if (github.stats?.followers > 10) {
    score += Math.min(10, github.stats.followers / 2);
  }

  return Math.min(100, score);
}

function calculateDocumentationScore(projects: any[]): number {
  if (!projects.length) return 0;

  const documentedProjects = projects.filter((p) => p.readmeAnalysis);
  if (!documentedProjects.length) return 0;

  const avgQuality =
    documentedProjects.reduce(
      (sum, p) => sum + p.readmeAnalysis.documentationQuality,
      0,
    ) / documentedProjects.length;

  const hasComprehensiveDocs = documentedProjects.some(
    (p) =>
      p.readmeAnalysis.hasInstallationInstructions &&
      p.readmeAnalysis.hasApiDocumentation &&
      p.readmeAnalysis.codeExamples > 2,
  );

  let score = avgQuality;
  if (hasComprehensiveDocs) score += 10;

  return Math.min(100, score);
}

function calculateArchitecturalMaturityScore(projects: any[]): number {
  if (!projects.length) return 0;

  let score = 0;

  projects.forEach((project) => {
    if (project.readmeAnalysis) {
      score += Math.min(15, project.readmeAnalysis.architecturalMaturity || 0);
      score += Math.min(10, project.readmeAnalysis.technicalDepth || 0);

      if (project.readmeAnalysis.setupComplexity === "complex") {
        score += 10;
      } else if (project.readmeAnalysis.setupComplexity === "medium") {
        score += 5;
      }
    }

    const advancedTech = [
      "microservices",
      "kubernetes",
      "docker",
      "graphql",
      "grpc",
    ];
    const hasAdvancedTech = project.technologies?.some((tech: string) =>
      advancedTech.some((advanced) => tech.toLowerCase().includes(advanced)),
    );
    if (hasAdvancedTech) score += 8;
  });

  return Math.min(100, (score / Math.max(1, projects.length)) * 2);
}

function calculateLearningTrajectoryScore(userSnapshot: any): number {
  let score = 50; // Base score

  const techCount = calculateTechnicalDiversityScore(userSnapshot);
  score += Math.min(25, techCount / 4);

  const activityLevel = userSnapshot.computedMetrics?.activityLevel;
  if (activityLevel === "very-high") score += 15;
  else if (activityLevel === "high") score += 10;
  else if (activityLevel === "medium") score += 5;

  const modernTechCount =
    userSnapshot.computedMetrics?.primaryTechStack?.filter((tech: string) =>
      [
        "TypeScript",
        "React",
        "Next.js",
        "Node.js",
        "Python",
        "Go",
        "Rust",
      ].includes(tech),
    ).length || 0;
  score += Math.min(10, modernTechCount * 2);

  return Math.min(100, score);
}

/**
 * Combine quantitative scores with LLM qualitative analysis
 */
function combineAnalysisResults(
  userSnapshot: any,
  quantitativeScores: any,
  llmAnalysis: any,
  jobData: any,
  percentiles: any,
) {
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

  logger.info(`Overall score calculated: ${overallScore}/100`);

  // Determine experience level (prefer LLM assessment if confident)
  const experienceLevel =
    llmAnalysis.confidence > 75
      ? llmAnalysis.skillAssessment.technicalMaturity
      : determineExperienceLevel(overallScore, userSnapshot);

  // Generate role scores
  const roleScores = generateRoleScores(
    quantitativeScores,
    llmAnalysis,
    userSnapshot,
  );

  // Radar/polygon-ready score vector (all integers 0-100)
  // These dimensions are intentionally recruiter-friendly and stable.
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
      value: Math.round(quantitativeScores.growth?.architecturalMaturity || 0),
    },
  ].map((a) => ({
    ...a,
    value: Math.max(0, Math.min(100, a.value)), // Ensure values are clamped 0-100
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

    // Quantitative scores for detailed breakdown
    quantitativeScores: {
      technical: quantitativeScores.technical,
      professional: quantitativeScores.professional,
      growth: quantitativeScores.growth,
    },

    // Radar/polygon visualization data
    radarScores: {
      max: 100,
      axes: radarScores,
    },

    // LLM-powered insights
    technicalSummary: llmAnalysis.technicalSummary,
    whyHireInsights: llmAnalysis.whyHireInsights,
    uniqueDifferentiators: llmAnalysis.uniqueDifferentiators,

    // Combined strengths and weaknesses
    strengths: [
      ...llmAnalysis.skillAssessment.strengths,
      ...extractQuantitativeStrengths(quantitativeScores),
    ],
    weaknesses: llmAnalysis.skillAssessment.growthAreas,

    // Detailed analysis
    roleScores,
    recommendations: generateEnhancedRecommendations(
      quantitativeScores,
      llmAnalysis,
    ),
    careerPath: generateCareerPath(experienceLevel, overallScore, llmAnalysis),

    // Recruiter-specific insights
    recruiterInsights: llmAnalysis.recruiterInsights,

    // Percentile rankings
    percentiles: {
      overall: percentiles.overall,
      github: percentiles.github,
      leetcode: percentiles.leetcode,
      language: percentiles.language,
      technology: percentiles.technology,
      totalDevelopers: percentiles.totalDevelopers,
    },

    // Metadata
    confidence: Math.round(
      (llmAnalysis.confidence + calculateQuantitativeConfidence(userSnapshot)) /
        2,
    ),
    dataCompleteness: calculateDataCompleteness(userSnapshot),
    processingTime: 0, // Will be set by caller
    analysisVersion: "3.0.0-realtime-llm",
    cached: false,

    // Enhanced features
    marketInsights: jobData.includeMarketData
      ? generateMarketInsights(experienceLevel, llmAnalysis)
      : undefined,
    projectAnalysis: llmAnalysis.projectAnalysis,

    // LeetCode topic analysis
    leetcodeTopicAnalysis: llmAnalysis.leetcodeTopicAnalysis,

    // Optional note for analysis limitations
    llmAnalysisNote: undefined as string | undefined,
  };
}

// Helper functions
function determineExperienceLevel(
  overallScore: number,
  userSnapshot: any,
): "junior" | "mid" | "senior" | "staff" | "principal" {
  const experience = userSnapshot.profile?.experience || 0;
  const projectCount = userSnapshot.projects?.length || 0;
  const commits = userSnapshot.github?.stats?.totalCommits || 0;

  if (
    overallScore >= 90 &&
    experience >= 8 &&
    projectCount >= 5 &&
    commits >= 2000
  )
    return "staff";
  if (
    overallScore >= 85 &&
    experience >= 6 &&
    projectCount >= 4 &&
    commits >= 1500
  )
    return "senior";
  if (
    overallScore >= 65 &&
    experience >= 3 &&
    projectCount >= 2 &&
    commits >= 500
  )
    return "mid";
  if (overallScore >= 95 && experience >= 12 && commits >= 5000)
    return "principal";

  return "junior";
}

function generateRoleScores(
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

function extractQuantitativeStrengths(scores: any): string[] {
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

function generateEnhancedRecommendations(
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

function generateCareerPath(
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

function generateMarketInsights(experienceLevel: string, llmAnalysis: any) {
  return {
    // Salary intentionally omitted (per product requirement).
    marketDemand: "high",
    competitiveAdvantages: llmAnalysis.uniqueDifferentiators,
    hiringRecommendation: llmAnalysis.recruiterInsights.hiringRecommendation,
    redFlags: llmAnalysis.recruiterInsights.redFlags,
    greenFlags: llmAnalysis.recruiterInsights.greenFlags,
  };
}

function calculateQuantitativeConfidence(userSnapshot: any): number {
  let confidence = 60; // Base confidence

  if (userSnapshot.github?.username) confidence += 10;
  if (userSnapshot.leetcode?.username) confidence += 10;
  if (userSnapshot.projects?.length >= 2) confidence += 10;
  if (userSnapshot.profile?.skills?.length >= 5) confidence += 5;
  if (userSnapshot.profile?.experience > 0) confidence += 5;

  return Math.min(95, confidence);
}

function calculateDataCompleteness(userSnapshot: any): number {
  let completeness = 0;

  // GitHub data (30 points)
  if (userSnapshot.github?.username) completeness += 15;
  if (userSnapshot.github?.stats?.totalCommits > 0) completeness += 15;

  // LeetCode data (20 points)
  if (userSnapshot.leetcode?.username) completeness += 10;
  if (userSnapshot.leetcode?.stats?.totalSolved > 0) completeness += 10;

  // Profile data (30 points)
  if (userSnapshot.profile?.name) completeness += 5;
  if (userSnapshot.profile?.experience > 0) completeness += 10;
  if (userSnapshot.profile?.skills?.length >= 3) completeness += 10;
  if (userSnapshot.profile?.targetRoles?.length > 0) completeness += 5;

  // Projects data (20 points)
  if (userSnapshot.projects?.length >= 1) completeness += 10;
  if (userSnapshot.projects?.some((p: any) => p.readmeContent))
    completeness += 10;

  return Math.min(100, completeness);
}

/**
 * Store analysis results in database with caching
 */
async function storeAnalysisResults(userId: string, analysisResult: any) {
  try {
    // Ensure analyzedAt is a proper date string
    const analyzedAtDate =
      typeof analysisResult.analyzedAt === "string"
        ? new Date(analysisResult.analyzedAt)
        : analysisResult.analyzedAt || new Date();

    await prisma.developerProfile.update({
      where: { userId },
      data: {
        hireabilityScore: analysisResult.overallScore || 0,
        devReport: analysisResult,
        lastAnalyzedAt: analyzedAtDate,
        analysisVersion: 3,
      },
    });

    const cacheKey = `hireability:analysis:${userId}`;
    await redis.setex(cacheKey, 24 * 60 * 60, JSON.stringify(analysisResult));

    logger.info(`Analysis results stored for user ${userId}`, {
      overallScore: analysisResult.overallScore,
      analyzedAt: analysisResult.analyzedAt,
      cached: true,
    });
  } catch (error) {
    logger.error(`Failed to store analysis results for user ${userId}:`, error);
    throw error;
  }
}

// Create and start the worker with enhanced configuration
const hireabilityWorker = new Worker(
  QUEUE_NAMES.HIREABILITY_ANALYSIS,
  processHireabilityAnalysis,
  {
    connection: redis,
    concurrency: parseInt(process.env.HIREABILITY_WORKER_CONCURRENCY || "3"),
    removeOnComplete: { count: 100 },
    removeOnFail: { count: 50 },
  },
);

// Enhanced event handlers with metrics
let processedJobs = 0;
let failedJobs = 0;
let totalProcessingTime = 0;

hireabilityWorker.on("completed", (job, result) => {
  processedJobs++;
  if (result?.processingTime) {
    totalProcessingTime += result.processingTime;
  }

  logger.info(` Hireability analysis job ${job.id} completed successfully`, {
    userId: job.data?.userId,
    processingTime: result?.processingTime,
    overallScore: result?.data?.overallScore,
    success: result?.success,
    totalProcessed: processedJobs,
    averageProcessingTime:
      processedJobs > 0 ? Math.round(totalProcessingTime / processedJobs) : 0,
  });
});

hireabilityWorker.on("failed", (job, err) => {
  failedJobs++;
  logger.error(` Hireability analysis job ${job?.id} failed`, {
    userId: job?.data?.userId,
    error: err.message,
    stack: err.stack,
    totalFailed: failedJobs,
    failureRate:
      ((failedJobs / (processedJobs + failedJobs)) * 100).toFixed(2) + "%",
  });
});

hireabilityWorker.on("error", (err) => {
  logger.error("Hireability worker error:", err);
});

hireabilityWorker.on("stalled", (jobId) => {
  logger.warn(`Hireability analysis job ${jobId} stalled and will be retried`);
});

logger.info(
  " Real-time hireability worker started with LLM analysis and README processing",
  {
    queue: QUEUE_NAMES.HIREABILITY_ANALYSIS,
    concurrency: parseInt(process.env.HIREABILITY_WORKER_CONCURRENCY || "3"),
    llmEnabled: true,
    readmeAnalysis: true,
    realTimeSnapshots: true,
    redisConnected: !!redis,
  },
);

// Graceful shutdown with cleanup
process.on("SIGINT", async () => {
  logger.info("Shutting down real-time hireability worker...", {
    totalProcessed: processedJobs,
    totalFailed: failedJobs,
    averageProcessingTime:
      processedJobs > 0 ? Math.round(totalProcessingTime / processedJobs) : 0,
  });

  await hireabilityWorker.close();
  await prisma.$disconnect();
  await redis.quit();
  process.exit(0);
});

export { hireabilityWorker };
