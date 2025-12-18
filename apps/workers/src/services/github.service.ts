import { Octokit } from "@octokit/rest";
import { prisma } from "@repo/database";
import { redis, CACHE_TTL } from "../config/redis";
import { logger } from "../config/logger";
import { GitHubAPIService } from "./github-api.service";

interface GitHubStats {
  publicRepos: number;
  totalStars: number;
  totalForks: number;
  followers: number;
  following: number;
  totalCommits: number;
  totalPRs: number;
  totalIssues: number;
  totalReviews: number;
  topLanguages: { name: string; percentage: number }[];
  topRepos: { name: string; stars: number; language: string }[];
  score: number;
  activityLevel: "low" | "medium" | "high" | "very-high";
  primaryLanguage: string;
}

interface EfficientGitHubStats {
  publicRepos: number;
  totalStars: number;
  totalForks: number;
  followers: number;
  following: number;
  totalCommits: number;
  totalPRs: number;
  totalIssues: number;
  totalReviews: number;
  topLanguages: { name: string; percentage: number }[];
  topRepos: { name: string; stars: number; language: string }[];
  score: number;
  activityLevel: "low" | "medium" | "high" | "very-high";
  primaryLanguage: string;
}

export class GitHubService {
  private apiManager: GitHubAPIService;

  constructor() {
    this.apiManager = GitHubAPIService.getInstance();
  }

  /**
   * Tiered GitHub stats fetching
   * Essential: 4 API calls | Premium: 8 API calls
   */
  async fetchUserStatsEfficiently(
    username: string,
    useCache = true,
    userId?: string,
    oauthToken?: string,
    tier: "essential" | "premium" = "essential",
    yearsBack: number = 3, // Default to 3 years to limit data fetching
  ): Promise<EfficientGitHubStats & { tier: string }> {
    const cacheKey = `github:efficient:${username}:${tier}:${yearsBack}y`;

    if (useCache) {
      const cached = await redis.get(cacheKey);
      if (cached) {
        logger.debug(`Cache hit for GitHub ${tier} stats: ${username}`);
        return JSON.parse(cached);
      }
    }

    logger.info(`Fetching GitHub ${tier} stats for: ${username}`);
    const startTime = Date.now();

    try {
      if (tier === "premium" && oauthToken) {
        return await this.fetchPremiumStats(
          username,
          oauthToken,
          userId,
          useCache,
          startTime,
          yearsBack,
        );
      } else {
        return await this.fetchEssentialStats(
          username,
          userId,
          useCache,
          startTime,
          yearsBack,
        );
      }
    } catch (error: any) {
      logger.error(
        `Failed to fetch GitHub ${tier} stats for ${username}:`,
        error.message,
      );
      throw error;
    }
  }

  // Essential tier: 4 API calls, basic stats only
  private async fetchEssentialStats(
    username: string,
    userId?: string,
    useCache = true,
    startTime = Date.now(),
    yearsBack: number = 3,
  ): Promise<EfficientGitHubStats & { tier: string }> {
    const octokit = await this.apiManager.getOctokit();

    logger.info(`Fetching essential GitHub stats for: ${username}`);

    // Parallel API calls for efficiency
    const [userProfile, commits, prs, issues, reviews] = await Promise.all([
      this.getUserProfileWithRepos(octokit, username),
      this.getCommitCount(octokit, username, yearsBack),
      this.getPRCount(octokit, username, yearsBack),
      this.getIssueCount(octokit, username, yearsBack),
      this.getReviewCount(octokit, username, yearsBack),
    ]);

    const stats: EfficientGitHubStats & { tier: string } = {
      publicRepos: userProfile.public_repos,
      totalStars: userProfile.totalStars || 0,
      totalForks: userProfile.totalForks || 0,
      followers: userProfile.followers,
      following: userProfile.following,
      totalCommits: commits,
      totalPRs: prs,
      totalIssues: issues,
      totalReviews: reviews,
      topLanguages: [],
      topRepos: [],
      score: this.calculateScore({
        totalCommits: commits,
        totalPRs: prs,
        totalIssues: issues,
        totalReviews: reviews,
        totalStars: userProfile.totalStars || 0,
      }),
      activityLevel: this.determineActivityLevel(commits, prs, issues, reviews),
      primaryLanguage: "Unknown",
      tier: "essential",
    };

    await redis.setex(
      `github:efficient:${username}:essential`,
      CACHE_TTL.GITHUB_USER / 2,
      JSON.stringify(stats),
    );

    const processingTime = Date.now() - startTime;
    logger.info(
      `Fetched GitHub essential stats for ${username} in ${processingTime}ms: ${stats.score} points`,
    );

    return stats;
  }

