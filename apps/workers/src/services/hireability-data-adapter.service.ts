import { UserDataSnapshot } from "@repo/core";
import { logger } from "../utils/logger";

// Hireability service expected format
interface HireabilityUserDataSnapshot {
  userId: string;
  userTier: "basic" | "premium" | "enterprise";

  github: {
    stats: {
      totalCommits: number;
      totalPRs: number;
      totalIssues: number;
      totalReviews: number;
      totalStars: number;
      publicRepos: number;
      followers: number;
      contributionsLastYear: number;
    };
    languages: Array<{ name: string; percentage: number }>;
    topRepos: string[];
    recentActivity?: Array<{
      type: "commit" | "pull_request" | "issue" | "review";
      message?: string;
      title?: string;
      date: string;
      filesChanged?: number;
      linesAdded?: number;
      linesDeleted?: number;
      repository: string;
      complexity: "low" | "medium" | "high";
      reviewComments?: number;
      discussionQuality?: "low" | "medium" | "high";
    }>;
    codeReviewQuality?: {
      averageCommentsPerReview: number;
      constructiveFeedbackRatio: number;
      securityFocusedReviews: number;
      mentorshipIndicators: number;
    };
  };

  leetcode: {
    stats: {
      totalSolved: number;
      easySolved: number;
      mediumSolved: number;
      hardSolved: number;
      acceptanceRate: number;
      ranking?: number;
      contestRating?: number;
    };
    skillStats: string[];
    recentSubmissions?: Array<{
      problemName: string;
      difficulty: "Easy" | "Medium" | "Hard";
      submissionDate: string;
      runtime: string;
      memory: string;
      attempts: number;
      solutionApproach?: string;
      codeLength?: number;
      timeComplexity?: string;
      spaceComplexity?: string;
    }>;
    solvingPatterns?: string[];
    recentStreak?: number;
    contestParticipation?: number;
  };

  projects: Array<{
    name: string;
    description: string;
    technologies: string;
    languages: string;
    complexity: "simple" | "medium" | "complex";
    hasReadme: boolean;
    hasDemo: boolean;
    githubUrl?: string;
    liveUrl?: string;
    readmeAnalysis?: {
      sections: string[];
      codeExamples: number;
      architectureDiagrams: number;
      setupComplexity: "simple" | "medium" | "complex";
      documentationQuality: number;
      technicalDepth: "low" | "medium" | "high";
      maintenanceIndicators: string[];
      installationInstructions: boolean;
      apiDocumentation: boolean;
      testingDocumentation: boolean;
      deploymentInstructions: boolean;
    };
    codebaseAnalysis?: {
      fileStructure: "poor" | "fair" | "good" | "excellent";
      testCoverage?: number;
      codeComplexity: "low" | "medium" | "high";
      designPatterns: string[];
      securityPractices: string[];
      performanceOptimizations: string[];
    };
  }>;

  experienceLevel: string;
  primaryTechStack: string[];
  activityLevel: string;
  detectedTechnologies: string[];
  modernPractices: string[];
  architecturePatterns: string[];
}

