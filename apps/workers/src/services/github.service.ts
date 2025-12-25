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
  recentActivities?: any[]; // Premium only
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
  recentActivities?: any[]; // Premium only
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
      const [userProfile, commitsData, prsData, issuesData, reviews] =
        await Promise.all([
          // 1. Get user profile + repositories (1 API call)
          this.getUserProfileWithRepos(octokit, username),

          // 2-5. Get activity counts + recent items using search API (4 API calls - SAME AS BEFORE)
          this.getCommitCountAndRecent(octokit, username, yearsBack),
          this.getPRCountAndRecent(octokit, username, yearsBack),
          this.getIssueCountAndRecent(octokit, username, yearsBack),
          this.getReviewCount(octokit, username, yearsBack), // Keep existing for now
        ]);

      // 6. Get languages for top 3 repos only (1-3 API calls)
      const topLanguages = await this.getTopLanguagesEfficiently(
        octokit,
        username,
        userProfile.topRepos.slice(0, 3),
      );

      // Combine all recent activities and sort by timestamp
      const allRecentActivities = [
        ...commitsData.recent,
        ...prsData.recent,
        ...issuesData.recent,
      ]
        .sort(
          (a, b) =>
            new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
        )
        .slice(0, 10); // Keep top 10 most recent

      const stats: EfficientGitHubStats = {
        // Profile data
        publicRepos: userProfile.public_repos,
        totalStars: userProfile.totalStars,
        totalForks: userProfile.totalForks,
        followers: userProfile.followers,
        following: userProfile.following,

        // Activity data
        totalCommits: commitsData.count,
        totalPRs: prsData.count,
        totalIssues: issuesData.count,
        totalReviews: reviews,

        // Repository data
        topLanguages,
        topRepos: userProfile.topRepos,

        // NEW: Recent activities (premium only)
        recentActivities: allRecentActivities,

        // Calculated fields
        score: this.calculateScore({
          totalCommits: commitsData.count,
          totalPRs: prsData.count,
          totalIssues: issuesData.count,
          totalReviews: reviews,
          totalStars: userProfile.totalStars,
        }),
        activityLevel: this.determineActivityLevel(
          commitsData.count,
          prsData.count,
          issuesData.count,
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

  // Enhanced method for premium users - gets count + recent activities (SAME API CALL)
  private async getCommitCountAndRecent(
    octokit: Octokit,
    username: string,
    yearsBack: number = 3,
  ): Promise<{ count: number; recent: any[] }> {
    try {
      const sinceDate = new Date();
      sinceDate.setFullYear(sinceDate.getFullYear() - yearsBack);
      const sinceDateStr = sinceDate.toISOString().split("T")[0];

      const { data } = await octokit.rest.search.commits({
        q: `author:${username} committer-date:>=${sinceDateStr}`,
        per_page: 10, // Get recent items + total count (SAME API CALL)
        sort: "committer-date",
        order: "desc",
      });

      const recentCommits =
        data.items?.map((item) => ({
          id: item.sha,
          type: "commit",
          title: item.commit.message.split("\n")[0].substring(0, 100),
          description: `Committed to ${item.repository?.name || "repository"}`,
          timestamp: new Date(item.commit.committer.date),
          url: item.html_url,
          repository: item.repository?.name,
          score: 2, // Points for commit
        })) || [];

      logger.debug(
        `Commit count + recent for ${username}: ${data.total_count} total, ${recentCommits.length} recent`,
      );

      return {
        count: data.total_count,
        recent: recentCommits,
      };
    } catch (error: any) {
      if (error.status === 403) {
        logger.warn(`⚠️ Rate limited while fetching commits for ${username}`);
        throw new Error("RATE_LIMITED");
      }
      logger.warn(
        `Could not fetch commit count and recent for ${username}:`,
        error,
      );
      return { count: 0, recent: [] };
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

  // Enhanced method for premium users - gets count + recent PRs (SAME API CALL)
  private async getPRCountAndRecent(
    octokit: Octokit,
    username: string,
    yearsBack: number = 3,
  ): Promise<{ count: number; recent: any[] }> {
    try {
      const sinceDate = new Date();
      sinceDate.setFullYear(sinceDate.getFullYear() - yearsBack);
      const sinceDateStr = sinceDate.toISOString().split("T")[0];

      const { data } = await octokit.rest.search.issuesAndPullRequests({
        q: `author:${username} type:pr created:>=${sinceDateStr}`,
        per_page: 10, // Get recent items + total count (SAME API CALL)
        sort: "created",
        order: "desc",
      });

      const recentPRs =
        data.items?.map((item) => ({
          id: `pr-${item.id}`,
          type: "pr",
          title: item.title.substring(0, 100),
          description: `Pull request in ${item.repository_url?.split("/").pop() || "repository"}`,
          timestamp: new Date(item.created_at),
          url: item.html_url,
          repository: item.repository_url?.split("/").pop(),
          state: item.state,
          score: 5, // Points for PR
        })) || [];

      return {
        count: data.total_count,
        recent: recentPRs,
      };
    } catch (error) {
      logger.warn(
        `Could not fetch PR count and recent for ${username}:`,
        error,
      );
      return { count: 0, recent: [] };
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

  // Enhanced method for premium users - gets count + recent issues (SAME API CALL)
  private async getIssueCountAndRecent(
    octokit: Octokit,
    username: string,
    yearsBack: number = 3,
  ): Promise<{ count: number; recent: any[] }> {
    try {
      const sinceDate = new Date();
      sinceDate.setFullYear(sinceDate.getFullYear() - yearsBack);
      const sinceDateStr = sinceDate.toISOString().split("T")[0];

      const { data } = await octokit.rest.search.issuesAndPullRequests({
        q: `author:${username} type:issue created:>=${sinceDateStr}`,
        per_page: 8, // Get recent items + total count (SAME API CALL)
        sort: "created",
        order: "desc",
      });

      const recentIssues =
        data.items?.map((item) => ({
          id: `issue-${item.id}`,
          type: "issue",
          title: item.title.substring(0, 100),
          description: `Issue in ${item.repository_url?.split("/").pop() || "repository"}`,
          timestamp: new Date(item.created_at),
          url: item.html_url,
          repository: item.repository_url?.split("/").pop(),
          state: item.state,
          score: 3, // Points for issue
        })) || [];

      return {
        count: data.total_count,
        recent: recentIssues,
      };
    } catch (error) {
      logger.warn(
        `Could not fetch issue count and recent for ${username}:`,
        error,
      );
      return { count: 0, recent: [] };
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