  // Premium tier: 8 API calls, full analysis with OAuth
  private async fetchPremiumStats(
    username: string,
    oauthToken: string,
    userId?: string,
    useCache = true,
    startTime = Date.now(),
    yearsBack: number = 3,
  ): Promise<EfficientGitHubStats & { tier: string }> {
    const octokit = new Octokit({
      auth: oauthToken,
      request: { timeout: 15000 },
    });

    logger.info(`Fetching premium GitHub stats for: ${username} with OAuth`);

    try {
      // Parallel API calls for efficiency

      // PARALLEL API calls for maximum efficiency
      const [userProfile, commits, prs, issues, reviews] = await Promise.all([
        // 1. Get user profile + repositories (1 API call)
        this.getUserProfileWithRepos(octokit, username),

        // 2-5. Get activity counts using search API (4 API calls)
        this.getCommitCount(octokit, username, yearsBack),
        this.getPRCount(octokit, username, yearsBack),
        this.getIssueCount(octokit, username, yearsBack),
        this.getReviewCount(octokit, username, yearsBack),
      ]);

      // 6. Get languages for top 3 repos only (1-3 API calls)
      const topLanguages = await this.getTopLanguagesEfficiently(
        octokit,
        username,
        userProfile.topRepos.slice(0, 3),
      );

      const stats: EfficientGitHubStats = {
        // Profile data
        publicRepos: userProfile.public_repos,
        totalStars: userProfile.totalStars,
        totalForks: userProfile.totalForks,
        followers: userProfile.followers,
        following: userProfile.following,

        // Activity data
        totalCommits: commits,
        totalPRs: prs,
        totalIssues: issues,
        totalReviews: reviews,

        // Repository data
        topLanguages,
        topRepos: userProfile.topRepos,

        // Calculated fields
        score: this.calculateScore({
          totalCommits: commits,
          totalPRs: prs,
          totalIssues: issues,
          totalReviews: reviews,
          totalStars: userProfile.totalStars,
        }),
        activityLevel: this.determineActivityLevel(
          commits,
          prs,
          issues,
          reviews,
        ),
        primaryLanguage: topLanguages[0]?.name || "Unknown",
      };

      // Cache for 2 hours (frequent updates for active users)
      const cacheKey = `github:efficient:${username}:premium`;
      await redis.setex(
        cacheKey,
        CACHE_TTL.GITHUB_USER / 2,
        JSON.stringify(stats),
      );

      const processingTime = Date.now() - startTime;
      logger.info(
        `Efficiently fetched GitHub stats for ${username} in ${processingTime}ms: ${stats.score} points`,
      );

      return { ...stats, tier: "premium" };
    } catch (error: any) {
      logger.error(
        `Failed to efficiently fetch GitHub stats for ${username}:`,
        error.message,
      );
      throw error;
    }
  }

  private async getUserProfileWithRepos(octokit: Octokit, username: string) {
    const { data: user } = await octokit.rest.users.getByUsername({ username });

    // Get top repositories (sorted by stars) - only first page
    const { data: repos } = await octokit.rest.repos.listForUser({
      username,
      sort: "updated",
      per_page: 30, // Only get top 30 repos
      page: 1,
    });

    const totalStars = repos.reduce(
      (sum, repo) => sum + repo.stargazers_count,
      0,
    );
    const totalForks = repos.reduce((sum, repo) => sum + repo.forks_count, 0);

    const topRepos = repos
      .filter((repo) => repo.stargazers_count > 0)
      .sort((a, b) => b.stargazers_count - a.stargazers_count)
      .slice(0, 10)
      .map((repo) => ({
        name: repo.name,
        stars: repo.stargazers_count,
        language: repo.language || "Unknown",
      }));

    return {
      ...user,
      totalStars,
      totalForks,
      topRepos,
    };
  }

  private async getCommitCount(
    octokit: Octokit,
    username: string,
    yearsBack: number = 3, // Default to 3 years to limit data fetching
  ): Promise<number> {
    try {
      // Calculate date range (default: last 3 years)
      const sinceDate = new Date();
      sinceDate.setFullYear(sinceDate.getFullYear() - yearsBack);
      const sinceDateStr = sinceDate.toISOString().split("T")[0]; // YYYY-MM-DD format

      const { data } = await octokit.rest.search.commits({
        q: `author:${username} committer-date:>=${sinceDateStr}`,
        per_page: 1,
      });
      logger.debug(
        `Commit count for ${username} (last ${yearsBack} years): ${data.total_count}`,
      );
      return data.total_count;
    } catch (error: any) {
      if (error.status === 403) {
        logger.warn(`⚠️ Rate limited while fetching commits for ${username}`);
        throw new Error("RATE_LIMITED");
      }
      logger.warn(`Could not fetch commit count for ${username}:`, error);
      return 0;
    }
  }

  private async getPRCount(
    octokit: Octokit,
    username: string,
    yearsBack: number = 3, // Default to 3 years to limit data fetching
  ): Promise<number> {
    try {
      // Calculate date range (default: last 3 years)
      const sinceDate = new Date();
      sinceDate.setFullYear(sinceDate.getFullYear() - yearsBack);
      const sinceDateStr = sinceDate.toISOString().split("T")[0]; // YYYY-MM-DD format

      const { data } = await octokit.rest.search.issuesAndPullRequests({
        q: `author:${username} type:pr created:>=${sinceDateStr}`,
        per_page: 1,
      });
      return data.total_count;
    } catch (error) {
      logger.warn(`Could not fetch PR count for ${username}:`, error);
      return 0;
    }
  }