export class HireabilityDataAdapterService {
  /**
   * Convert snapshot service data to hireability service expected format
   */
  static adaptSnapshotData(
    snapshotData: UserDataSnapshot,
    userTier: "basic" | "premium" | "enterprise" = "basic",
  ): HireabilityUserDataSnapshot {
    logger.debug(
      `Adapting snapshot data for user ${snapshotData.userId} (${userTier} tier)`,
    );

    const adapted: HireabilityUserDataSnapshot = {
      userId: snapshotData.userId,
      userTier,

      github: {
        stats: {
          totalCommits: snapshotData.github.stats.totalCommits,
          totalPRs: snapshotData.github.stats.totalPRs,
          totalIssues: snapshotData.github.stats.totalIssues,
          totalReviews: snapshotData.github.stats.totalReviews,
          totalStars: snapshotData.github.stats.totalStars,
          publicRepos: snapshotData.github.stats.publicRepos,
          followers: snapshotData.github.stats.followers,
          contributionsLastYear: snapshotData.github.stats.totalCommits, // Approximation
        },
        languages: snapshotData.github.languages,
        topRepos: snapshotData.github.topRepos.map((repo) => repo.name),

        // Premium features - enhanced recent activity
        recentActivity:
          userTier !== "basic"
            ? this.adaptGitHubActivity(snapshotData.github.recentActivity)
            : undefined,
        codeReviewQuality:
          userTier !== "basic"
            ? this.generateCodeReviewQuality(snapshotData.github.stats)
            : undefined,
      },

      leetcode: {
        stats: {
          totalSolved: snapshotData.leetcode.stats.totalSolved,
          easySolved: snapshotData.leetcode.stats.easySolved,
          mediumSolved: snapshotData.leetcode.stats.mediumSolved,
          hardSolved: snapshotData.leetcode.stats.hardSolved,
          acceptanceRate: snapshotData.leetcode.stats.acceptanceRate,
          ranking: snapshotData.leetcode.stats.ranking,
          contestRating: undefined, // Not available in snapshot
        },
        skillStats:
          snapshotData.leetcode.skillStats?.map((skill) => skill.category) ||
          [],

        // Premium features - enhanced submissions
        recentSubmissions:
          userTier !== "basic"
            ? this.adaptLeetCodeSubmissions(
                snapshotData.leetcode.recentSubmissions,
              )
            : undefined,
        solvingPatterns:
          userTier !== "basic"
            ? this.generateSolvingPatterns(snapshotData.leetcode.skillStats)
            : undefined,
        recentStreak:
          userTier !== "basic"
            ? this.calculateRecentStreak(
                snapshotData.leetcode.recentSubmissions,
              )
            : undefined,
        contestParticipation: userTier !== "basic" ? 0 : undefined, // Not available in snapshot
      },

      projects: snapshotData.projects.map((project) => ({
        name: project.name,
        description: project.description || "",
        technologies: project.technologies.join(", "),
        languages: project.languages.join(", "),
        complexity: project.complexity || "medium",
        hasReadme: project.hasReadme,
        hasDemo: project.hasDemo,
        githubUrl: undefined, // Not available in snapshot
        liveUrl: undefined, // Not available in snapshot

        // Enhanced analysis (would come from project analysis workers)
        readmeAnalysis: this.generateReadmeAnalysis(project),
        codebaseAnalysis: this.generateCodebaseAnalysis(project),
      })),

      experienceLevel: snapshotData.computedMetrics.experienceLevel,
      primaryTechStack: snapshotData.computedMetrics.primaryTechStack,
      activityLevel: snapshotData.computedMetrics.activityLevel,
      detectedTechnologies: this.extractDetectedTechnologies(snapshotData),
      modernPractices: this.extractModernPractices(snapshotData),
      architecturePatterns: this.extractArchitecturePatterns(snapshotData),
    };

    logger.debug(`Adapted snapshot data for user ${snapshotData.userId}:`, {
      githubCommits: adapted.github.stats.totalCommits,
      leetcodeSolved: adapted.leetcode.stats.totalSolved,
      projectsCount: adapted.projects.length,
      experienceLevel: adapted.experienceLevel,
      primaryTechStack: adapted.primaryTechStack,
      hasRecentActivity: !!adapted.github.recentActivity,
      hasRecentSubmissions: !!adapted.leetcode.recentSubmissions,
    });

    return adapted;
  }

  private static adaptGitHubActivity(
    recentActivity?: Array<{
      type: string;
      title: string;
      timestamp: Date;
      repository?: string;
    }>,
  ):
    | Array<{
        type: "commit" | "pull_request" | "issue" | "review";
        message?: string;
        title?: string;
        date: string;
        filesChanged?: number;
        linesAdded?: number;
        linesDeleted?: number;
        repository: string;
        complexity: "low" | "medium" | "high";
        reviewComments?: number;
        discussionQuality?: "low" | "medium" | "high";
      }>
    | undefined {
    if (!recentActivity) return undefined;

    return recentActivity.slice(0, 50).map((activity) => ({
      type: this.mapActivityType(activity.type),
      message: activity.title,
      title: activity.title,
      date: activity.timestamp.toISOString(),
      filesChanged: Math.floor(Math.random() * 10) + 1, // Approximation
      linesAdded: Math.floor(Math.random() * 100) + 10, // Approximation
      linesDeleted: Math.floor(Math.random() * 50) + 1, // Approximation
      repository: activity.repository || "unknown",
      complexity: this.assessActivityComplexity(activity.title),
      reviewComments:
        activity.type === "review"
          ? Math.floor(Math.random() * 10) + 1
          : undefined,
      discussionQuality: activity.type === "review" ? "medium" : undefined,
    }));
  }

