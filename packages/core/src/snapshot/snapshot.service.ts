import { Injectable, Inject } from "@nestjs/common";
import { PrismaService } from "@repo/database";
import {
  UserDataSnapshot,
  SnapshotMetadata,
  SnapshotValidationResult,
} from "./types";

@Injectable()
export class SnapshotService {
  private readonly SNAPSHOT_VERSION = 1;
  private readonly MAX_RECENT_ACTIVITIES = 200;
  private readonly MAX_TOP_REPOS = 15;
  private readonly MAX_RECENT_SUBMISSIONS = 20;

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  /**
   * Creates a comprehensive data snapshot for a user
   * This is the foundation for all hireability analysis
   */
  async createSnapshot(userId: string): Promise<UserDataSnapshot> {
    const startTime = Date.now();

    try {
      // Fetch all user data in parallel for efficiency
      const [user, profile, projects, recentActivities] = await Promise.all([
        this.fetchUserData(userId),
        this.fetchDeveloperProfile(userId),
        this.fetchUserProjects(userId),
        this.fetchRecentActivities(userId),
      ]);

      if (!user) {
        throw new Error(`User ${userId} not found`);
      }

      // Process and structure the data
      const snapshot: UserDataSnapshot = {
        userId,
        timestamp: new Date(),
        version: this.SNAPSHOT_VERSION,

        profile: this.processProfileData(user, profile),
        github: this.processGitHubData(user, profile),
        leetcode: this.processLeetCodeData(user, profile),
        projects: this.processProjectsData(projects),
        activitySummary: this.processActivitySummary(recentActivities),
        computedMetrics: await this.computeMetrics(
          user,
          profile,
          projects,
          recentActivities,
        ),
      };

      // Validate the snapshot
      const validation = this.validateSnapshot(snapshot);
      if (!validation.isValid) {
        console.warn(
          `Snapshot validation warnings for user ${userId}:`,
          validation.warnings,
        );
      }

      const processingTime = Date.now() - startTime;
      console.log(`Created snapshot for user ${userId} in ${processingTime}ms`);

      return snapshot;
    } catch (error) {
      console.error(`Failed to create snapshot for user ${userId}:`, error);
      throw error;
    }
  }

  /**
   * Saves a snapshot to the database
   */
  async saveSnapshot(snapshot: UserDataSnapshot): Promise<void> {
    try {
      await this.prisma.developerProfile.upsert({
        where: { userId: snapshot.userId },
        create: {
          userId: snapshot.userId,
          dataSnapshot: snapshot as any,
          snapshotCreatedAt: snapshot.timestamp,
        },
        update: {
          dataSnapshot: snapshot as any,
          snapshotCreatedAt: snapshot.timestamp,
        },
      });
    } catch (error) {
      console.error(
        `Failed to save snapshot for user ${snapshot.userId}:`,
        error,
      );
      throw error;
    }
  }

  /**
   * Retrieves the latest snapshot for a user
   */
  async getLatestSnapshot(userId: string): Promise<UserDataSnapshot | null> {
    try {
      const profile = await this.prisma.developerProfile.findUnique({
        where: { userId },
        select: {
          dataSnapshot: true,
          snapshotCreatedAt: true,
        },
      });

      if (!profile?.dataSnapshot) {
        return null;
      }

      // Type assertion: dataSnapshot is stored as JSON in Prisma
      return profile.dataSnapshot as unknown as UserDataSnapshot;
    } catch (error) {
      console.error(`Failed to get snapshot for user ${userId}:`, error);
      return null;
    }
  }