  private async getIssueCount(
    octokit: Octokit,
    username: string,
    yearsBack: number = 3, // Default to 3 years to limit data fetching
  ): Promise<number> {
    try {
      // Calculate date range (default: last 3 years)
      const sinceDate = new Date();
      sinceDate.setFullYear(sinceDate.getFullYear() - yearsBack);
      const sinceDateStr = sinceDate.toISOString().split("T")[0]; // YYYY-MM-DD format

      const { data } = await octokit.rest.search.issuesAndPullRequests({
        q: `author:${username} type:issue created:>=${sinceDateStr}`,
        per_page: 1,
      });
      return data.total_count;
    } catch (error) {
      logger.warn(`Could not fetch issue count for ${username}:`, error);
      return 0;
    }
  }

  private async getReviewCount(
    octokit: Octokit,
    username: string,
    yearsBack: number = 3, // Default to 3 years to limit data fetching
  ): Promise<number> {
    try {
      // Calculate date range (default: last 3 years)
      const sinceDate = new Date();
      sinceDate.setFullYear(sinceDate.getFullYear() - yearsBack);
      const sinceDateStr = sinceDate.toISOString().split("T")[0]; // YYYY-MM-DD format

      const { data } = await octokit.rest.search.issuesAndPullRequests({
        q: `reviewed-by:${username} type:pr updated:>=${sinceDateStr}`,
        per_page: 1,
      });
      return data.total_count;
    } catch (error) {
      logger.warn(`Could not fetch review count for ${username}:`, error);
      return 0;
    }
  }

  private async getTopLanguagesEfficiently(
    octokit: Octokit,
    username: string,
    topRepos: any[],
  ): Promise<{ name: string; percentage: number }[]> {
    const languageBytes: { [key: string]: number } = {};
    let totalBytes = 0;

    // Only check top 3 repositories to minimize API calls
    for (const repo of topRepos) {
      try {
        // Add delay to prevent abuse detection
        await this.sleep(500); // 500ms delay between requests

        const { data: languages } = await octokit.rest.repos.listLanguages({
          owner: username,
          repo: repo.name,
        });

        for (const [lang, bytes] of Object.entries(languages)) {
          languageBytes[lang] = (languageBytes[lang] || 0) + (bytes as number);
          totalBytes += bytes as number;
        }
      } catch (error) {
        // Skip repos we can't access
        continue;
      }
    }

    if (totalBytes === 0) {
      return [];
    }

    return Object.entries(languageBytes)
      .map(([name, bytes]) => ({
        name,
        percentage: Math.round((bytes / totalBytes) * 100),
      }))
      .sort((a, b) => b.percentage - a.percentage)
      .slice(0, 5);
  }

  private calculateScore(stats: {
    totalCommits: number;
    totalPRs: number;
    totalIssues: number;
    totalReviews: number;
    totalStars: number;
  }): number {
    let score = 0;

    // Commits: 1pt each
    score += stats.totalCommits * 1;

    // PRs: 5pts each (average between internal/external)
    score += stats.totalPRs * 5;

    // Issues: 2pts each
    score += stats.totalIssues * 2;

    // Reviews: 3pts each
    score += stats.totalReviews * 3;

    // Stars: 2pts each
    score += stats.totalStars * 2;

    return score;
  }

  private determineActivityLevel(
    commits: number,
    prs: number,
    issues: number,
    reviews: number,
  ): "low" | "medium" | "high" | "very-high" {
    const totalActivity = commits + prs * 3 + issues * 2 + reviews * 2;

    if (totalActivity >= 1000) return "very-high";
    if (totalActivity >= 500) return "high";
    if (totalActivity >= 100) return "medium";
    return "low";
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async saveStats(
    userId: string,
    username: string,
    stats: EfficientGitHubStats,
  ): Promise<void> {
    try {
      // First check if user exists
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true },
      });

      if (!user) {
        logger.warn(
          `⚠️ User ${userId} not found in database, skipping profile save`,
        );
        return;
      }

      await prisma.developerProfile.upsert({
        where: { userId },
        create: {
          userId,
          githubStats: stats as any,
          githubScore: stats.score,
          githubAnalyzedAt: new Date(),
        },
        update: {
          githubStats: stats as any,
          githubScore: stats.score,
          githubAnalyzedAt: new Date(),
        },
      });

      logger.info(
        `Saved efficient GitHub stats for user ${userId}: ${stats.score} points`,
      );
    } catch (error: any) {
      logger.error(
        `Failed to save GitHub stats for user ${userId}:`,
        error.message,
      );
      throw error;
    }
  }
}