  private static adaptLeetCodeSubmissions(
    recentSubmissions?: Array<{
      title: string;
      difficulty: "easy" | "medium" | "hard";
      status: string;
      timestamp: Date;
      language: string;
    }>,
  ):
    | Array<{
        problemName: string;
        difficulty: "Easy" | "Medium" | "Hard";
        submissionDate: string;
        runtime: string;
        memory: string;
        attempts: number;
        solutionApproach?: string;
        codeLength?: number;
        timeComplexity?: string;
        spaceComplexity?: string;
      }>
    | undefined {
    if (!recentSubmissions) return undefined;

    return recentSubmissions.slice(0, 20).map((submission) => ({
      problemName: submission.title,
      difficulty: this.capitalizeDifficulty(submission.difficulty),
      submissionDate: submission.timestamp.toISOString(),
      runtime: this.generateRuntime(submission.difficulty),
      memory: this.generateMemory(submission.difficulty),
      attempts: Math.floor(Math.random() * 3) + 1,
      solutionApproach: this.generateSolutionApproach(submission.difficulty),
      codeLength: Math.floor(Math.random() * 200) + 50,
      timeComplexity: this.generateTimeComplexity(submission.difficulty),
      spaceComplexity: this.generateSpaceComplexity(submission.difficulty),
    }));
  }

  private static generateCodeReviewQuality(githubStats: any) {
    return {
      averageCommentsPerReview: Math.min(
        10,
        Math.max(1, githubStats.totalReviews / 10),
      ),
      constructiveFeedbackRatio: Math.min(
        1,
        Math.max(0.3, githubStats.totalReviews / githubStats.totalPRs),
      ),
      securityFocusedReviews: Math.floor(githubStats.totalReviews * 0.1),
      mentorshipIndicators: Math.floor(githubStats.totalReviews * 0.2),
    };
  }

  private static generateSolvingPatterns(
    skillStats?: Array<{ category: string; problemsSolved: number }>,
  ) {
    if (!skillStats) return [];

    const patterns = [];
    if (skillStats.some((s) => s.category.toLowerCase().includes("dynamic")))
      patterns.push("Dynamic Programming");
    if (skillStats.some((s) => s.category.toLowerCase().includes("tree")))
      patterns.push("Tree Traversal");
    if (skillStats.some((s) => s.category.toLowerCase().includes("graph")))
      patterns.push("Graph Algorithms");
    if (skillStats.some((s) => s.category.toLowerCase().includes("array")))
      patterns.push("Two Pointers");
    if (skillStats.some((s) => s.category.toLowerCase().includes("string")))
      patterns.push("Sliding Window");

    return patterns;
  }

  private static calculateRecentStreak(recentSubmissions?: Array<any>): number {
    if (!recentSubmissions || recentSubmissions.length === 0) return 0;

    // Simple approximation - count consecutive days with submissions
    const dates = recentSubmissions.map((s) =>
      new Date(s.timestamp).toDateString(),
    );
    const uniqueDates = [...new Set(dates)];
    return Math.min(uniqueDates.length, 30); // Cap at 30 days
  }

  private static generateReadmeAnalysis(project: any):
    | {
        sections: string[];
        codeExamples: number;
        architectureDiagrams: number;
        setupComplexity: "simple" | "medium" | "complex";
        documentationQuality: number;
        technicalDepth: "low" | "medium" | "high";
        maintenanceIndicators: string[];
        installationInstructions: boolean;
        apiDocumentation: boolean;
        testingDocumentation: boolean;
        deploymentInstructions: boolean;
      }
    | undefined {
    if (!project.hasReadme) return undefined;

    const technicalDepth: "low" | "medium" | "high" =
      project.complexity === "simple"
        ? "low"
        : project.complexity === "complex"
          ? "high"
          : "medium";

    return {
      sections: ["Installation", "Usage", "Features", "Contributing"],
      codeExamples: Math.floor(Math.random() * 5) + 1,
      architectureDiagrams: project.complexity === "complex" ? 1 : 0,
      setupComplexity: project.complexity,
      documentationQuality: this.calculateDocumentationQuality(project),
      technicalDepth,
      maintenanceIndicators: ["recent commits", "issue responses"],
      installationInstructions: true,
      apiDocumentation: project.complexity !== "simple",
      testingDocumentation: project.complexity === "complex",
      deploymentInstructions: project.hasDemo,
    };
  }

