import { Injectable, Inject, Logger } from "@nestjs/common";
import { PrismaService } from "../database/prisma.service";
import { RedisService } from "@repo/redis";

export interface LeaderboardEntry {
  userId: string;
  name: string;
  username: string;
  githubUsername?: string;
  leetcodeUsername?: string;
  combinedScore: number;
  githubScore: number;
  leetcodeScore: number;
  rank: number;
  avatar?: string;
}

export interface LeaderboardData {
  entries: LeaderboardEntry[];
  totalUsers: number;
  lastUpdated: Date;
  userRank?: number;
}

/**
 * NestJS-compatible Leaderboard optimization service with dependency injection
 * Migrated from legacy LeaderboardOptimizationService
 */
@Injectable()
export class LeaderboardOptimizationService {
  private readonly logger = new Logger(LeaderboardOptimizationService.name);
  private readonly LEADERBOARD_CACHE_KEY = "leaderboard:global";
  private readonly USER_RANK_CACHE_KEY = "user:rank";
  private readonly LEADERBOARD_SIZE = 100;
  private readonly CACHE_TTL_LEADERBOARD = 300; // 5 minutes
  private readonly CACHE_TTL_USER_RANK = 60; // 1 minute

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(RedisService) private readonly redis: RedisService,
  ) {}

  /**
   * Scan for keys matching pattern using SCAN instead of KEYS
   */
  private async scanKeys(pattern: string): Promise<string[]> {
    const keys: string[] = [];
    let cursor = "0";

    do {
      const result = await this.redis
        .getClient()
        .scan(cursor, "MATCH", pattern, "COUNT", 100);
      cursor = result[0];
      keys.push(...result[1]);
    } while (cursor !== "0");

    return keys;
  }

  /**
   * Get optimized leaderboard data with caching
   * This is the main method for frontend consumption
   */
  async getOptimizedLeaderboard(
    page = 1,
    limit = 20,
    userId?: string,
  ): Promise<LeaderboardData> {
    try {
      const cacheKey = `${this.LEADERBOARD_CACHE_KEY}:page:${page}:limit:${limit}`;

      // Try cache first
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        const data = JSON.parse(cached);

        // If user is provided, get their rank
        if (userId) {
          data.userRank = await this.getUserRank(userId);
        }

        this.logger.debug(`Cache hit for leaderboard page ${page}`);
        return data;
      }

      // Generate fresh leaderboard data
      const leaderboardData = await this.generateLeaderboardData(page, limit);

      // Cache the result
      await this.redis.setex(
        cacheKey,
        this.CACHE_TTL_LEADERBOARD,
        JSON.stringify(leaderboardData),
      );

      // If user is provided, get their rank
      if (userId) {
        leaderboardData.userRank = await this.getUserRank(userId);
      }

      return leaderboardData;
    } catch (error: any) {
      this.logger.error("Failed to get optimized leaderboard:", error);
      throw error;
    }
  }

  /**
   * Pre-compute and cache top leaderboard entries
   * This runs periodically to keep cache warm
   */
  async preComputeLeaderboard(): Promise<void> {
    try {
      this.logger.debug("Starting leaderboard pre-computation...");

      // Get top users for caching (limited for performance)
      const topUsers = await this.prisma.developerProfile.findMany({
        where: {
          combinedScore: { gt: 0 },
          user: { username: { not: null } },
        },
        include: {
          user: {
            select: {
              name: true,
              username: true,
              githubUsername: true,
              leetcodeUsername: true,
              avatar: true,
            },
          },
        },
        orderBy: { combinedScore: "desc" },
        take: this.LEADERBOARD_SIZE,
      });

      // Transform to leaderboard entries
      const entries: LeaderboardEntry[] = topUsers.map((profile, index) => ({
        userId: profile.userId,
        name: profile.user.name || "Anonymous",
        username: profile.user.username!,
        githubUsername: profile.user.githubUsername || undefined,
        leetcodeUsername: profile.user.leetcodeUsername || undefined,
        combinedScore: profile.combinedScore || 0,
        githubScore: profile.githubScore || 0,
        leetcodeScore: profile.leetcodeScore || 0,
        rank: index + 1,
        avatar: profile.user.avatar || undefined,
      }));

      // Get total user counts for all leaderboard types
      const [totalCombined, totalGithub, totalLeetcode] = await Promise.all([
        this.prisma.developerProfile.count({
          where: {
            combinedScore: { gt: 0 },
            user: { username: { not: null } },
          },
        }),
        this.prisma.developerProfile.count({
          where: { githubScore: { gt: 0 }, user: { username: { not: null } } },
        }),
        this.prisma.developerProfile.count({
          where: {
            leetcodeScore: { gt: 0 },
            user: { username: { not: null } },
          },
        }),
      ]);

      const leaderboardData: LeaderboardData = {
        entries,
        totalUsers: totalCombined,
        lastUpdated: new Date(),
      };

      // Update database ranks for ALL users (not just top 100)
      await this.updateAllUserRanks();

      // Cache the full leaderboard
      await this.redis.setex(
        this.LEADERBOARD_CACHE_KEY,
        this.CACHE_TTL_LEADERBOARD,
        JSON.stringify(leaderboardData),
      );

      // Cache total user counts
      await this.redis.setex(
        "leaderboard:total-counts",
        600,
        JSON.stringify({
          combined: totalCombined,
          github: totalGithub,
          leetcode: totalLeetcode,
        }),
      );

      // Cache individual user ranks for quick lookup
      await this.cacheUserRanks(entries);

      this.logger.log(
        `Leaderboard pre-computed with ${entries.length} cached entries, all user ranks updated`,
      );
    } catch (error: any) {
      this.logger.error("Failed to pre-compute leaderboard:", error);
    }
  }

  /**
   * Update database ranks AND percentiles for ALL users using efficient SQL
   * Uses window functions to calculate ranks and percentiles in a single query
   */
  private async updateAllUserRanks(): Promise<void> {
    try {
      this.logger.debug(
        "Updating ranks and percentiles for all users using SQL...",
      );

      // Combined leaderboard: Update both rank and percentile
      await this.prisma.$executeRaw`
        UPDATE "DeveloperProfile" dp
        SET 
          "leaderboardRank" = ranked.rank,
          "leaderboardPercentile" = ranked.percentile
        FROM (
          SELECT 
            dp2."userId", 
            RANK() OVER (ORDER BY dp2."combinedScore" DESC) as rank,
            ROUND(((COUNT(*) OVER () - RANK() OVER (ORDER BY dp2."combinedScore" DESC)) * 100.0 / COUNT(*) OVER ())::numeric, 0) as percentile
          FROM "DeveloperProfile" dp2
          INNER JOIN "User" u ON u.id = dp2."userId"
          WHERE dp2."combinedScore" > 0 AND u.username IS NOT NULL
        ) ranked
        WHERE dp."userId" = ranked."userId"
      `;

      // GitHub leaderboard: Update both rank and percentile
      await this.prisma.$executeRaw`
        UPDATE "DeveloperProfile" dp
        SET 
          "githubRank" = ranked.rank,
          "githubPercentile" = ranked.percentile
        FROM (
          SELECT 
            dp2."userId", 
            RANK() OVER (ORDER BY dp2."githubScore" DESC) as rank,
            ROUND(((COUNT(*) OVER () - RANK() OVER (ORDER BY dp2."githubScore" DESC)) * 100.0 / COUNT(*) OVER ())::numeric, 0) as percentile
          FROM "DeveloperProfile" dp2
          INNER JOIN "User" u ON u.id = dp2."userId"
          WHERE dp2."githubScore" > 0 AND u.username IS NOT NULL
        ) ranked
        WHERE dp."userId" = ranked."userId"
      `;

      // LeetCode leaderboard: Update both rank and percentile
      await this.prisma.$executeRaw`
        UPDATE "DeveloperProfile" dp
        SET 
          "leetcodeRank" = ranked.rank,
          "leetcodePercentile" = ranked.percentile
        FROM (
          SELECT 
            dp2."userId", 
            RANK() OVER (ORDER BY dp2."leetcodeScore" DESC) as rank,
            ROUND(((COUNT(*) OVER () - RANK() OVER (ORDER BY dp2."leetcodeScore" DESC)) * 100.0 / COUNT(*) OVER ())::numeric, 0) as percentile
          FROM "DeveloperProfile" dp2
          INNER JOIN "User" u ON u.id = dp2."userId"
          WHERE dp2."leetcodeScore" > 0 AND u.username IS NOT NULL
        ) ranked
        WHERE dp."userId" = ranked."userId"
      `;

      this.logger.log(
        "All user ranks and percentiles updated via SQL window functions",
      );
    } catch (error) {
      this.logger.error(
        "Failed to update all user ranks and percentiles:",
        error,
      );
    }
  }

  /**
   * Get user's current rank efficiently
   */
  async getUserRank(userId: string): Promise<number> {
    try {
      const cacheKey = `${this.USER_RANK_CACHE_KEY}:${userId}`;

      // Try cache first
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        return parseInt(cached, 10);
      }

      // Calculate rank from database
      const userProfile = await this.prisma.developerProfile.findUnique({
        where: { userId },
        select: {
          combinedScore: true,
          user: {
            select: { username: true },
          },
        },
      });

      if (!userProfile || !userProfile.user.username) {
        return -1; // User not found or no username
      }

      const rank =
        (await this.prisma.developerProfile.count({
          where: {
            combinedScore: {
              gt: userProfile.combinedScore || 0,
            },
            user: {
              username: {
                not: null,
              },
            },
          },
        })) + 1;

      // Cache the rank
      await this.redis.setex(
        cacheKey,
        this.CACHE_TTL_USER_RANK,
        rank.toString(),
      );

      return rank;
    } catch (error: any) {
      this.logger.error(`Failed to get user rank for ${userId}:`, error);
      return -1;
    }
  }

  /**
   * Update user rank after score change
   * This is called when a user's score is updated
   */
  async updateUserRank(userId: string): Promise<void> {
    try {
      // Invalidate user's rank cache
      await this.redis.del(`${this.USER_RANK_CACHE_KEY}:${userId}`);

      // Invalidate leaderboard cache (will be regenerated on next request)
      const pattern = `${this.LEADERBOARD_CACHE_KEY}*`;
      const keys = await this.scanKeys(pattern);
      if (keys.length > 0) {
        await Promise.all(keys.map((key) => this.redis.del(key)));
      }

      this.logger.debug(`Invalidated caches for user ${userId} rank update`);
    } catch (error: any) {
      this.logger.error(`Failed to update user rank for ${userId}:`, error);
    }
  }

  /**
   * Get leaderboard around a specific user
   * Shows users above and below the target user
   */
  async getLeaderboardAroundUser(
    userId: string,
    context = 10,
  ): Promise<LeaderboardEntry[]> {
    try {
      const userRank = await this.getUserRank(userId);
      if (userRank === -1) {
        return [];
      }

      const startRank = Math.max(1, userRank - context);
      const endRank = userRank + context;

      // Get users in the rank range (only those with usernames)
      const users = await this.prisma.developerProfile.findMany({
        where: {
          combinedScore: {
            gt: 0,
          },
          user: {
            username: {
              not: null,
            },
          },
        },
        include: {
          user: {
            select: {
              name: true,
              username: true,
              githubUsername: true,
              leetcodeUsername: true,
              avatar: true,
            },
          },
        },
        orderBy: {
          combinedScore: "desc",
        },
        skip: startRank - 1,
        take: endRank - startRank + 1,
      });

      return users.map((profile, index) => ({
        userId: profile.userId,
        name: profile.user.name || "Anonymous",
        username: profile.user.username!,
        githubUsername: profile.user.githubUsername || undefined,
        leetcodeUsername: profile.user.leetcodeUsername || undefined,
        combinedScore: profile.combinedScore || 0,
        githubScore: profile.githubScore || 0,
        leetcodeScore: profile.leetcodeScore || 0,
        rank: startRank + index,
        avatar: profile.user.avatar || undefined,
      }));
    } catch (error: any) {
      this.logger.error(
        `Failed to get leaderboard around user ${userId}:`,
        error,
      );
      return [];
    }
  }

  private async generateLeaderboardData(
    page: number,
    limit: number,
  ): Promise<LeaderboardData> {
    const offset = (page - 1) * limit;

    const [users, totalUsers] = await Promise.all([
      this.prisma.developerProfile.findMany({
        where: {
          combinedScore: {
            gt: 0,
          },
          user: {
            username: {
              not: null,
            },
          },
        },
        include: {
          user: {
            select: {
              name: true,
              username: true,
              githubUsername: true,
              leetcodeUsername: true,
              avatar: true,
            },
          },
        },
        orderBy: {
          combinedScore: "desc",
        },
        skip: offset,
        take: limit,
      }),
      this.prisma.developerProfile.count({
        where: {
          combinedScore: {
            gt: 0,
          },
          user: {
            username: {
              not: null,
            },
          },
        },
      }),
    ]);

    const entries: LeaderboardEntry[] = users.map((profile, index) => ({
      userId: profile.userId,
      name: profile.user.name || "Anonymous",
      username: profile.user.username!,
      githubUsername: profile.user.githubUsername || undefined,
      leetcodeUsername: profile.user.leetcodeUsername || undefined,
      combinedScore: profile.combinedScore || 0,
      githubScore: profile.githubScore || 0,
      leetcodeScore: profile.leetcodeScore || 0,
      rank: offset + index + 1,
      avatar: profile.user.avatar || undefined,
    }));

    return {
      entries,
      totalUsers,
      lastUpdated: new Date(),
    };
  }

  private async cacheUserRanks(entries: LeaderboardEntry[]): Promise<void> {
    const pipeline = this.redis.getClient().pipeline();

    entries.forEach((entry) => {
      const cacheKey = `${this.USER_RANK_CACHE_KEY}:${entry.userId}`;
      pipeline.setex(cacheKey, this.CACHE_TTL_USER_RANK, entry.rank.toString());
    });

    await pipeline.exec();
  }
}