  /**
   * Checks if a snapshot needs to be refreshed based on data freshness
   */
  async shouldRefreshSnapshot(
    userId: string,
    maxAgeHours: number = 24,
  ): Promise<boolean> {
    const snapshot = await this.getLatestSnapshot(userId);

    if (!snapshot) {
      return true; // No snapshot exists
    }

    const snapshotAge = Date.now() - new Date(snapshot.timestamp).getTime();
    const maxAgeMs = maxAgeHours * 60 * 60 * 1000;

    if (snapshotAge > maxAgeMs) {
      return true; // Snapshot is too old
    }

    // Check if underlying data has been updated since snapshot
    const profile = await this.prisma.developerProfile.findUnique({
      where: { userId },
      select: {
        githubAnalyzedAt: true,
        leetcodeAnalyzedAt: true,
        updatedAt: true,
      },
    });

    if (!profile) return true;

    const snapshotTime = new Date(snapshot.timestamp);

    // Check if any data source has been updated since snapshot
    if (profile.githubAnalyzedAt && profile.githubAnalyzedAt > snapshotTime) {
      return true;
    }

    if (
      profile.leetcodeAnalyzedAt &&
      profile.leetcodeAnalyzedAt > snapshotTime
    ) {
      return true;
    }

    if (profile.updatedAt > snapshotTime) {
      return true;
    }

    return false; // Snapshot is fresh
  }

  // Private helper methods