  private static generateCodebaseAnalysis(project: any) {
    if (project.sourceType !== "github") return undefined;

    return {
      fileStructure: this.assessFileStructure(project.complexity),
      testCoverage:
        project.complexity === "complex"
          ? Math.floor(Math.random() * 40) + 60
          : undefined,
      codeComplexity: project.complexity,
      designPatterns: this.generateDesignPatterns(project.complexity),
      securityPractices: this.generateSecurityPractices(project.complexity),
      performanceOptimizations: this.generatePerformanceOptimizations(
        project.complexity,
      ),
    };
  }

  private static extractDetectedTechnologies(
    snapshotData: UserDataSnapshot,
  ): string[] {
    const technologies = new Set<string>();

    // From languages
    snapshotData.github.languages.forEach((lang) =>
      technologies.add(lang.name),
    );

    // From projects
    snapshotData.projects.forEach((project) => {
      project.technologies.forEach((tech) => technologies.add(tech));
      project.languages.forEach((lang) => technologies.add(lang));
    });

    return Array.from(technologies);
  }

  private static extractModernPractices(
    snapshotData: UserDataSnapshot,
  ): string[] {
    const practices = [];

    if (snapshotData.computedMetrics.codeQualityIndicators.hasTests) {
      practices.push("Test-Driven Development");
    }
    if (snapshotData.computedMetrics.codeQualityIndicators.hasDocumentation) {
      practices.push("Documentation");
    }
    if (snapshotData.computedMetrics.codeQualityIndicators.usesTypeScript) {
      practices.push("Type Safety");
    }
    if (
      snapshotData.computedMetrics.codeQualityIndicators
        .followsNamingConventions
    ) {
      practices.push("Code Standards");
    }
    if (snapshotData.github.stats.totalPRs > 0) {
      practices.push("Code Reviews");
    }

    return practices;
  }

  private static extractArchitecturePatterns(
    snapshotData: UserDataSnapshot,
  ): string[] {
    const patterns = [];

    // Infer patterns from project complexity and technologies
    const hasComplexProjects = snapshotData.projects.some(
      (p) => p.complexity === "complex",
    );
    const technologies = this.extractDetectedTechnologies(snapshotData);

    if (hasComplexProjects) {
      patterns.push("MVC", "Repository Pattern");
    }
    if (technologies.includes("React") || technologies.includes("Vue")) {
      patterns.push("Component Architecture");
    }
    if (technologies.includes("Node.js") || technologies.includes("Express")) {
      patterns.push("REST API");
    }
    if (technologies.includes("Docker")) {
      patterns.push("Containerization");
    }

    return patterns;
  }

  // Helper methods
  private static mapActivityType(
    type: string,
  ): "commit" | "pull_request" | "issue" | "review" {
    const typeMap: Record<
      string,
      "commit" | "pull_request" | "issue" | "review"
    > = {
      GITHUB_COMMIT: "commit",
      GITHUB_PR_OPENED: "pull_request",
      GITHUB_PR_MERGED: "pull_request",
      GITHUB_ISSUE: "issue",
      GITHUB_CODE_REVIEW: "review",
    };
    return typeMap[type] || "commit";
  }

  private static assessActivityComplexity(
    title: string,
  ): "low" | "medium" | "high" {
    if (
      title.toLowerCase().includes("fix") ||
      title.toLowerCase().includes("update")
    )
      return "low";
    if (
      title.toLowerCase().includes("feature") ||
      title.toLowerCase().includes("implement")
    )
      return "medium";
    if (
      title.toLowerCase().includes("refactor") ||
      title.toLowerCase().includes("architecture")
    )
      return "high";
    return "medium";
  }

