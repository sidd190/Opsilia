import { Injectable, Inject, Logger } from "@nestjs/common";
import axios from "axios";
import { PrismaService } from "../database/prisma.service";
import { RedisService } from "@repo/redis";
import { ActivityTrackerService } from "./activity-tracker";

interface LeetCodeStats {
  username: string;
  realName?: string;
  avatar?: string;
  ranking: number;
  totalSolved: number;
  easySolved: number;
  mediumSolved: number;
  hardSolved: number;
  totalQuestions: number;
  easyQuestions: number;
  mediumQuestions: number;
  hardQuestions: number;
  acceptanceRate: number;
  contestRating?: number;
  contestRanking?: number;
  contestAttended?: number;
  recentSubmissions: any[];
  badges: any[];
  skillStats: any[];
}

/**
 * NestJS-compatible LeetCode sync service with dependency injection
 * Migrated from legacy LeetCodeService
 */
@Injectable()
export class LeetCodeSyncService {
  private readonly logger = new Logger(LeetCodeSyncService.name);
  private readonly baseUrl = "https://leetcode.com/graphql";
  private readonly CACHE_TTL = 3600; // 1 hour

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(RedisService) private readonly redis: RedisService,
    @Inject(ActivityTrackerService)
    private readonly activityTracker: ActivityTrackerService,
  ) {}

  async fetchUserStats(
    username: string,
    useCache = true,
    userId?: string,
    tier: "essential" | "premium" = "essential",
  ): Promise<LeetCodeStats & { tier: string }> {
    const cacheKey = `leetcode:stats:${username}:${tier}`;

    if (useCache) {
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        this.logger.debug(`Cache hit for LeetCode ${tier} stats: ${username}`);
        return JSON.parse(cached);
      }
    }

    this.logger.log(`Fetching LeetCode ${tier} stats for: ${username}`);

    try {
      if (tier === "premium") {
        return await this.fetchPremiumStats(username, userId, useCache);
      } else {
        return await this.fetchEssentialStats(username, userId, useCache);
      }
    } catch (error: any) {
      this.logger.error(
        `Failed to fetch LeetCode ${tier} stats for ${username}:`,
        error.message,
      );
      throw error;
    }
  }

  private async fetchEssentialStats(
    username: string,
    userId?: string,
    useCache = true,
  ): Promise<LeetCodeStats & { tier: string }> {
    this.logger.log(`Fetching essential LeetCode stats for: ${username}`);

    const [profile, problemStats] = await Promise.all([
      this.fetchProfile(username),
      this.fetchProblemStats(username),
    ]);

    const stats: LeetCodeStats & { tier: string } = {
      username,
      realName: profile.realName,
      avatar: profile.avatar,
      ranking: profile.ranking,
      totalSolved: problemStats.totalSolved,
      easySolved: problemStats.easySolved,
      mediumSolved: problemStats.mediumSolved,
      hardSolved: problemStats.hardSolved,
      totalQuestions: problemStats.totalQuestions,
      easyQuestions: problemStats.easyQuestions,
      mediumQuestions: problemStats.mediumQuestions,
      hardQuestions: problemStats.hardQuestions,
      acceptanceRate: problemStats.acceptanceRate,
      recentSubmissions: [],
      badges: [],
      skillStats: [],
      tier: "essential",
    };

    const cacheKey = `leetcode:stats:${username}:essential`;
    await this.redis.setex(cacheKey, this.CACHE_TTL / 2, JSON.stringify(stats));

    this.logger.log(
      `Fetched LeetCode essential stats for ${username}: ${this.calculateScore(stats)} points`,
    );

    return stats;
  }

  private async fetchPremiumStats(
    username: string,
    userId?: string,
    useCache = true,
  ): Promise<LeetCodeStats & { tier: string }> {
    this.logger.log(`Fetching premium LeetCode stats for: ${username}`);

    const [profile, problemStats, recentSubmissions, badges, skillStats] =
      await Promise.all([
        this.fetchProfile(username),
        this.fetchProblemStats(username),
        this.fetchRecentSubmissions(username),
        this.fetchBadges(username),
        this.fetchSkillStats(username),
      ]);

    const stats: LeetCodeStats & { tier: string } = {
      username,
      realName: profile.realName,
      avatar: profile.avatar,
      ranking: profile.ranking,
      totalSolved: problemStats.totalSolved,
      easySolved: problemStats.easySolved,
      mediumSolved: problemStats.mediumSolved,
      hardSolved: problemStats.hardSolved,
      totalQuestions: problemStats.totalQuestions,
      easyQuestions: problemStats.easyQuestions,
      mediumQuestions: problemStats.mediumQuestions,
      hardQuestions: problemStats.hardQuestions,
      acceptanceRate: problemStats.acceptanceRate,
      contestRating: profile.contestRating,
      contestRanking: profile.contestRanking,
      contestAttended: profile.contestAttended,
      recentSubmissions,
      badges,
      skillStats,
      tier: "premium",
    };

    await this.redis.setex(
      `leetcode:stats:${username}:premium`,
      this.CACHE_TTL,
      JSON.stringify(stats),
    );

    this.logger.log(
      `Fetched LeetCode premium stats for ${username}: ${this.calculateScore(stats)} points`,
    );

    return stats;
  }

  private async fetchProfile(username: string): Promise<any> {
    const query = `
      query getUserProfile($username: String!) {
        matchedUser(username: $username) {
          username
          profile {
            realName
            userAvatar
            ranking
          }
          contestBadge {
            name
          }
        }
      }
    `;

    const response = await this.makeGraphQLRequest(query, { username });
    const user = response.data.matchedUser;

    if (!user) {
      throw new Error(`LeetCode user ${username} not found`);
    }

    return {
      realName: user.profile?.realName,
      avatar: user.profile?.userAvatar,
      ranking: user.profile?.ranking || 0,
      contestRating: user.contestBadge?.name
        ? parseInt(user.contestBadge.name)
        : undefined,
      contestRanking: user.profile?.ranking,
      contestAttended: 0,
    };
  }

  private async fetchProblemStats(username: string): Promise<any> {
    const query = `
      query getUserProfile($username: String!) {
        allQuestionsCount {
          difficulty
          count
        }
        matchedUser(username: $username) {
          submitStatsGlobal {
            acSubmissionNum {
              difficulty
              count
            }
          }
        }
      }
    `;

    const response = await this.makeGraphQLRequest(query, { username });
    const user = response.data.matchedUser;
    const allQuestions = response.data.allQuestionsCount;

    if (!user) {
      throw new Error(`LeetCode user ${username} not found`);
    }

    const totalQuestions =
      allQuestions.find((q: any) => q.difficulty === "All")?.count || 0;
    const easyQuestions =
      allQuestions.find((q: any) => q.difficulty === "Easy")?.count || 0;
    const mediumQuestions =
      allQuestions.find((q: any) => q.difficulty === "Medium")?.count || 0;
    const hardQuestions =
      allQuestions.find((q: any) => q.difficulty === "Hard")?.count || 0;

    const acSubmissions = user.submitStatsGlobal?.acSubmissionNum || [];
    const totalSolved =
      acSubmissions.find((s: any) => s.difficulty === "All")?.count || 0;
    const easySolved =
      acSubmissions.find((s: any) => s.difficulty === "Easy")?.count || 0;
    const mediumSolved =
      acSubmissions.find((s: any) => s.difficulty === "Medium")?.count || 0;
    const hardSolved =
      acSubmissions.find((s: any) => s.difficulty === "Hard")?.count || 0;

    const acceptanceRate =
      totalSolved > 0 ? (totalSolved / totalQuestions) * 100 : 0;

    return {
      totalSolved,
      easySolved,
      mediumSolved,
      hardSolved,
      totalQuestions,
      easyQuestions,
      mediumQuestions,
      hardQuestions,
      acceptanceRate,
    };
  }

  private async fetchRecentSubmissions(username: string): Promise<any[]> {
    const query = `
      query getRecentSubmissions($username: String!, $limit: Int!) {
        recentSubmissionList(username: $username, limit: $limit) {
          title
          titleSlug
          timestamp
          statusDisplay
          lang
        }
      }
    `;

    try {
      const response = await this.makeGraphQLRequest(query, {
        username,
        limit: 20,
      });
      const submissions = response.data.recentSubmissionList || [];

      return submissions.map((sub: any) => ({
        id: `${sub.titleSlug}-${sub.timestamp}`,
        title: sub.title,
        titleSlug: sub.titleSlug,
        timestamp: new Date(parseInt(sub.timestamp) * 1000),
        statusDisplay: sub.statusDisplay,
        lang: sub.lang,
      }));
    } catch (error) {
      this.logger.warn(`Could not fetch recent submissions for ${username}`);
      return [];
    }
  }

  private async fetchBadges(username: string): Promise<any[]> {
    const query = `
      query getUserProfile($username: String!) {
        matchedUser(username: $username) {
          badges {
            id
            name
            shortName
            displayName
            icon
            creationDate
          }
        }
      }
    `;

    try {
      const response = await this.makeGraphQLRequest(query, { username });
      const user = response.data.matchedUser;

      if (!user?.badges) return [];

      return user.badges.map((badge: any) => ({
        id: badge.id,
        name: badge.name,
        shortName: badge.shortName,
        displayName: badge.displayName,
        icon: badge.icon,
        creationDate: new Date(badge.creationDate),
      }));
    } catch (error) {
      this.logger.warn(`Could not fetch badges for ${username}`);
      return [];
    }
  }

  private async fetchSkillStats(username: string): Promise<any[]> {
    const query = `
      query getSkillStats($username: String!) {
        matchedUser(username: $username) {
          tagProblemCounts {
            advanced {
              tagName
              tagSlug
              problemsSolved
            }
            intermediate {
              tagName
              tagSlug
              problemsSolved
            }
            fundamental {
              tagName
              tagSlug
              problemsSolved
            }
          }
        }
      }
    `;

    try {
      const response = await this.makeGraphQLRequest(query, { username });
      const user = response.data.matchedUser;

      if (!user?.tagProblemCounts) return [];

      const allSkills = [
        ...(user.tagProblemCounts.advanced || []),
        ...(user.tagProblemCounts.intermediate || []),
        ...(user.tagProblemCounts.fundamental || []),
      ];

      return allSkills
        .filter((skill: any) => skill.problemsSolved > 0)
        .sort((a: any, b: any) => b.problemsSolved - a.problemsSolved)
        .slice(0, 20);
    } catch (error) {
      this.logger.warn(`Could not fetch skill stats for ${username}`);
      return [];
    }
  }

  private async makeGraphQLRequest(
    query: string,
    variables: any,
  ): Promise<any> {
    const maxRetries = 3;
    let lastError: Error | null = null;

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        const response = await axios.post(
          this.baseUrl,
          { query, variables },
          {
            headers: {
              "Content-Type": "application/json",
              "User-Agent":
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
              Accept: "application/json",
              "Accept-Language": "en-US,en;q=0.9",
              Referer: "https://leetcode.com/",
              Origin: "https://leetcode.com",
            },
            timeout: 30000,
          },
        );

        if (response.data.errors) {
          throw new Error(
            `GraphQL errors: ${JSON.stringify(response.data.errors)}`,
          );
        }

        return response.data;
      } catch (error: any) {
        lastError = error;

        const isRetryableError =
          error.code === "ECONNRESET" ||
          error.code === "ETIMEDOUT" ||
          error.response?.status === 429 ||
          error.response?.status >= 500;

        if (!isRetryableError || attempt === maxRetries - 1) {
          break;
        }

        const delay = Math.pow(2, attempt) * 1000 + Math.random() * 1000;
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }

    throw lastError || new Error("All attempts failed");
  }

  calculateScore(stats: LeetCodeStats): number {
    let score = 0;
    score += stats.easySolved * 2;
    score += stats.mediumSolved * 4;
    score += stats.hardSolved * 6;
    return score;
  }

  async saveStats(
    userId: string,
    username: string,
    stats: LeetCodeStats,
    score: number,
  ): Promise<void> {
    try {
      await this.prisma.developerProfile.upsert({
        where: { userId },
        create: {
          userId,
          leetcodeStats: stats as any,
          leetcodeScore: score,
          leetcodeAnalyzedAt: new Date(),
        },
        update: {
          leetcodeStats: stats as any,
          leetcodeScore: score,
          leetcodeAnalyzedAt: new Date(),
        },
      });

      this.logger.log(
        `Saved LeetCode stats for user ${userId}: score ${score}`,
      );
    } catch (error: any) {
      // Foreign key constraint will fail if user doesn't exist
      if (error.code === "P2003") {
        this.logger.warn(
          `User ${userId} not found, skipping LeetCode stats save`,
        );
        return;
      }

      this.logger.error(
        `Failed to save LeetCode stats for user ${userId}:`,
        error,
      );
      throw error;
    }
  }
}
