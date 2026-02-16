import { Injectable, Logger } from "@nestjs/common";
import { PrismaService } from "../database/prisma.service";
import { RedisService } from "../redis/redis.service";
import { CACHE_TTL } from "@repo/redis";

interface ActivityFilters {
  limit: number;
  offset: number;
  platform?: "github" | "leetcode";
  category?: string;
}

export interface DashboardOverview {
  user: {
    name: string;
    avatar: string;
    githubUsername?: string;
    leetcodeUsername?: string;
  };
  scores: {
    combined: number;
    github: number;
    leetcode: number;
    hireability: number;
  };
  rankings: {
    overall?: number;
    github?: number;
    leetcode?: number;
  };
  recentActivity: {
    last24Hours: number;
    last7Days: number;
    last30Days: number;
  };
  streaks: {
    current: number;
    longest: number;
  };
  quickStats: {
    totalActivities: number;
    platformsConnected: number;
    achievementsUnlocked: number;
  };
}

@Injectable()
export class DashboardService {
  private readonly logger = new Logger(DashboardService.name);

  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
  ) {}

  async getDashboardOverview(userId: string): Promise<DashboardOverview> {
    const cacheKey = `dashboard:overview:${userId}`;

    try {
      // Try L1 cache (Redis) first
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        return JSON.parse(cached);
      }

      this.logger.log(`Generating dashboard overview for user ${userId}`);

      // Use materialized view from projection instead of complex queries
      const projection = await this.getProjectionData(userId);

      if (projection) {
        const overview = this.buildOverviewFromProjection(projection);

        // Cache the result with shorter TTL for real-time feel
        await this.redis.setex(
          cacheKey,
          CACHE_TTL.USER_ACTIVE,
          JSON.stringify(overview),
        );

        return overview;
      }

      // Fallback to traditional method if projection not available
      return await this.buildOverviewFromDatabase(userId);
    } catch (error: any) {
      this.logger.error(
        `Failed to get dashboard overview for user ${userId}:`,
        error,
      );
      throw error;
    }
  }

  private async getProjectionData(userId: string): Promise<any> {
    // Get data from materialized view (Redis projection)
    const projectionKey = `projection:dashboard:${userId}`;
    const projectionData = await this.redis.hgetall(projectionKey);

    if (Object.keys(projectionData).length === 0) {
      return null;
    }

    return projectionData;
  }

  private buildOverviewFromProjection(projection: any): DashboardOverview {
    return {
      user: {
        name: projection.userName || "Anonymous",
        avatar: projection.userAvatar || "",
        githubUsername: projection.githubUsername,
        leetcodeUsername: projection.leetcodeUsername,
      },
      scores: {
        combined: parseInt(projection.totalScore || "0"),
        github: parseInt(projection.githubScore || "0"),
        leetcode: parseInt(projection.leetcodeScore || "0"),
        hireability: parseInt(projection.hireabilityScore || "0"),
      },
      rankings: {
        overall: projection.overallRank
          ? parseInt(projection.overallRank)
          : undefined,
        github: projection.githubRank
          ? parseInt(projection.githubRank)
          : undefined,
        leetcode: projection.leetcodeRank
          ? parseInt(projection.leetcodeRank)
          : undefined,
      },
      recentActivity: {
        last24Hours: parseInt(projection.activitiesToday || "0"),
        last7Days: parseInt(projection.activitiesThisWeek || "0"),
        last30Days: parseInt(projection.activitiesThisMonth || "0"),
      },
      streaks: {
        current: parseInt(projection.currentStreak || "0"),
        longest: parseInt(projection.longestStreak || "0"),
      },
      quickStats: {
        totalActivities: parseInt(projection.totalActivities || "0"),
        platformsConnected:
          this.countConnectedPlatformsFromProjection(projection),
        achievementsUnlocked: parseInt(projection.achievementsCount || "0"),
      },
    };
  }

  private async buildOverviewFromDatabase(
    userId: string,
  ): Promise<DashboardOverview> {
    // Fallback to database queries (original implementation)
    const [user, profile, recentActivityCounts, streakData, achievements] =
      await Promise.all([
        this.getUserData(userId),
        this.getProfileData(userId),
        this.getRecentActivityCounts(userId),
        this.getStreakData(userId),
        this.getAchievementCount(userId),
      ]);

    const overview: DashboardOverview = {
      user: {
        name: user?.name || "Anonymous",
        avatar: user?.avatar || "",
        githubUsername: user?.githubUsername,
        leetcodeUsername: user?.leetcodeUsername,
      },
      scores: {
        combined: profile?.combinedScore || 0,
        github: profile?.githubScore || 0,
        leetcode: profile?.leetcodeScore || 0,
        hireability: profile?.hireabilityScore || 0,
      },
      rankings: {
        overall: profile?.leaderboardRank,
        github: profile?.githubRank,
        leetcode: profile?.leetcodeRank,
      },
      recentActivity: recentActivityCounts,
      streaks: streakData,
      quickStats: {
        totalActivities: await this.getTotalActivityCount(userId),
        platformsConnected: this.countConnectedPlatforms(user),
        achievementsUnlocked: achievements,
      },
    };

    // Cache the result
    await this.redis.setex(
      `dashboard:overview:${userId}`,
      CACHE_TTL.USER_ACTIVE,
      JSON.stringify(overview),
    );

    return overview;
  }

  async getActivitySummary(userId: string) {
    const cacheKey = `dashboard:activity-summary:${userId}`;

    try {
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        return JSON.parse(cached);
      }

      const [
        totalActivities,
        platformBreakdown,
        categoryBreakdown,
        recentActivities,
        timeBasedStats,
      ] = await Promise.all([
        this.getTotalActivityCount(userId),
        this.getPlatformBreakdown(userId),
        this.getCategoryBreakdown(userId),
        this.getRecentActivitiesData(userId, 10),
        this.getTimeBasedActivityStats(userId),
      ]);

      const summary = {
        totalActivities,
        platformBreakdown,
        categoryBreakdown,
        recentActivities,
        timeBasedStats,
        lastUpdated: new Date().toISOString(),
      };

      await this.redis.setex(
        cacheKey,
        CACHE_TTL.ACTIVITY_SUMMARY,
        JSON.stringify(summary),
      );
      return summary;
    } catch (error: any) {
      this.logger.error(
        `Failed to get activity summary for user ${userId}:`,
        error,
      );
      throw error;
    }
  }

  async getRecentActivities(userId: string, filters: ActivityFilters) {
    try {
      const whereClause: any = { userId };

      if (filters.platform) {
        whereClause.platform = filters.platform;
      }

      if (filters.category) {
        whereClause.category = filters.category;
      }

      const [activities, totalCount] = await Promise.all([
        (this.prisma as any).userActivity.findMany({
          where: whereClause,
          orderBy: { timestamp: "desc" },
          take: filters.limit,
          skip: filters.offset,
        }),
        (this.prisma as any).userActivity.count({ where: whereClause }),
      ]);

      return {
        activities: activities.map(this.formatActivity),
        pagination: {
          total: totalCount,
          limit: filters.limit,
          offset: filters.offset,
          hasMore: filters.offset + filters.limit < totalCount,
        },
      };
    } catch (error: any) {
      this.logger.error(
        `Failed to get recent activities for user ${userId}:`,
        error,
      );
      throw error;
    }
  }

  async getActivityStats(userId: string, period: "7d" | "30d" | "90d" | "1y") {
    const cacheKey = `dashboard:activity-stats:${userId}:${period}`;

    try {
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        return JSON.parse(cached);
      }

      const days = this.getPeriodDays(period);
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      const activities = await (this.prisma as any).userActivity.findMany({
        where: {
          userId,
          timestamp: { gte: startDate },
        },
        orderBy: { timestamp: "asc" },
      });

      const stats = {
        dailyActivity: this.generateDailyActivityChart(activities, days),
        platformDistribution: this.calculatePlatformDistribution(activities),
        categoryDistribution: this.calculateCategoryDistribution(activities),
        scoreProgression: this.calculateScoreProgression(activities, days),
        averageDaily: Math.round(activities.length / days),
        totalScore: activities.reduce(
          (sum, activity) => sum + activity.score,
          0,
        ),
        period,
      };

      await this.redis.setex(
        cacheKey,
        CACHE_TTL.DETAILED_STATS,
        JSON.stringify(stats),
      );
      return stats;
    } catch (error: any) {
      this.logger.error(
        `Failed to get activity stats for user ${userId}:`,
        error,
      );
      throw error;
    }
  }

  async getStreakData(userId: string) {
    const cacheKey = `dashboard:streak:${userId}`;

    try {
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        return JSON.parse(cached);
      }

      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const activities = await (this.prisma as any).userActivity.findMany({
        where: {
          userId,
          timestamp: { gte: thirtyDaysAgo },
        },
        orderBy: { timestamp: "desc" },
      });

      const streakData = this.calculateStreakData(activities);

      await this.redis.setex(
        cacheKey,
        CACHE_TTL.STREAK_DATA,
        JSON.stringify(streakData),
      );
      return streakData;
    } catch (error: any) {
      this.logger.error(`Failed to get streak data for user ${userId}:`, error);
      return { current: 0, longest: 0, dates: [] };
    }
  }

  async getLeaderboardPosition(userId: string) {
    const cacheKey = `leaderboard:position:${userId}`;

    try {
      // Check cache first
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        return JSON.parse(cached);
      }

      const profile = await this.prisma.developerProfile.findUnique({
        where: { userId },
        select: {
          combinedScore: true,
          githubScore: true,
          leetcodeScore: true,
          leaderboardRank: true,
          githubRank: true,
          leetcodeRank: true,
          user: {
            select: {
              username: true,
            },
          },
        },
      });

      if (!profile) {
        return {
          overall: { rank: null, score: 0, percentile: null },
          github: { rank: null, score: 0, percentile: null },
          leetcode: { rank: null, score: 0, percentile: null },
        };
      }

      // If user doesn't have a username, they're not eligible for public leaderboard
      if (!profile.user.username) {
        return {
          overall: {
            rank: null,
            score: profile.combinedScore || 0,
            percentile: null,
          },
          github: {
            rank: null,
            score: profile.githubScore || 0,
            percentile: null,
          },
          leetcode: {
            rank: null,
            score: profile.leetcodeScore || 0,
            percentile: null,
          },
        };
      }

      // Use pre-calculated ranks from profile - they're updated by the worker
      const combinedRank = profile.leaderboardRank;
      const githubRank = profile.githubRank;
      const leetcodeRank = profile.leetcodeRank;

      // Get cached total user counts (updated periodically by worker)
      const totalCounts = await this.getCachedTotalUserCounts();

      const result = {
        overall: {
          rank: combinedRank,
          score: profile.combinedScore,
          percentile:
            combinedRank && totalCounts.combined > 0
              ? Math.round(
                  ((totalCounts.combined - combinedRank) /
                    totalCounts.combined) *
                    100,
                )
              : null,
        },
        github: {
          rank: githubRank,
          score: profile.githubScore,
          percentile:
            githubRank && totalCounts.github > 0
              ? Math.round(
                  ((totalCounts.github - githubRank) / totalCounts.github) *
                    100,
                )
              : null,
        },
        leetcode: {
          rank: leetcodeRank,
          score: profile.leetcodeScore,
          percentile:
            leetcodeRank && totalCounts.leetcode > 0
              ? Math.round(
                  ((totalCounts.leetcode - leetcodeRank) /
                    totalCounts.leetcode) *
                    100,
                )
              : null,
        },
      };

      // Cache for 5 minutes
      await this.redis.setex(cacheKey, 300, JSON.stringify(result));

      return result;
    } catch (error: any) {
      this.logger.error(
        `Failed to get leaderboard position for user ${userId}:`,
        error,
      );
      throw error;
    }
  }

  // Get cached total user counts - updated by worker every few minutes
  private async getCachedTotalUserCounts(): Promise<{
    combined: number;
    github: number;
    leetcode: number;
  }> {
    const cacheKey = "leaderboard:total-counts";

    try {
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        return JSON.parse(cached);
      }

      // Fallback: calculate and cache if not available
      const [combined, github, leetcode] = await Promise.all([
        this.prisma.developerProfile.count({
          where: {
            combinedScore: { gt: 0 },
            user: { username: { not: null } },
          },
        }),
        this.prisma.developerProfile.count({
          where: {
            githubScore: { gt: 0 },
            user: { username: { not: null } },
          },
        }),
        this.prisma.developerProfile.count({
          where: {
            leetcodeScore: { gt: 0 },
            user: { username: { not: null } },
          },
        }),
      ]);

      const counts = { combined, github, leetcode };

      // Cache for 10 minutes
      await this.redis.setex(cacheKey, 600, JSON.stringify(counts));

      return counts;
    } catch (error) {
      this.logger.error("Failed to get total user counts:", error);
      return { combined: 0, github: 0, leetcode: 0 };
    }
  }

  // Helper method to calculate user rank on-demand
  private async calculateUserRank(
    userId: string,
    type: "combined" | "github" | "leetcode",
  ): Promise<number | null> {
    try {
      const profile = await this.prisma.developerProfile.findUnique({
        where: { userId },
        select: {
          combinedScore: true,
          githubScore: true,
          leetcodeScore: true,
          user: {
            select: { username: true },
          },
        },
      });

      if (!profile || !profile.user.username) {
        return null;
      }

      const scoreField =
        type === "github"
          ? "githubScore"
          : type === "leetcode"
            ? "leetcodeScore"
            : "combinedScore";
      const userScore = profile[scoreField] || 0;

      if (userScore === 0) {
        return null;
      }

      // Count users with higher scores (only those with usernames)
      const higherScoreCount = await this.prisma.developerProfile.count({
        where: {
          [scoreField]: { gt: userScore },
          user: { username: { not: null } },
        },
      });

      return higherScoreCount + 1;
    } catch (error) {
      this.logger.error(`Failed to calculate rank for user ${userId}:`, error);
      return null;
    }
  }

  async getLeaderboard(
    userId: string,
    page: number = 1,
    limit: number = 20,
    type: "combined" | "github" | "leetcode" = "combined",
  ) {
    try {
      const offset = (page - 1) * limit;

      // Build the where clause and order by based on type
      let whereClause: any = {};
      let orderBy: any = {};

      if (type === "github") {
        whereClause = {
          githubScore: { gt: 0 },
          // Only show users with usernames (public profiles)
          user: {
            username: {
              not: null,
            },
          },
        };
        orderBy = { githubScore: "desc" };
      } else if (type === "leetcode") {
        whereClause = {
          leetcodeScore: { gt: 0 },
          // Only show users with usernames (public profiles)
          user: {
            username: {
              not: null,
            },
          },
        };
        orderBy = { leetcodeScore: "desc" };
      } else {
        whereClause = {
          combinedScore: { gt: 0 },
          // Only show users with usernames (public profiles)
          user: {
            username: {
              not: null,
            },
          },
        };
        orderBy = { combinedScore: "desc" };
      }

      const [profiles, totalUsers] = await Promise.all([
        this.prisma.developerProfile.findMany({
          where: whereClause,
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
          orderBy,
          skip: offset,
          take: limit,
        }),
        this.prisma.developerProfile.count({ where: whereClause }),
      ]);

      const entries = profiles.map((profile, index) => ({
        userId: profile.userId,
        name: profile.user.name || "Anonymous",
        username: profile.user.username, // Include username for display
        githubUsername: profile.user.githubUsername || undefined,
        leetcodeUsername: profile.user.leetcodeUsername || undefined,
        combinedScore: profile.combinedScore || 0,
        githubScore: profile.githubScore || 0,
        leetcodeScore: profile.leetcodeScore || 0,
        rank: offset + index + 1,
        avatar: profile.user.avatar || undefined,
      }));

      const totalPages = Math.ceil(totalUsers / limit);

      return {
        entries,
        totalUsers,
        lastUpdated: new Date(),
        pagination: {
          page,
          limit,
          totalPages,
          hasNext: page < totalPages,
          hasPrev: page > 1,
        },
        type,
      };
    } catch (error: any) {
      this.logger.error(`Failed to get leaderboard for user ${userId}:`, error);

      // Return empty leaderboard as fallback
      return {
        entries: [],
        totalUsers: 0,
        lastUpdated: new Date(),
        pagination: {
          page: 1,
          limit,
          totalPages: 0,
          hasNext: false,
          hasPrev: false,
        },
        type,
      };
    }
  }

  async getSkillBreakdown(userId: string) {
    const cacheKey = `dashboard:skills:${userId}`;

    try {
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        return JSON.parse(cached);
      }

      const profile = await this.prisma.developerProfile.findUnique({
        where: { userId },
        select: {
          skills: true,
          githubStats: true,
          leetcodeStats: true,
        },
      });

      if (!profile) {
        return {
          skills: [],
          githubLanguages: [],
          leetcodeSkills: [],
        };
      }

      const skillBreakdown = {
        profileSkills: profile.skills || [],
        githubLanguages: this.extractGithubLanguages(profile.githubStats),
        leetcodeSkills: this.extractLeetcodeSkills(profile.leetcodeStats),
        skillActivity: await this.getSkillBasedActivity(userId),
      };

      await this.redis.setex(
        cacheKey,
        CACHE_TTL.DETAILED_STATS,
        JSON.stringify(skillBreakdown),
      );
      return skillBreakdown;
    } catch (error: any) {
      this.logger.error(
        `Failed to get skill breakdown for user ${userId}:`,
        error,
      );
      throw error;
    }
  }

  async getPlatformComparison(userId: string) {
    try {
      const [githubStats, leetcodeStats] = await Promise.all([
        this.getPlatformStats(userId, "github"),
        this.getPlatformStats(userId, "leetcode"),
      ]);

      return {
        github: githubStats,
        leetcode: leetcodeStats,
        comparison: {
          totalScore: githubStats.score + leetcodeStats.score,
          activityRatio:
            githubStats.activities + leetcodeStats.activities > 0
              ? githubStats.activities /
                (githubStats.activities + leetcodeStats.activities)
              : 0,
          preferredPlatform:
            githubStats.score > leetcodeStats.score ? "github" : "leetcode",
        },
      };
    } catch (error: any) {
      this.logger.error(
        `Failed to get platform comparison for user ${userId}:`,
        error,
      );
      throw error;
    }
  }

  async getAchievements(userId: string) {
    const cacheKey = `dashboard:achievements:${userId}`;

    try {
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        return JSON.parse(cached);
      }

      const achievements = await this.calculateAchievements(userId);

      await this.redis.setex(
        cacheKey,
        CACHE_TTL.DETAILED_STATS,
        JSON.stringify(achievements),
      );
      return achievements;
    } catch (error: any) {
      this.logger.error(
        `Failed to get achievements for user ${userId}:`,
        error,
      );
      throw error;
    }
  }

  async getActivityHeatmap(userId: string, year?: number) {
    const targetYear = year || new Date().getFullYear();
    const cacheKey = `dashboard:heatmap:${userId}:${targetYear}`;

    try {
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        return JSON.parse(cached);
      }

      const startDate = new Date(targetYear, 0, 1);
      const endDate = new Date(targetYear, 11, 31);

      const activities = await (this.prisma as any).userActivity.findMany({
        where: {
          userId,
          timestamp: {
            gte: startDate,
            lte: endDate,
          },
        },
      });

      const heatmapData = this.generateHeatmapData(activities, targetYear);

      await this.redis.setex(
        cacheKey,
        CACHE_TTL.DETAILED_STATS,
        JSON.stringify(heatmapData),
      );
      return heatmapData;
    } catch (error: any) {
      this.logger.error(
        `Failed to get activity heatmap for user ${userId}:`,
        error,
      );
      throw error;
    }
  }

  async getPerformanceTrends(
    userId: string,
    metric: "score" | "activity" | "streak",
    period: "7d" | "30d" | "90d" | "1y",
  ) {
    const cacheKey = `dashboard:trends:${userId}:${metric}:${period}`;

    try {
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        return JSON.parse(cached);
      }

      const days = this.getPeriodDays(period);
      const trends = await this.calculatePerformanceTrends(
        userId,
        metric,
        days,
      );

      await this.redis.setex(
        cacheKey,
        CACHE_TTL.DETAILED_STATS,
        JSON.stringify(trends),
      );
      return trends;
    } catch (error: any) {
      this.logger.error(
        `Failed to get performance trends for user ${userId}:`,
        error,
      );
      throw error;
    }
  }

  // Private helper methods

  private async getUserData(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        name: true,
        avatar: true,
        githubUsername: true,
        leetcodeUsername: true,
      },
    });
  }

  private async getProfileData(userId: string) {
    return this.prisma.developerProfile.findUnique({
      where: { userId },
      select: {
        combinedScore: true,
        githubScore: true,
        leetcodeScore: true,
        hireabilityScore: true,
        leaderboardRank: true,
        githubRank: true,
        leetcodeRank: true,
      },
    });
  }

  private async getRecentActivityCounts(userId: string) {
    const now = new Date();
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const oneMonthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [last24Hours, last7Days, last30Days] = await Promise.all([
      this.prisma.userActivity.count({
        where: { userId, timestamp: { gte: oneDayAgo } },
      }),
      this.prisma.userActivity.count({
        where: { userId, timestamp: { gte: oneWeekAgo } },
      }),
      this.prisma.userActivity.count({
        where: { userId, timestamp: { gte: oneMonthAgo } },
      }),
    ]);

    return { last24Hours, last7Days, last30Days };
  }

  private async getTotalActivityCount(userId: string): Promise<number> {
    return (this.prisma as any).userActivity.count({ where: { userId } });
  }

  private async getAchievementCount(_userId: string): Promise<number> {
    // This would be calculated based on various criteria
    // For now, return a placeholder
    return 0;
  }

  private countConnectedPlatforms(user: any): number {
    let count = 0;
    if (user?.githubUsername) count++;
    if (user?.leetcodeUsername) count++;
    return count;
  }

  private countConnectedPlatformsFromProjection(projection: any): number {
    let count = 0;
    if (projection.githubUsername) count++;
    if (projection.leetcodeUsername) count++;
    return count;
  }

  private async getPlatformBreakdown(userId: string) {
    const breakdown = await (this.prisma as any).userActivity.groupBy({
      by: ["platform"],
      where: { userId },
      _count: { platform: true },
      _sum: { score: true },
    });

    return breakdown.map((item) => ({
      platform: item.platform,
      count: item._count.platform,
      totalScore: item._sum.score || 0,
    }));
  }

  private async getCategoryBreakdown(userId: string) {
    const breakdown = await (this.prisma as any).userActivity.groupBy({
      by: ["category"],
      where: { userId },
      _count: { category: true },
      _sum: { score: true },
    });

    return breakdown.map((item) => ({
      category: item.category,
      count: item._count.category,
      totalScore: item._sum.score || 0,
    }));
  }

  private async getRecentActivitiesData(userId: string, limit: number) {
    const activities = await this.prisma.userActivity.findMany({
      where: { userId },
      orderBy: { timestamp: "desc" },
      take: limit,
    });

    return activities.map(this.formatActivity);
  }

  private async getTimeBasedActivityStats(userId: string) {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const activities = await this.prisma.userActivity.findMany({
      where: {
        userId,
        timestamp: { gte: thirtyDaysAgo },
      },
    });

    return {
      totalActivities: activities.length,
      averagePerDay: Math.round(activities.length / 30),
      mostActiveDay: this.findMostActiveDay(activities),
      mostActiveHour: this.findMostActiveHour(activities),
    };
  }

  private formatActivity(activity: any) {
    return {
      id: activity.id,
      platform: activity.platform,
      type: activity.type,
      title: activity.title,
      description: activity.description,
      url: activity.url,
      timestamp: activity.timestamp,
      score: activity.score,
      category: activity.category,
      difficulty: activity.difficulty,
      tags: activity.tags,
    };
  }

  private getPeriodDays(period: string): number {
    switch (period) {
      case "7d":
        return 7;
      case "30d":
        return 30;
      case "90d":
        return 90;
      case "1y":
        return 365;
      default:
        return 30;
    }
  }

  private generateDailyActivityChart(activities: any[], days: number) {
    const dailyMap = new Map<string, number>();

    // Initialize all days with 0
    for (let i = 0; i < days; i++) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split("T")[0];
      dailyMap.set(dateStr, 0);
    }

    // Count activities per day
    activities.forEach((activity) => {
      const dateStr = activity.timestamp.toISOString().split("T")[0];
      if (dailyMap.has(dateStr)) {
        dailyMap.set(dateStr, dailyMap.get(dateStr)! + 1);
      }
    });

    return Array.from(dailyMap.entries())
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  private calculatePlatformDistribution(activities: any[]) {
    if (activities.length === 0) return [];

    const distribution = new Map<string, number>();

    activities.forEach((activity) => {
      const current = distribution.get(activity.platform) || 0;
      distribution.set(activity.platform, current + 1);
    });

    return Array.from(distribution.entries()).map(([platform, count]) => ({
      platform,
      count,
      percentage: Math.round((count / activities.length) * 100),
    }));
  }

  private calculateCategoryDistribution(activities: any[]) {
    if (activities.length === 0) return [];

    const distribution = new Map<string, number>();

    activities.forEach((activity) => {
      const current = distribution.get(activity.category) || 0;
      distribution.set(activity.category, current + 1);
    });

    return Array.from(distribution.entries()).map(([category, count]) => ({
      category,
      count,
      percentage: Math.round((count / activities.length) * 100),
    }));
  }

  private calculateScoreProgression(activities: any[], _days: number) {
    const dailyScores = new Map<string, number>();

    activities.forEach((activity) => {
      const dateStr = activity.timestamp.toISOString().split("T")[0];
      const current = dailyScores.get(dateStr) || 0;
      dailyScores.set(dateStr, current + activity.score);
    });

    let cumulativeScore = 0;
    return Array.from(dailyScores.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, score]) => {
        cumulativeScore += score;
        return { date, dailyScore: score, cumulativeScore };
      });
  }

  private calculateStreakData(activities: any[]) {
    if (activities.length === 0) {
      return { current: 0, longest: 0, dates: [] };
    }

    const activityDates = new Set(
      activities.map(
        (activity) => activity.timestamp.toISOString().split("T")[0],
      ),
    );

    const sortedDates = Array.from(activityDates).sort();

    let currentStreak = 0;
    let longestStreak = 0;
    let tempStreak = 1;
    const streakDates: string[] = [];

    // Calculate current streak from today backwards
    const today = new Date().toISOString().split("T")[0];
    const checkDate = new Date();

    while (true) {
      const dateStr = checkDate.toISOString().split("T")[0];
      if (activityDates.has(dateStr)) {
        currentStreak++;
        streakDates.unshift(dateStr);
      } else if (dateStr !== today) {
        break;
      }

      checkDate.setDate(checkDate.getDate() - 1);
      if (currentStreak > 365) break; // Safety limit
    }

    // Calculate longest streak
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
      dates: streakDates,
    };
  }

  private extractGithubLanguages(githubStats: any) {
    if (!githubStats || !githubStats.topLanguages) return [];
    return githubStats.topLanguages;
  }

  private extractLeetcodeSkills(leetcodeStats: any) {
    if (!leetcodeStats || !leetcodeStats.skillStats) return [];
    return leetcodeStats.skillStats;
  }

  private async getSkillBasedActivity(userId: string) {
    // Get activities grouped by tags (which represent skills)
    const activities = await this.prisma.userActivity.findMany({
      where: { userId },
      select: { tags: true, score: true, timestamp: true },
    });

    const skillActivity = new Map<string, { count: number; score: number }>();

    activities.forEach((activity) => {
      activity.tags.forEach((tag) => {
        const current = skillActivity.get(tag) || { count: 0, score: 0 };
        skillActivity.set(tag, {
          count: current.count + 1,
          score: current.score + activity.score,
        });
      });
    });

    return Array.from(skillActivity.entries())
      .map(([skill, data]) => ({ skill, ...data }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 20);
  }

  private async getPlatformStats(userId: string, platform: string) {
    const activities = await this.prisma.userActivity.findMany({
      where: { userId, platform },
    });

    return {
      platform,
      activities: activities.length,
      score: activities.reduce((sum, activity) => sum + activity.score, 0),
      categories: [...new Set(activities.map((a) => a.category))],
      lastActivity:
        activities.length > 0
          ? Math.max(...activities.map((a) => a.timestamp.getTime()))
          : null,
    };
  }

  private async calculateAchievements(_userId: string) {
    // This would implement a comprehensive achievement system
    // For now, return placeholder data
    return {
      total: 0,
      recent: [],
      categories: {
        github: 0,
        leetcode: 0,
        streaks: 0,
        milestones: 0,
      },
    };
  }

  private generateHeatmapData(activities: any[], year: number) {
    const heatmapData = new Map<string, number>();

    // Initialize all days of the year
    const startDate = new Date(year, 0, 1);
    const endDate = new Date(year, 11, 31);

    for (
      let d = new Date(startDate);
      d <= endDate;
      d.setDate(d.getDate() + 1)
    ) {
      const dateStr = d.toISOString().split("T")[0];
      heatmapData.set(dateStr, 0);
    }

    // Count activities per day
    activities.forEach((activity) => {
      const dateStr = activity.timestamp.toISOString().split("T")[0];
      if (heatmapData.has(dateStr)) {
        heatmapData.set(dateStr, heatmapData.get(dateStr)! + 1);
      }
    });

    return Array.from(heatmapData.entries()).map(([date, count]) => ({
      date,
      count,
      level: this.getHeatmapLevel(count),
    }));
  }

  private getHeatmapLevel(count: number): number {
    if (count === 0) return 0;
    if (count <= 2) return 1;
    if (count <= 5) return 2;
    if (count <= 10) return 3;
    return 4;
  }

  private async calculatePerformanceTrends(
    userId: string,
    metric: string,
    days: number,
  ) {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const activities = await this.prisma.userActivity.findMany({
      where: {
        userId,
        timestamp: { gte: startDate },
      },
      orderBy: { timestamp: "asc" },
    });

    switch (metric) {
      case "score":
        return this.calculateScoreProgression(activities, days);
      case "activity":
        return this.generateDailyActivityChart(activities, days);
      case "streak":
        return this.calculateStreakTrends(activities, days);
      default:
        return [];
    }
  }

  private calculateStreakTrends(activities: any[], days: number) {
    // Calculate daily streak values over the period
    const dailyStreaks = [];
    const activityDates = new Set(
      activities.map((a) => a.timestamp.toISOString().split("T")[0]),
    );

    for (let i = 0; i < days; i++) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split("T")[0];

      // Calculate streak up to this date
      let streak = 0;
      const checkDate = new Date(date);

      while (activityDates.has(checkDate.toISOString().split("T")[0])) {
        streak++;
        checkDate.setDate(checkDate.getDate() - 1);
      }

      dailyStreaks.unshift({ date: dateStr, streak });
    }

    return dailyStreaks;
  }

  private findMostActiveDay(activities: any[]): string {
    const dayCount = new Map<string, number>();

    activities.forEach((activity) => {
      const day = activity.timestamp.toLocaleDateString("en-US", {
        weekday: "long",
      });
      dayCount.set(day, (dayCount.get(day) || 0) + 1);
    });

    let mostActiveDay = "Monday";
    let maxCount = 0;

    dayCount.forEach((count, day) => {
      if (count > maxCount) {
        maxCount = count;
        mostActiveDay = day;
      }
    });

    return mostActiveDay;
  }

  private findMostActiveHour(activities: any[]): number {
    const hourCount = new Map<number, number>();

    activities.forEach((activity) => {
      const hour = activity.timestamp.getHours();
      hourCount.set(hour, (hourCount.get(hour) || 0) + 1);
    });

    let mostActiveHour = 12;
    let maxCount = 0;

    hourCount.forEach((count, hour) => {
      if (count > maxCount) {
        maxCount = count;
        mostActiveHour = hour;
      }
    });

    return mostActiveHour;
  }
}