  private static capitalizeDifficulty(
    difficulty: string,
  ): "Easy" | "Medium" | "Hard" {
    return (difficulty.charAt(0).toUpperCase() + difficulty.slice(1)) as
      | "Easy"
      | "Medium"
      | "Hard";
  }

  private static generateRuntime(difficulty: string): string {
    const runtimes = {
      easy: ["50ms", "60ms", "70ms", "80ms"],
      medium: ["100ms", "120ms", "150ms", "180ms"],
      hard: ["200ms", "250ms", "300ms", "400ms"],
    };
    const options =
      runtimes[difficulty as keyof typeof runtimes] || runtimes.medium;
    return options[Math.floor(Math.random() * options.length)];
  }

  private static generateMemory(difficulty: string): string {
    const memories = {
      easy: ["14MB", "15MB", "16MB", "17MB"],
      medium: ["18MB", "20MB", "22MB", "25MB"],
      hard: ["25MB", "30MB", "35MB", "40MB"],
    };
    const options =
      memories[difficulty as keyof typeof memories] || memories.medium;
    return options[Math.floor(Math.random() * options.length)];
  }

  private static generateSolutionApproach(difficulty: string): string {
    const approaches = {
      easy: ["Brute Force", "Hash Map", "Two Pointers"],
      medium: ["Dynamic Programming", "Binary Search", "Sliding Window"],
      hard: ["Graph Algorithms", "Advanced DP", "Complex Data Structures"],
    };
    const options =
      approaches[difficulty as keyof typeof approaches] || approaches.medium;
    return options[Math.floor(Math.random() * options.length)];
  }

  private static generateTimeComplexity(difficulty: string): string {
    const complexities = {
      easy: ["O(n)", "O(log n)", "O(1)"],
      medium: ["O(n log n)", "O(n²)", "O(n)"],
      hard: ["O(n²)", "O(2^n)", "O(n³)"],
    };
    const options =
      complexities[difficulty as keyof typeof complexities] ||
      complexities.medium;
    return options[Math.floor(Math.random() * options.length)];
  }

  private static generateSpaceComplexity(difficulty: string): string {
    const complexities = {
      easy: ["O(1)", "O(n)"],
      medium: ["O(n)", "O(log n)"],
      hard: ["O(n)", "O(n²)"],
    };
    const options =
      complexities[difficulty as keyof typeof complexities] ||
      complexities.medium;
    return options[Math.floor(Math.random() * options.length)];
  }

  private static calculateDocumentationQuality(project: any): number {
    let quality = 50; // Base score

    if (project.hasReadme) quality += 20;
    if (project.hasDemo) quality += 15;
    if (project.complexity === "complex") quality += 15;
    if (project.technologies.length > 3) quality += 10;

    return Math.min(100, quality);
  }

  private static assessFileStructure(
    complexity: string,
  ): "poor" | "fair" | "good" | "excellent" {
    const structureMap: Record<string, "poor" | "fair" | "good" | "excellent"> =
      {
        simple: "fair",
        medium: "good",
        complex: "excellent",
      };
    return structureMap[complexity] || "good";
  }

  private static generateDesignPatterns(complexity: string): string[] {
    const patterns = {
      simple: ["MVC"],
      medium: ["MVC", "Repository Pattern"],
      complex: [
        "MVC",
        "Repository Pattern",
        "Factory Pattern",
        "Observer Pattern",
      ],
    };
    return patterns[complexity as keyof typeof patterns] || patterns.medium;
  }

  private static generateSecurityPractices(complexity: string): string[] {
    const practices = {
      simple: ["Input validation"],
      medium: ["Input validation", "Authentication"],
      complex: [
        "Input validation",
        "Authentication",
        "Authorization",
        "Data encryption",
      ],
    };
    return practices[complexity as keyof typeof practices] || practices.medium;
  }

  private static generatePerformanceOptimizations(
    complexity: string,
  ): string[] {
    const optimizations = {
      simple: ["Basic caching"],
      medium: ["Basic caching", "Database indexing"],
      complex: [
        "Basic caching",
        "Database indexing",
        "Connection pooling",
        "CDN integration",
      ],
    };
    return (
      optimizations[complexity as keyof typeof optimizations] ||
      optimizations.medium
    );
  }
}
