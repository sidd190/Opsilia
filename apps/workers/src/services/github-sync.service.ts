import { Injectable, Inject } from "@nestjs/common";
import { Octokit } from "@octokit/rest";
import { graphql } from "@octokit/graphql";
import { PrismaService } from "../database/prisma.service";
import { RedisService } from "@repo/redis";
import { Logger } from "@nestjs/common";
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
  recentActivities?: any[];
}

interface EfficientGitHubStats extends GitHubStats {
  tier: string;
}

/**
 * NestJS-compatible GitHub sync service with dependency injection
 * Migrated from legacy GitHubService
 */
@Injectable()
export class GitHubSyncService {
  private readonly logger = new Logger(GitHubSyncService.name);
  private readonly CACHE_TTL = 3600; // 1 hour

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(RedisService) private readonly redis: RedisService,
    @Inject(GitHubAPIService) private readonly apiManager: GitHubAPIService,
  ) {}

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
    yearsBack: number = 3,
  ): Promise<EfficientGitHubStats> {
    const cacheKey = `github:efficient:${username}:${tier}:${yearsBack}y`;

    if (useCache) {
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        this.logger.debug(`Cache hit for GitHub ${tier} stats: ${username}`);
        return JSON.parse(cached);
      }
    }

    this.logger.log(`Fetching GitHub ${tier} stats for: ${username}`);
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
      this.logger.error(
        `Failed to fetch GitHub ${tier} stats for ${username}:`,
        error.message,
      );
      throw error;
    }
  }

  /**
   * Save GitHub stats to database
   */
  async saveStats(
    userId: string,
    username: string,
    stats: GitHubStats,
  ): Promise<void> {
    try {
      await this.prisma.developerProfile.upsert({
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

      this.logger.log(
        `Saved GitHub stats for user ${userId}: ${stats.score} points`,
      );
    } catch (error: any) {
      // Foreign key constraint will fail if user doesn't exist
      if (error.code === "P2003") {
        this.logger.warn(
          `User ${userId} not found, skipping GitHub stats save`,
        );
        return;
      }

      this.logger.error(
        `Failed to save GitHub stats for user ${userId}:`,
        error.message,
      );
      throw error;
    }
  }

  private async fetchEssentialStats(
    username: string,
    userId?: string,
    useCache: boolean = true,
    startTime: number = Date.now(),
    yearsBack: number = 3,
  ): Promise<EfficientGitHubStats> {
    const octokit = await this.apiManager.getOctokit();

    this.logger.log(`Fetching essential GitHub stats for: ${username}`);

    const [userProfile, commits, prs, issues, reviews] = await Promise.all([
      this.getUserProfileWithRepos(octokit, username),
      this.getCommitCount(octokit, username, yearsBack),
      this.getPRCount(octokit, username, yearsBack),
      this.getIssueCount(octokit, username, yearsBack),
      this.getReviewCount(octokit, username, yearsBack),
    ]);

    const stats: EfficientGitHubStats = {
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

    await this.redis.setex(
      `github:efficient:${username}:essential`,
      this.CACHE_TTL / 2,
      JSON.stringify(stats),
    );

    const processingTime = Date.now() - startTime;
    this.logger.log(
      `Fetched GitHub essential stats for ${username} in ${processingTime}ms: ${stats.score} points`,
    );

    return stats;
  }

  private async fetchPremiumStats(
    username: string,
    oauthToken: string,
    userId?: string,
    useCache: boolean = true,
    startTime: number = Date.now(),
    yearsBack: number = 3,
  ): Promise<EfficientGitHubStats> {
    const octokit = new Octokit({
      auth: oauthToken,
      request: { timeout: 15000 },
    });

    this.logger.log(
      `Fetching premium GitHub stats for: ${username} with OAuth`,
    );

    try {
      const [userProfile, commitsData, prsData, issuesData, reviews] =
        await Promise.all([
          this.getUserProfileWithRepos(octokit, username),
          this.getCommitCountAndRecent(octokit, username, yearsBack),
          this.getPRCountAndRecent(octokit, username, yearsBack),
          this.getIssueCountAndRecent(octokit, username, yearsBack),
          this.getReviewCount(octokit, username, yearsBack),
        ]);

      const topLanguages = await this.getTopLanguagesEfficiently(
        octokit,
        username,
        userProfile.topRepos.slice(0, 3),
      );

      const allRecentActivities = [
        ...commitsData.recent,
        ...prsData.recent,
        ...issuesData.recent,
      ]
        .sort(
          (a, b) =>
            new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
        )
        .slice(0, 10);

      const stats: EfficientGitHubStats = {
        publicRepos: userProfile.public_repos,
        totalStars: userProfile.totalStars,
        totalForks: userProfile.totalForks,
        followers: userProfile.followers,
        following: userProfile.following,
        totalCommits: commitsData.count,
        totalPRs: prsData.count,
        totalIssues: issuesData.count,
        totalReviews: reviews,
        topLanguages,
        topRepos: userProfile.topRepos,
        recentActivities: allRecentActivities,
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
        tier: "premium",
      };

      const cacheKey = `github:efficient:${username}:premium`;
      await this.redis.setex(
        cacheKey,
        this.CACHE_TTL / 2,
        JSON.stringify(stats),
      );

      const processingTime = Date.now() - startTime;
      this.logger.log(
        `Efficiently fetched GitHub stats for ${username} in ${processingTime}ms: ${stats.score} points`,
      );

      return stats;
    } catch (error: any) {
      this.logger.error(
        `Failed to efficiently fetch GitHub stats for ${username}:`,
        error.message,
      );
      throw error;
    }
  }

  private async getUserProfileWithRepos(octokit: Octokit, username: string) {
    const { data: user } = await octokit.rest.users.getByUsername({ username });

    const { data: repos } = await octokit.rest.repos.listForUser({
      username,
      sort: "updated",
      per_page: 30,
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
    yearsBack: number = 3,
  ): Promise<number> {
    try {
      const sinceDate = new Date();
      sinceDate.setFullYear(sinceDate.getFullYear() - yearsBack);
      const sinceDateStr = sinceDate.toISOString().split("T")[0];

      const { data } = await octokit.rest.search.commits({
        q: `author:${username} committer-date:>=${sinceDateStr}`,
        per_page: 1,
      });

      this.logger.debug(
        `Commit count for ${username} (last ${yearsBack} years): ${data.total_count}`,
      );
      return data.total_count;
    } catch (error: any) {
      if (error.status === 403) {
        this.logger.warn(
          `⚠️ Rate limited while fetching commits for ${username}`,
        );
        throw new Error("RATE_LIMITED");
      }
      this.logger.warn(`Could not fetch commit count for ${username}:`, error);
      return 0;
    }
  }

  private async getCommitCountAndRecent(
    octokit: Octokit,
    username: string,
    yearsBack: number = 3,
  ) {
    try {
      const sinceDate = new Date();
      sinceDate.setFullYear(sinceDate.getFullYear() - yearsBack);
      const sinceDateStr = sinceDate.toISOString().split("T")[0];

      const { data } = await octokit.rest.search.commits({
        q: `author:${username} committer-date:>=${sinceDateStr}`,
        per_page: 10,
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
          score: 2,
        })) || [];

      this.logger.debug(
        `Commit count + recent for ${username}: ${data.total_count} total, ${recentCommits.length} recent`,
      );

      return {
        count: data.total_count,
        recent: recentCommits,
      };
    } catch (error: any) {
      if (error.status === 403) {
        this.logger.warn(
          `⚠️ Rate limited while fetching commits for ${username}`,
        );
        throw new Error("RATE_LIMITED");
      }
      this.logger.warn(
        `Could not fetch commit count and recent for ${username}:`,
        error,
      );
      return { count: 0, recent: [] };
    }
  }

  private async getPRCount(
    octokit: Octokit,
    username: string,
    yearsBack: number = 3,
  ): Promise<number> {
    try {
      const sinceDate = new Date();
      sinceDate.setFullYear(sinceDate.getFullYear() - yearsBack);
      const sinceDateStr = sinceDate.toISOString().split("T")[0];

      const { data } = await octokit.rest.search.issuesAndPullRequests({
        q: `author:${username} type:pr created:>=${sinceDateStr}`,
        per_page: 1,
      });

      return data.total_count;
    } catch (error: any) {
      this.logger.warn(`Could not fetch PR count for ${username}:`, error);
      return 0;
    }
  }

  private async getPRCountAndRecent(
    octokit: Octokit,
    username: string,
    yearsBack: number = 3,
  ) {
    try {
      const sinceDate = new Date();
      sinceDate.setFullYear(sinceDate.getFullYear() - yearsBack);
      const sinceDateStr = sinceDate.toISOString().split("T")[0];

      const { data } = await octokit.rest.search.issuesAndPullRequests({
        q: `author:${username} type:pr created:>=${sinceDateStr}`,
        per_page: 10,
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
          score: 5,
        })) || [];

      return {
        count: data.total_count,
        recent: recentPRs,
      };
    } catch (error: any) {
      this.logger.warn(
        `Could not fetch PR count and recent for ${username}:`,
        error,
      );
      return { count: 0, recent: [] };
    }
  }

  private async getIssueCount(
    octokit: Octokit,
    username: string,
    yearsBack: number = 3,
  ): Promise<number> {
    try {
      const sinceDate = new Date();
      sinceDate.setFullYear(sinceDate.getFullYear() - yearsBack);
      const sinceDateStr = sinceDate.toISOString().split("T")[0];

      const { data } = await octokit.rest.search.issuesAndPullRequests({
        q: `author:${username} type:issue created:>=${sinceDateStr}`,
        per_page: 1,
      });

      return data.total_count;
    } catch (error: any) {
      this.logger.warn(`Could not fetch issue count for ${username}:`, error);
      return 0;
    }
  }

  private async getIssueCountAndRecent(
    octokit: Octokit,
    username: string,
    yearsBack: number = 3,
  ) {
    try {
      const sinceDate = new Date();
      sinceDate.setFullYear(sinceDate.getFullYear() - yearsBack);
      const sinceDateStr = sinceDate.toISOString().split("T")[0];

      const { data } = await octokit.rest.search.issuesAndPullRequests({
        q: `author:${username} type:issue created:>=${sinceDateStr}`,
        per_page: 8,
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
          score: 3,
        })) || [];

      return {
        count: data.total_count,
        recent: recentIssues,
      };
    } catch (error: any) {
      this.logger.warn(
        `Could not fetch issue count and recent for ${username}:`,
        error,
      );
      return { count: 0, recent: [] };
    }
  }

  private async getReviewCount(
    octokit: Octokit,
    username: string,
    yearsBack: number = 3,
  ): Promise<number> {
    try {
      const sinceDate = new Date();
      sinceDate.setFullYear(sinceDate.getFullYear() - yearsBack);
      const sinceDateStr = sinceDate.toISOString().split("T")[0];

      const { data } = await octokit.rest.search.issuesAndPullRequests({
        q: `reviewed-by:${username} type:pr updated:>=${sinceDateStr}`,
        per_page: 1,
      });

      return data.total_count;
    } catch (error: any) {
      this.logger.warn(`Could not fetch review count for ${username}:`, error);
      return 0;
    }
  }

  private async getTopLanguagesEfficiently(
    octokit: Octokit,
    username: string,
    topRepos: { name: string; stars: number; language: string }[],
  ) {
    const languageBytes: Record<string, number> = {};
    let totalBytes = 0;

    for (const repo of topRepos) {
      try {
        await this.sleep(500);
        const { data: languages } = await octokit.rest.repos.listLanguages({
          owner: username,
          repo: repo.name,
        });

        for (const [lang, bytes] of Object.entries(languages)) {
          languageBytes[lang] = (languageBytes[lang] || 0) + bytes;
          totalBytes += bytes;
        }
      } catch (error) {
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
    score += stats.totalCommits * 1;
    score += stats.totalPRs * 5;
    score += stats.totalIssues * 2;
    score += stats.totalReviews * 3;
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

  /**
   * Fetch GitHub contribution calendar using GraphQL API
   * Returns all-time contribution data + organization contributions
   */
  async fetchContributionCalendar(
    username: string,
    oauthToken: string,
  ): Promise<{
    totalContributions: number;
    data: Array<{ date: string; count: number; level: number }>;
    streaks: { current: number; longest: number };
    accountCreatedAt: string;
    years: number[];
    organizations: Array<{
      name: string;
      avatarUrl: string;
      url: string;
      totalContributions: number;
      repositories: Array<{
        name: string;
        url: string;
        contributions: number;
      }>;
    }>;
  } | null> {
    try {
      this.logger.log(
        `Fetching all-time GitHub contribution calendar for ${username}`,
      );

      const graphqlWithAuth = graphql.defaults({
        headers: {
          authorization: `token ${oauthToken}`,
        },
      });

      // First, get account creation date
      const userResponse: any = await graphqlWithAuth(
        `
        query($username: String!) {
          user(login: $username) {
            createdAt
          }
        }
      `,
        { username },
      );

      const accountCreatedAt = userResponse.user?.createdAt;
      if (!accountCreatedAt) {
        this.logger.warn(
          `Could not fetch account creation date for ${username}`,
        );
        return null;
      }

      const creationYear = new Date(accountCreatedAt).getFullYear();
      const currentYear = new Date().getFullYear();

      this.logger.log(
        `Account created in ${creationYear}, fetching contributions from ${creationYear} to ${currentYear}`,
      );

      // Fetch contributions for all years since account creation
      const allDailyData: Array<{
        date: string;
        count: number;
        level: number;
      }> = [];
      let totalContributions = 0;
      const years: number[] = [];
      const allRepoContributions: Array<{
        repository: {
          name: string;
          url: string;
          owner: {
            login: string;
            avatarUrl: string;
            __typename: string;
          };
        };
        contributions: { totalCount: number };
        type: "commit" | "pr" | "issue" | "review";
      }> = [];

      for (let year = creationYear; year <= currentYear; year++) {
        years.push(year);

        const fromDate = new Date(year, 0, 1).toISOString();
        const toDate = new Date(year, 11, 31, 23, 59, 59).toISOString();

        try {
          const response: any = await graphqlWithAuth(
            `
            query($username: String!, $from: DateTime!, $to: DateTime!) {
              user(login: $username) {
                contributionsCollection(from: $from, to: $to) {
                  contributionCalendar {
                    totalContributions
                    weeks {
                      contributionDays {
                        contributionCount
                        date
                      }
                    }
                  }
                  commitContributionsByRepository(maxRepositories: 100) {
                    repository {
                      name
                      url
                      owner {
                        login
                        avatarUrl
                        __typename
                      }
                    }
                    contributions {
                      totalCount
                    }
                  }
                  pullRequestContributionsByRepository(maxRepositories: 100) {
                    repository {
                      name
                      url
                      owner {
                        login
                        avatarUrl
                        __typename
                      }
                    }
                    contributions {
                      totalCount
                    }
                  }
                  issueContributionsByRepository(maxRepositories: 100) {
                    repository {
                      name
                      url
                      owner {
                        login
                        avatarUrl
                        __typename
                      }
                    }
                    contributions {
                      totalCount
                    }
                  }
                  pullRequestReviewContributionsByRepository(maxRepositories: 100) {
                    repository {
                      name
                      url
                      owner {
                        login
                        avatarUrl
                        __typename
                      }
                    }
                    contributions {
                      totalCount
                    }
                  }
                }
              }
            }
          `,
            {
              username,
              from: fromDate,
              to: toDate,
            },
          );

          const calendar =
            response.user?.contributionsCollection?.contributionCalendar;
          const commitContributions =
            response.user?.contributionsCollection
              ?.commitContributionsByRepository || [];
          const prContributions =
            response.user?.contributionsCollection
              ?.pullRequestContributionsByRepository || [];
          const issueContributions =
            response.user?.contributionsCollection
              ?.issueContributionsByRepository || [];
          const reviewContributions =
            response.user?.contributionsCollection
              ?.pullRequestReviewContributionsByRepository || [];

          if (calendar) {
            totalContributions += calendar.totalContributions;

            // Flatten weeks into daily data
            for (const week of calendar.weeks) {
              for (const day of week.contributionDays) {
                const level = this.getContributionLevel(day.contributionCount);
                allDailyData.push({
                  date: day.date,
                  count: day.contributionCount,
                  level,
                });
              }
            }
          }

          // Collect all repository contributions with type tags
          allRepoContributions.push(
            ...commitContributions.map((c: any) => ({
              ...c,
              type: "commit" as const,
            })),
            ...prContributions.map((c: any) => ({ ...c, type: "pr" as const })),
            ...issueContributions.map((c: any) => ({
              ...c,
              type: "issue" as const,
            })),
            ...reviewContributions.map((c: any) => ({
              ...c,
              type: "review" as const,
            })),
          );

          // Small delay to avoid rate limiting
          if (year < currentYear) {
            await this.sleep(500);
          }
        } catch (error: any) {
          this.logger.warn(
            `Failed to fetch contributions for year ${year}: ${error.message}`,
          );
          // Continue with other years
        }
      }

      // Calculate streaks from all data
      const streaks = this.calculateStreaks(allDailyData);

      // Process organization contributions
      const organizations = this.processOrganizationContributions(
        username,
        allRepoContributions,
      );

      this.logger.log(
        `Fetched ${allDailyData.length} days of contributions for ${username}: ${totalContributions} total, current streak: ${streaks.current}, longest: ${streaks.longest}, ${organizations.length} organizations`,
      );

      return {
        totalContributions,
        data: allDailyData,
        streaks,
        accountCreatedAt,
        years,
        organizations,
      };
    } catch (error: any) {
      this.logger.error(
        `Failed to fetch contribution calendar for ${username}:`,
        error.message,
      );
      return null;
    }
  }

  /**
   * Calculate contribution level (0-4) based on count
   * Matches GitHub's heatmap levels
   */
  private getContributionLevel(count: number): number {
    if (count === 0) return 0;
    if (count <= 3) return 1;
    if (count <= 6) return 2;
    if (count <= 9) return 3;
    return 4;
  }

  /**
   * Calculate current and longest streaks from contribution data
   */
  private calculateStreaks(data: Array<{ date: string; count: number }>): {
    current: number;
    longest: number;
  } {
    if (data.length === 0) {
      return { current: 0, longest: 0 };
    }

    // Get dates with contributions
    const contributionDates = new Set(
      data.filter((d) => d.count > 0).map((d) => d.date),
    );

    // Calculate current streak (from today backwards)
    let currentStreak = 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let checkDate = new Date(today);
    while (true) {
      const dateStr = checkDate.toISOString().split("T")[0];
      if (contributionDates.has(dateStr)) {
        currentStreak++;
      } else if (checkDate < today) {
        // Break if we hit a day without contributions (unless it's today)
        break;
      }

      checkDate.setDate(checkDate.getDate() - 1);

      // Safety limit
      if (currentStreak > 365) break;
    }

    // Calculate longest streak
    const sortedDates = Array.from(contributionDates).sort();
    let longestStreak = 0;
    let tempStreak = 1;

    for (let i = 1; i < sortedDates.length; i++) {
      const prevDate = new Date(sortedDates[i - 1]);
      const currDate = new Date(sortedDates[i]);
      const dayDiff =
        (currDate.getTime() - prevDate.getTime()) / (1000 * 60 * 60 * 24);

      if (dayDiff === 1) {
        tempStreak++;
      } else {
        longestStreak = Math.max(longestStreak, tempStreak);
        tempStreak = 1;
      }
    }
    longestStreak = Math.max(longestStreak, tempStreak);

    return {
      current: currentStreak,
      longest: longestStreak,
    };
  }

  /**
   * Process repository contributions and group by organization
   * Filters out user's own repositories and groups by external organizations
   * Merges all contribution types (commits, PRs, issues, reviews) per repository
   */
  private processOrganizationContributions(
    username: string,
    repoContributions: Array<{
      repository: {
        name: string;
        url: string;
        owner: {
          login: string;
          avatarUrl: string;
          __typename: string;
        };
      };
      contributions: { totalCount: number };
      type?: "commit" | "pr" | "issue" | "review";
    }>,
  ): Array<{
    name: string;
    avatarUrl: string;
    url: string;
    totalContributions: number;
    repositories: Array<{
      name: string;
      url: string;
      contributions: number;
      breakdown?: {
        commits: number;
        prs: number;
        issues: number;
        reviews: number;
      };
    }>;
  }> {
    // Filter: Only external organizations (not user's own repos, only organizations)
    const externalOrgContributions = repoContributions.filter(
      (contrib) =>
        contrib.repository.owner.login.toLowerCase() !==
          username.toLowerCase() &&
        contrib.repository.owner.__typename === "Organization",
    );

    // Group by organization
    const orgMap = new Map<
      string,
      {
        name: string;
        avatarUrl: string;
        url: string;
        totalContributions: number;
        repositories: Map<
          string,
          {
            name: string;
            url: string;
            contributions: number;
            breakdown: {
              commits: number;
              prs: number;
              issues: number;
              reviews: number;
            };
          }
        >;
      }
    >();

    for (const contrib of externalOrgContributions) {
      const orgLogin = contrib.repository.owner.login;
      const repoUrl = contrib.repository.url;

      if (!orgMap.has(orgLogin)) {
        orgMap.set(orgLogin, {
          name: orgLogin,
          avatarUrl: contrib.repository.owner.avatarUrl,
          url: `https://github.com/${orgLogin}`,
          totalContributions: 0,
          repositories: new Map(),
        });
      }

      const org = orgMap.get(orgLogin)!;

      // Merge contributions for the same repository (from different contribution types)
      if (!org.repositories.has(repoUrl)) {
        org.repositories.set(repoUrl, {
          name: contrib.repository.name,
          url: repoUrl,
          contributions: 0,
          breakdown: {
            commits: 0,
            prs: 0,
            issues: 0,
            reviews: 0,
          },
        });
      }

      const repo = org.repositories.get(repoUrl)!;
      const count = contrib.contributions.totalCount;

      // Add to breakdown based on type
      if (contrib.type === "commit") {
        repo.breakdown.commits += count;
      } else if (contrib.type === "pr") {
        repo.breakdown.prs += count;
      } else if (contrib.type === "issue") {
        repo.breakdown.issues += count;
      } else if (contrib.type === "review") {
        repo.breakdown.reviews += count;
      }

      repo.contributions += count;
      org.totalContributions += count;
    }

    // Convert to array and sort by total contributions
    const organizations = Array.from(orgMap.values())
      .map((org) => ({
        name: org.name,
        avatarUrl: org.avatarUrl,
        url: org.url,
        totalContributions: org.totalContributions,
        repositories: Array.from(org.repositories.values()),
      }))
      .sort((a, b) => b.totalContributions - a.totalContributions);

    // Sort repositories within each organization by contribution count
    for (const org of organizations) {
      org.repositories.sort((a, b) => b.contributions - a.contributions);
    }

    return organizations;
  }
}