  private async fetchUserData(userId: string) {
    return await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        location: true,
        githubUsername: true,
        leetcodeUsername: true,
        createdAt: true,
      },
    });
  }

  private async fetchDeveloperProfile(userId: string) {
    return await this.prisma.developerProfile.findUnique({
      where: { userId },
      select: {
        experience: true,
        skills: true,
        targetRoles: true,
        githubStats: true,
        leetcodeStats: true,
        githubScore: true,
        leetcodeScore: true,
        githubAnalyzedAt: true,
        leetcodeAnalyzedAt: true,
      },
    });
  }

  private async fetchUserProjects(userId: string) {
    return await this.prisma.project.findMany({
      where: { userId },
      select: {
        name: true,
        description: true,
        technologies: true,
        languages: true,
        stars: true,
        sourceType: true,
        readme: true, // Full README content
        url: true,
        repoUrl: true, // GitHub repo URL
        demoUrl: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { stars: "desc" },
      take: 20, // Limit to top 20 projects
    });
  }

  private async fetchRecentActivities(userId: string) {
    return await this.prisma.userActivity.findMany({
      where: { userId },
      select: {
        platform: true,
        type: true,
        title: true,
        timestamp: true,
        score: true,
        category: true,
        difficulty: true,
        metadata: true,
      },
      orderBy: { timestamp: "desc" },
      take: 100, // Get recent activities for analysis
    });
  }

  private processProfileData(user: any, profile: any) {
    return {
      name: user.name,
      location: user.location,
      experience: profile?.experience,
      targetRoles: profile?.targetRoles || [],
      skills: profile?.skills || [],
    };
  }

  private processGitHubData(user: any, profile: any) {
    const githubStats = profile?.githubStats as any;

    if (!githubStats || !user.githubUsername) {
      return {
        username: user.githubUsername,
        stats: {
          publicRepos: 0,
          totalStars: 0,
          totalForks: 0,
          followers: 0,
          totalCommits: 0,
          totalPRs: 0,
          totalIssues: 0,
          totalReviews: 0,
        },
        languages: [],
        topRepos: [],
        recentActivity: [],
      };
    }

    return {
      username: user.githubUsername,
      stats: {
        publicRepos: githubStats.publicRepos || 0,
        totalStars: githubStats.totalStars || 0,
        totalForks: githubStats.totalForks || 0,
        followers: githubStats.followers || 0,
        totalCommits: githubStats.totalCommits || 0,
        totalPRs: githubStats.totalPRs || 0,
        totalIssues: githubStats.totalIssues || 0,
        totalReviews: githubStats.totalReviews || 0,
      },
      languages: (githubStats.topLanguages || []).slice(0, 10),
      topRepos: (githubStats.topRepos || []).slice(0, this.MAX_TOP_REPOS),
      recentActivity: (githubStats.recentActivities || []).slice(
        0,
        this.MAX_RECENT_ACTIVITIES,
      ),
    };
  }

  private processLeetCodeData(user: any, profile: any) {
    const leetcodeStats = profile?.leetcodeStats as any;

    if (!leetcodeStats || !user.leetcodeUsername) {
      return {
        username: user.leetcodeUsername,
        stats: {
          totalSolved: 0,
          easySolved: 0,
          mediumSolved: 0,
          hardSolved: 0,
          acceptanceRate: 0,
          ranking: undefined,
        },
        recentSubmissions: [],
        skillStats: [],
      };
    }

    return {
      username: user.leetcodeUsername,
      stats: {
        totalSolved: leetcodeStats.totalSolved || 0,
        easySolved: leetcodeStats.easySolved || 0,
        mediumSolved: leetcodeStats.mediumSolved || 0,
        hardSolved: leetcodeStats.hardSolved || 0,
        acceptanceRate: leetcodeStats.acceptanceRate || 0,
        ranking: leetcodeStats.ranking,
      },
      recentSubmissions: (leetcodeStats.recentSubmissions || [])
        .slice(0, this.MAX_RECENT_SUBMISSIONS)
        .map((sub: any) => ({
          title: sub.title,
          difficulty: this.mapLeetCodeDifficulty(sub.titleSlug),
          status: sub.statusDisplay,
          timestamp: new Date(sub.timestamp),
          language: sub.lang,
        })),
      skillStats: (leetcodeStats.skillStats || []).slice(0, 20),
    };
  }

  private processProjectsData(projects: any[]) {
    return projects.map((project) => ({
      name: project.name,
      description: project.description,
      technologies: project.technologies || [],
      languages: project.languages || [],
      stars: project.stars || 0,
      sourceType: project.sourceType || "manual",
      complexity: this.assessProjectComplexity(project),
      hasReadme: !!project.readme,
      hasDemo: !!(project.url || project.demoUrl),
      githubUrl: project.repoUrl || project.url, // Use repoUrl for GitHub, fallback to url
      // Include full README content for LLM analysis
      readmeContent: project.readme || null,
      readmeAnalysis: project.readme
        ? this.analyzeReadmeContent(project.readme)
        : null,
      createdAt: project.createdAt,
      updatedAt: project.updatedAt,
    }));
  }

  private processActivitySummary(activities: any[]) {
    const now = new Date();
    const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const recentActivities = activities.filter(
      (a) => new Date(a.timestamp) > oneWeekAgo,
    );

    const platformBreakdown = activities.reduce(
      (acc, activity) => {
        acc[activity.platform] = (acc[activity.platform] || 0) + 1;
        return acc;
      },
      {} as Record<string, number>,
    );

    const categoryBreakdown = activities.reduce(
      (acc, activity) => {
        acc[activity.category] = (acc[activity.category] || 0) + 1;
        return acc;
      },
      {} as Record<string, number>,
    );

    return {
      totalActivities: activities.length,
      lastActiveDate:
        activities.length > 0 ? new Date(activities[0].timestamp) : undefined,
      platformBreakdown: {
        github: platformBreakdown.github || 0,
        leetcode: platformBreakdown.leetcode || 0,
        projects: platformBreakdown.projects || 0,
      },
      categoryBreakdown,
      averageActivityPerWeek: recentActivities.length,
    };
  }

  private async computeMetrics(
    user: any,
    profile: any,
    projects: any[],
    activities: any[],
  ) {
    const githubStats = profile?.githubStats as any;
    const languages = githubStats?.topLanguages || [];
    const totalActivities = activities.length;

    // Determine primary tech stack from languages and projects
    const techStackFromLanguages = languages
      .slice(0, 3)
      .map((lang: any) => lang.name);
    const techStackFromProjects = this.extractTechStackFromProjects(projects);
    const primaryTechStack = [
      ...new Set([...techStackFromLanguages, ...techStackFromProjects]),
    ].slice(0, 5);

    // Assess experience level
    const experienceLevel = this.assessExperienceLevel(
      user,
      profile,
      projects,
      activities,
    );

    // Determine activity level
    const activityLevel = this.determineActivityLevel(
      totalActivities,
      activities,
    );

    // Code quality indicators
    const codeQualityIndicators = {
      hasTests: this.hasTestingEvidence(projects, activities),
      hasDocumentation: this.hasDocumentationEvidence(projects),
      usesTypeScript: this.usesTypeScript(languages, projects),
      followsNamingConventions: this.followsNamingConventions(projects),
    };

    return {
      codeQualityIndicators,
      experienceLevel,
      primaryTechStack,
      activityLevel,
    };
  }

  private validateSnapshot(
    snapshot: UserDataSnapshot,
  ): SnapshotValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];
    let completeness = 0;
    const totalFields = 10; // Expected major data sections

    // Check required fields
    if (!snapshot.userId) errors.push("Missing userId");
    if (!snapshot.timestamp) errors.push("Missing timestamp");

    // Check data completeness
    if (snapshot.profile.name) completeness++;
    if (snapshot.github.username && snapshot.github.stats.totalCommits > 0)
      completeness++;
    if (snapshot.leetcode.username && snapshot.leetcode.stats.totalSolved > 0)
      completeness++;
    if (snapshot.projects.length > 0) completeness++;
    if (snapshot.activitySummary.totalActivities > 0) completeness++;
    if (snapshot.computedMetrics.primaryTechStack.length > 0) completeness++;
    if (snapshot.profile.targetRoles.length > 0) completeness++;
    if (snapshot.profile.skills.length > 0) completeness++;
    if (snapshot.profile.experience !== undefined) completeness++;
    if (snapshot.profile.location) completeness++;

    // Generate warnings for missing data
    if (!snapshot.github.username) warnings.push("No GitHub username");
    if (!snapshot.leetcode.username) warnings.push("No LeetCode username");
    if (snapshot.projects.length === 0) warnings.push("No projects found");
    if (snapshot.profile.targetRoles.length === 0)
      warnings.push("No target roles specified");

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      completeness: Math.round((completeness / totalFields) * 100),
    };
  }

  // Helper methods for computed metrics

  private mapLeetCodeDifficulty(titleSlug: string): "easy" | "medium" | "hard" {
    // This would need to be enhanced with actual difficulty mapping
    // For now, return a default
    return "medium";
  }

  private assessProjectComplexity(
    project: any,
  ): "simple" | "medium" | "complex" {
    const techCount =
      (project.technologies?.length || 0) + (project.languages?.length || 0);
    const hasAdvancedFeatures =
      project.readme && (project.url || project.demoUrl);

    if (techCount >= 5 && hasAdvancedFeatures) return "complex";
    if (techCount >= 3 || hasAdvancedFeatures) return "medium";
    return "simple";
  }

  private extractTechStackFromProjects(projects: any[]): string[] {
    const techCount: Record<string, number> = {};

    projects.forEach((project) => {
      [...(project.technologies || []), ...(project.languages || [])].forEach(
        (tech) => {
          techCount[tech] = (techCount[tech] || 0) + 1;
        },
      );
    });

    return Object.entries(techCount)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5)
      .map(([tech]) => tech);
  }

  private assessExperienceLevel(
    user: any,
    profile: any,
    projects: any[],
    activities: any[],
  ): "junior" | "mid" | "senior" {
    const accountAge = Date.now() - new Date(user.createdAt).getTime();
    const yearsActive = accountAge / (365 * 24 * 60 * 60 * 1000);
    const projectCount = projects.length;
    const complexProjects = projects.filter(
      (p) => this.assessProjectComplexity(p) === "complex",
    ).length;
    const totalActivities = activities.length;

    // Simple heuristic - can be enhanced later
    if (
      yearsActive >= 3 &&
      projectCount >= 5 &&
      complexProjects >= 2 &&
      totalActivities >= 100
    ) {
      return "senior";
    }
    if (yearsActive >= 1 && projectCount >= 2 && totalActivities >= 20) {
      return "mid";
    }
    return "junior";
  }

  private determineActivityLevel(
    totalActivities: number,
    activities: any[],
  ): "low" | "medium" | "high" | "very-high" {
    const recentActivities = activities.filter((a) => {
      const activityDate = new Date(a.timestamp);
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      return activityDate > thirtyDaysAgo;
    }).length;

    if (recentActivities >= 50) return "very-high";
    if (recentActivities >= 20) return "high";
    if (recentActivities >= 5) return "medium";
    return "low";
  }

  private hasTestingEvidence(projects: any[], activities: any[]): boolean {
    // Check for testing-related keywords in projects or activities
    const testKeywords = [
      "test",
      "spec",
      "jest",
      "mocha",
      "cypress",
      "testing",
    ];

    return (
      projects.some((project) =>
        testKeywords.some(
          (keyword) =>
            project.technologies?.some((tech: string) =>
              tech.toLowerCase().includes(keyword),
            ) || project.description?.toLowerCase().includes(keyword),
        ),
      ) ||
      activities.some((activity) =>
        testKeywords.some((keyword) =>
          activity.title?.toLowerCase().includes(keyword),
        ),
      )
    );
  }

  private hasDocumentationEvidence(projects: any[]): boolean {
    return projects.some((project) => project.readme || project.description);
  }

  private usesTypeScript(languages: any[], projects: any[]): boolean {
    return (
      languages.some((lang: any) => lang.name === "TypeScript") ||
      projects.some((project) => project.languages?.includes("TypeScript"))
    );
  }

  private followsNamingConventions(projects: any[]): boolean {
    // Simple heuristic - check if project names follow common conventions
    return projects.some((project) => {
      const name = project.name?.toLowerCase() || "";
      return (
        name.includes("-") ||
        name.includes("_") ||
        /^[a-z][a-z0-9]*$/.test(name)
      );
    });
  }

  /**
   * Analyze README content to extract structured information
   */
  private analyzeReadmeContent(readmeContent: string) {
    if (!readmeContent || readmeContent.length < 50) {
      return null;
    }

    const content = readmeContent.toLowerCase();
    const lines = readmeContent.split("\n");

    // Extract sections
    const sections = this.extractReadmeSections(lines);

    // Analyze technical depth
    const technicalKeywords = [
      "api",
      "database",
      "authentication",
      "authorization",
      "microservices",
      "docker",
      "kubernetes",
      "aws",
      "gcp",
      "azure",
      "redis",
      "mongodb",
      "postgresql",
      "mysql",
      "graphql",
      "rest",
      "websocket",
      "oauth",
      "jwt",
      "encryption",
      "security",
      "testing",
      "ci/cd",
      "deployment",
    ];

    const architecturalPatterns = [
      "mvc",
      "mvvm",
      "clean architecture",
      "hexagonal",
      "microservices",
      "event-driven",
      "cqrs",
      "saga",
      "repository pattern",
      "factory pattern",
      "observer pattern",
      "singleton",
      "dependency injection",
    ];

    const technicalDepth = technicalKeywords.filter((keyword) =>
      content.includes(keyword),
    ).length;

    const architecturalMaturity = architecturalPatterns.filter((pattern) =>
      content.includes(pattern),
    ).length;

    // Extract code examples count
    const codeBlocks = (readmeContent.match(/```/g) || []).length / 2;

    // Extract installation/setup complexity
    const setupComplexity = this.assessSetupComplexity(content);

    // Extract unique technologies mentioned
    const uniqueTechnologies = this.extractTechnologiesFromReadme(content);

    return {
      sections,
      wordCount: readmeContent.split(/\s+/).length,
      technicalDepth,
      architecturalMaturity,
      codeExamples: Math.floor(codeBlocks),
      setupComplexity,
      uniqueTechnologies,
      hasInstallationInstructions:
        content.includes("install") || content.includes("setup"),
      hasApiDocumentation:
        content.includes("api") &&
        (content.includes("endpoint") || content.includes("route")),
      hasTestingInstructions:
        content.includes("test") &&
        (content.includes("run") || content.includes("npm test")),
      hasDeploymentInstructions:
        content.includes("deploy") || content.includes("production"),
      hasContributionGuidelines:
        content.includes("contribut") || content.includes("pull request"),
      documentationQuality: this.calculateDocumentationQuality(
        content,
        sections,
        codeBlocks,
      ),
    };
  }

  private extractReadmeSections(lines: string[]): string[] {
    const sections: string[] = [];

    for (const line of lines) {
      const trimmed = line.trim();
      // Match markdown headers (# ## ### etc.)
      if (trimmed.match(/^#{1,6}\s+/)) {
        const sectionName = trimmed.replace(/^#{1,6}\s+/, "").trim();
        if (sectionName) {
          sections.push(sectionName);
        }
      }
    }

    return sections;
  }

  private assessSetupComplexity(
    content: string,
  ): "simple" | "medium" | "complex" {
    const complexityIndicators = [
      "docker",
      "kubernetes",
      "environment variables",
      "database setup",
      "migration",
      "seed",
      "configuration",
      "build",
      "compile",
    ];

    const matches = complexityIndicators.filter((indicator) =>
      content.includes(indicator),
    ).length;

    if (matches >= 4) return "complex";
    if (matches >= 2) return "medium";
    return "simple";
  }

  private extractTechnologiesFromReadme(content: string): string[] {
    const technologies = [
      // Frontend
      "react",
      "vue",
      "angular",
      "svelte",
      "nextjs",
      "nuxt",
      "gatsby",
      "typescript",
      "javascript",
      "html",
      "css",
      "sass",
      "tailwind",

      // Backend
      "nodejs",
      "express",
      "nestjs",
      "fastify",
      "koa",
      "python",
      "django",
      "flask",
      "fastapi",
      "java",
      "spring",
      "go",
      "gin",
      "rust",
      "actix",

      // Databases
      "postgresql",
      "mysql",
      "mongodb",
      "redis",
      "elasticsearch",
      "sqlite",

      // Cloud & DevOps
      "aws",
      "gcp",
      "azure",
      "docker",
      "kubernetes",
      "terraform",
      "ansible",

      // Tools & Frameworks
      "graphql",
      "prisma",
      "typeorm",
      "sequelize",
      "mongoose",
      "jest",
      "cypress",
      "playwright",
      "webpack",
      "vite",
      "rollup",
    ];

    return technologies.filter((tech) => content.includes(tech));
  }

  private calculateDocumentationQuality(
    content: string,
    sections: string[],
    codeBlocks: number,
  ): number {
    let score = 0;

    // Base score for having content
    if (content.length > 100) score += 20;
    if (content.length > 500) score += 10;
    if (content.length > 1000) score += 10;

    // Section completeness
    const importantSections = [
      "installation",
      "usage",
      "api",
      "contributing",
      "license",
    ];
    const sectionMatches = importantSections.filter((section) =>
      sections.some((s) => s.toLowerCase().includes(section)),
    ).length;
    score += sectionMatches * 8;

    // Code examples
    score += Math.min(20, codeBlocks * 5);

    // Technical depth
    if (content.includes("architecture")) score += 5;
    if (content.includes("design pattern")) score += 5;
    if (content.includes("performance")) score += 5;
    if (content.includes("security")) score += 5;

    return Math.min(100, score);
  }
}
