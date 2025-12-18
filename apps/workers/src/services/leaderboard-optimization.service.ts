import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
import { redis, CACHE_TTL } from "../config/redis";
import { logger } from "../config/logger";

export interface LeaderboardEntry {
  userId: string;
  name: string;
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

export class LeaderboardOptimizationService {
  private readonly LEADERBOARD_CACHE_KEY = "leaderboard:global";
  private readonly USER_RANK_CACHE_KEY = "user:rank";
  private readonly LEADERBOARD_SIZE = 100; // Top 100 for main leaderboard

  /**
   * Scan for keys matching pattern using SCAN instead of KEYS
   */
  private async scanKeys(pattern: string): Promise<string[]> {
    const keys: string[] = [];
    let cursor = "0";

    do {
      const result = await redis.scan(cursor, "MATCH", pattern, "COUNT", 100);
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
      const cached = await redis.get(cacheKey);
      if (cached) {
        const data = JSON.parse(cached);

        // If user is provided, get their rank
        if (userId) {
          data.userRank = await this.getUserRank(userId);
        }

        logger.debug(`Cache hit for leaderboard page ${page}`);
        return data;
      }

      // Generate fresh leaderboard data
      const leaderboardData = await this.generateLeaderboardData(page, limit);

      // Cache the result
      await redis.setex(
        cacheKey,
        CACHE_TTL.LEADERBOARD,
        JSON.stringify(leaderboardData),
      );

      // If user is provided, get their rank
      if (userId) {
        leaderboardData.userRank = await this.getUserRank(userId);
      }

      return leaderboardData;
    } catch (error: any) {
      logger.error("Failed to get optimized leaderboard:", error);
      throw error;
    }
  }

  /**
   * Pre-compute and cache top leaderboard entries
   * This runs periodically to keep cache warm
   */
  async preComputeLeaderboard(): Promise<void> {
    try {
      logger.debug("Starting leaderboard pre-computation...");

      // Get top users with all necessary data in one query
      const topUsers = await prisma.developerProfile.findMany({
        where: {
          combinedScore: {
            gt: 0,
          },
        },
        include: {
          user: {
            select: {
              name: true,
              githubUsername: true,
              leetcodeUsername: true,
              avatar: true,
            },
          },
        },
        orderBy: {
          combinedScore: "desc",
        },
        take: this.LEADERBOARD_SIZE,
      });

      // Transform to leaderboard entries
      const entries: LeaderboardEntry[] = topUsers.map((profile, index) => ({
        userId: profile.userId,
        name: profile.user.name || "Anonymous",
        githubUsername: profile.user.githubUsername || undefined,
        leetcodeUsername: profile.user.leetcodeUsername || undefined,
        combinedScore: profile.combinedScore || 0,
        githubScore: profile.githubScore || 0,
        leetcodeScore: profile.leetcodeScore || 0,
        rank: index + 1,
        avatar: profile.user.avatar || undefined,
      }));

      // Get total user count
      const totalUsers = await prisma.developerProfile.count({
        where: {
          combinedScore: {
            gt: 0,
          },
        },
      });

      const leaderboardData: LeaderboardData = {
        entries,
        totalUsers,
        lastUpdated: new Date(),
      };

      // Cache the full leaderboard
      await redis.setex(
        this.LEADERBOARD_CACHE_KEY,
        CACHE_TTL.LEADERBOARD,
        JSON.stringify(leaderboardData),
      );

      // Cache individual user ranks for quick lookup
      await this.cacheUserRanks(entries);

      logger.info(`Leaderboard pre-computed with ${entries.length} entries`);
    } catch (error: any) {
      logger.error("Failed to pre-compute leaderboard:", error);
    }
  }

  /**
   * Get user's current rank efficiently
   */
  async getUserRank(userId: string): Promise<number> {
    try {
      const cacheKey = `${this.USER_RANK_CACHE_KEY}:${userId}`;

      // Try cache first
      const cached = await redis.get(cacheKey);
      if (cached) {
        return parseInt(cached, 10);
      }

      // Calculate rank from database
      const userProfile = await prisma.developerProfile.findUnique({
        where: { userId },
        select: { combinedScore: true },
      });

      if (!userProfile) {
        return -1; // User not found
      }

      const rank =
        (await prisma.developerProfile.count({
          where: {
            combinedScore: {
              gt: userProfile.combinedScore || 0,
            },
          },
        })) + 1;

      // Cache the rank
      await redis.setex(cacheKey, CACHE_TTL.USER_RANK, rank.toString());

      return rank;
    } catch (error: any) {
      logger.error(`Failed to get user rank for ${userId}:`, error);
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
      await redis.del(`${this.USER_RANK_CACHE_KEY}:${userId}`);

      // Invalidate leaderboard cache (will be regenerated on next request)
      const pattern = `${this.LEADERBOARD_CACHE_KEY}*`;
      const keys = await this.scanKeys(pattern);
      if (keys.length > 0) {
        await redis.del(...keys);
      }

      logger.debug(`Invalidated caches for user ${userId} rank update`);
    } catch (error: any) {
      logger.error(`Failed to update user rank for ${userId}:`, error);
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

      // Get users in the rank range
      const users = await prisma.developerProfile.findMany({
        where: {
          combinedScore: {
            gt: 0,
          },
        },
        include: {
          user: {
            select: {
              name: true,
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
        githubUsername: profile.user.githubUsername || undefined,
        leetcodeUsername: profile.user.leetcodeUsername || undefined,
        combinedScore: profile.combinedScore || 0,
        githubScore: profile.githubScore || 0,
        leetcodeScore: profile.leetcodeScore || 0,
        rank: startRank + index,
        avatar: profile.user.avatar || undefined,
      }));
    } catch (error: any) {
      logger.error(`Failed to get leaderboard around user ${userId}:`, error);
      return [];
    }
  }

  private async generateLeaderboardData(
    page: number,
    limit: number,
  ): Promise<LeaderboardData> {
    const offset = (page - 1) * limit;

    const [users, totalUsers] = await Promise.all([
      prisma.developerProfile.findMany({
        where: {
          combinedScore: {
            gt: 0,
          },
        },
        include: {
          user: {
            select: {
              name: true,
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
      prisma.developerProfile.count({
        where: {
          combinedScore: {
            gt: 0,
          },
        },
      }),
    ]);

    const entries: LeaderboardEntry[] = users.map((profile, index) => ({
      userId: profile.userId,
      name: profile.user.name || "Anonymous",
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
    const pipeline = redis.pipeline();

    entries.forEach((entry) => {
      const cacheKey = `${this.USER_RANK_CACHE_KEY}:${entry.userId}`;
      pipeline.setex(cacheKey, CACHE_TTL.USER_RANK, entry.rank.toString());
    });

    await pipeline.exec();
  }
}
