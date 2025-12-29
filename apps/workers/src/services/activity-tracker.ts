import { redis, CACHE_TTL } from "../config/redis";
import { logger } from "../config/logger";
import { prisma } from "@repo/database";

export interface DetailedActivity {
  id: string;
  userId: string;
  platform: "github" | "leetcode";
  type: string;
  title: string;
  description: string;
  url?: string;
  metadata: Record<string, any>;
  timestamp: Date;
  score: number;
  category: string;
  difficulty?: "easy" | "medium" | "hard";
  tags: string[];
  externalId?: string; // Platform-specific ID for deduplication
}

export interface ActivitySummary {
  totalActivities: number;
  last24Hours: number;
  last7Days: number;
  last30Days: number;
  byPlatform: {
    github: number;
    leetcode: number;
  };
  byCategory: Record<string, number>;
  topCategories: { category: string; count: number }[];
  recentActivities: DetailedActivity[];
  streakData: {
    currentStreak: number;
    longestStreak: number;
    streakDates: string[];
  };
}

export class ActivityTrackerService {
  private readonly ACTIVITY_CACHE_KEY = "activity:detailed";
  private readonly SUMMARY_CACHE_KEY = "activity:summary";

  async trackActivity(activity: Omit<DetailedActivity, "id">): Promise<void> {
    try {
      // Generate unique ID with more entropy to prevent collisions
      const timestamp = Date.now();
      const random = Math.random().toString(36).substring(2, 8);
      const activityId = `${activity.platform}_${activity.userId}_${activity.type}_${timestamp}_${random}`;

      const detailedActivity: DetailedActivity = {
        ...activity,
        id: activityId,
      };

      // Store in database
      await this.saveActivityToDatabase(detailedActivity);

      // Cache recent activities
      await this.cacheRecentActivity(detailedActivity);

      // Invalidate summary cache
      await this.invalidateSummaryCache(activity.userId);

      logger.debug(
        `Activity tracked: ${activity.type} for user ${activity.userId}`,
      );
    } catch (error: any) {
      logger.error(
        `Failed to track activity for user ${activity.userId}:`,
        error,
      );
    }
  }

  async getDetailedActivitySummary(
    userId: string,
    useCache = true,
  ): Promise<ActivitySummary> {
    const cacheKey = `${this.SUMMARY_CACHE_KEY}:${userId}`;

    if (useCache) {
      const cached = await redis.get(cacheKey);
      if (cached) {
        logger.debug(`Cache hit for activity summary: ${userId}`);
        return JSON.parse(cached);
      }
    }

    logger.info(`Generating detailed activity summary for user: ${userId}`);

    try {
      const summary = await this.generateActivitySummary(userId);

      // Cache the summary
      await redis.setex(
        cacheKey,
        CACHE_TTL.ACTIVITY_SUMMARY,
        JSON.stringify(summary),
      );

      return summary;
    } catch (error: any) {
      logger.error(
        `Failed to generate activity summary for user ${userId}:`,
        error,
      );
      throw error;
    }
  }

  async getRecentActivities(
    userId: string,
    limit = 50,
  ): Promise<DetailedActivity[]> {
    const cacheKey = `${this.ACTIVITY_CACHE_KEY}:recent:${userId}`;

    try {
      // Try cache first
      const cached = await redis.lrange(cacheKey, 0, limit - 1);
      if (cached.length > 0) {
        return cached.map((item) => JSON.parse(item));
      }

      // Fallback to database
      return await this.getActivitiesFromDatabase(userId, limit);
    } catch (error: any) {
      logger.error(
        `Failed to get recent activities for user ${userId}:`,
        error,
      );
      return [];
    }
  }

  async getActivityByDateRange(
    userId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<DetailedActivity[]> {
    try {
      const activities = await prisma.userActivity.findMany({
        where: {
          userId,
          timestamp: {
            gte: startDate,
            lte: endDate,
          },
        },
        orderBy: {
          timestamp: "desc",
        },
        take: 1000, // Limit to prevent memory issues
      });

      return activities.map(this.mapDatabaseActivityToDetailed);
    } catch (error: any) {
      logger.error(
        `Failed to get activities by date range for user ${userId}:`,
        error,
      );
      return [];
    }
  }

  async getActivityStats(userId: string): Promise<{
    dailyStats: { date: string; count: number; score: number }[];
    weeklyStats: { week: string; count: number; score: number }[];
    monthlyStats: { month: string; count: number; score: number }[];
  }> {
    try {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const activities = await this.getActivityByDateRange(
        userId,
        thirtyDaysAgo,
        new Date(),
      );

      return {
        dailyStats: this.generateDailyStats(activities),
        weeklyStats: this.generateWeeklyStats(activities),
        monthlyStats: this.generateMonthlyStats(activities),
      };
    } catch (error: any) {
      logger.error(`Failed to get activity stats for user ${userId}:`, error);
      return { dailyStats: [], weeklyStats: [], monthlyStats: [] };
    }
  }

  /**
   * Save activity to database with deduplication handling.
   *
   * DEDUPLICATION STRATEGY:
   * - Activities WITH externalId: Database-level protection via partial unique index
   *   (see migration: 20251229234015_fix_useractivity_unique_constraint)
   * - Activities WITHOUT externalId: Currently relies on P2002 error handling
   *   TODO: Add explicit deduplication check before insert for NULL externalId records
   *   See USERACTIVITY_DEDUPLICATION_GUIDE.md for recommended implementation
   *
   * @param activity - Activity to save
   */
  private async saveActivityToDatabase(
    activity: DetailedActivity,
  ): Promise<void> {
    try {
      await prisma.userActivity.create({
        data: {
          id: activity.id,
          userId: activity.userId,
          platform: activity.platform,
          type: activity.type,
          title: activity.title,
          description: activity.description,
          url: activity.url,
          metadata: activity.metadata,
          timestamp: activity.timestamp,
          score: activity.score,
          category: activity.category,
          difficulty: activity.difficulty,
          tags: activity.tags,
          externalId: activity.externalId,
        },
      });
    } catch (error: any) {
      // Handle duplicate key errors gracefully
      // Note: P2002 only catches duplicates for records WITH externalId (partial unique index)
      // Records WITHOUT externalId can still be duplicated - see TODO above
      if (error.code === "P2002") {
        logger.warn(`Duplicate activity ID ${activity.id}, skipping save`);
        return;
      }
      logger.error(`Failed to save activity to database:`, error);
      throw error;
    }
  }

  private async cacheRecentActivity(activity: DetailedActivity): Promise<void> {
    const cacheKey = `${this.ACTIVITY_CACHE_KEY}:recent:${activity.userId}`;

    try {
      // Add to the beginning of the list
      await redis.lpush(cacheKey, JSON.stringify(activity));

      // Keep only the most recent 100 activities
      await redis.ltrim(cacheKey, 0, 99);

      // Set expiration
      await redis.expire(cacheKey, CACHE_TTL.RECENT_ACTIVITIES);
    } catch (error: any) {
      logger.warn(
        `Failed to cache recent activity for user ${activity.userId}:`,
        error,
      );
    }
  }

  private async invalidateSummaryCache(userId: string): Promise<void> {
    const cacheKey = `${this.SUMMARY_CACHE_KEY}:${userId}`;
    await redis.del(cacheKey);
  }

  private async generateActivitySummary(
    userId: string,
  ): Promise<ActivitySummary> {
    const now = new Date();
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const oneMonthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    // Use database aggregation for counts instead of loading all activities
    const [
      totalCount,
      last24HourCount,
      last7DayCount,
      last30DayCount,
      platformCounts,
      categoryCounts,
      recentActivities,
      last30DayActivities,
    ] = await Promise.all([
      // Total activity count
      prisma.userActivity.count({ where: { userId } }),

      // Time-based counts using database aggregation
      prisma.userActivity.count({
        where: { userId, timestamp: { gte: oneDayAgo } },
      }),
      prisma.userActivity.count({
        where: { userId, timestamp: { gte: oneWeekAgo } },
      }),
      prisma.userActivity.count({
        where: { userId, timestamp: { gte: oneMonthAgo } },
      }),

      // Platform distribution using groupBy
      prisma.userActivity.groupBy({
        by: ["platform"],
        where: { userId },
        _count: { platform: true },
      }),

      // Category distribution using groupBy
      prisma.userActivity.groupBy({
        by: ["category"],
        where: { userId },
        _count: { category: true },
        orderBy: { _count: { category: "desc" } },
        take: 10, // Top 10 categories only
      }),

      // Recent activities (only 20 needed)
      this.getActivitiesFromDatabase(userId, 20),

      // Last 30 days activities for streak calculation (only dates needed)
      prisma.userActivity.findMany({
        where: { userId, timestamp: { gte: oneMonthAgo } },
        select: { timestamp: true },
        orderBy: { timestamp: "desc" },
      }),
    ]);

    // Convert platform counts to expected format
    const byPlatform = {
      github:
        platformCounts.find((p) => p.platform === "github")?._count.platform ||
        0,
      leetcode:
        platformCounts.find((p) => p.platform === "leetcode")?._count
          .platform || 0,
    };

    // Convert category counts to expected format
    const byCategory: Record<string, number> = {};
    const topCategories = categoryCounts.map((c) => {
      byCategory[c.category] = c._count.category;
      return { category: c.category, count: c._count.category };
    });

    // Calculate streak data (only using timestamps, not full activity objects)
    const streakData = this.calculateStreakData(last30DayActivities);

    return {
      totalActivities: totalCount,
      last24Hours: last24HourCount,
      last7Days: last7DayCount,
      last30Days: last30DayCount,
      byPlatform,
      byCategory,
      topCategories,
      recentActivities,
      streakData,
    };
  }

  private async getActivitiesFromDatabase(
    userId: string,
    limit: number,
  ): Promise<DetailedActivity[]> {
    try {
      const activities = await prisma.userActivity.findMany({
        where: { userId },
        orderBy: { timestamp: "desc" },
        take: limit,
      });

      return activities.map(this.mapDatabaseActivityToDetailed);
    } catch (error: any) {
      logger.error(
        `Failed to get activities from database for user ${userId}:`,
        error,
      );
      return [];
    }
  }

  private mapDatabaseActivityToDetailed(dbActivity: any): DetailedActivity {
    return {
      id: dbActivity.id,
      userId: dbActivity.userId,
      platform: dbActivity.platform,
      type: dbActivity.type,
      title: dbActivity.title,
      description: dbActivity.description,
      url: dbActivity.url,
      metadata: dbActivity.metadata || {},
      timestamp: dbActivity.timestamp,
      score: dbActivity.score,
      category: dbActivity.category,
      difficulty: dbActivity.difficulty,
      tags: dbActivity.tags || [],
    };
  }

  private calculateStreakData(activities: { timestamp: Date }[]): {
    currentStreak: number;
    longestStreak: number;
    streakDates: string[];
  } {
    if (activities.length === 0) {
      return { currentStreak: 0, longestStreak: 0, streakDates: [] };
    }

    // Group activities by date
    const activityDates = new Set(
      activities.map(
        (activity) => activity.timestamp.toISOString().split("T")[0],
      ),
    );

    const sortedDates = Array.from(activityDates).sort();

    let currentStreak = 0;
    let longestStreak = 0;
    let tempStreak = 1;
    let streakDates: string[] = [];

    // Calculate current streak (from today backwards)
    const today = new Date().toISOString().split("T")[0];
    let checkDate = new Date();

    while (true) {
      const dateStr = checkDate.toISOString().split("T")[0];
      if (activityDates.has(dateStr)) {
        currentStreak++;
        streakDates.unshift(dateStr);
      } else if (dateStr !== today) {
        // Break if we hit a day without activity (unless it's today)
        break;
      }

      checkDate.setDate(checkDate.getDate() - 1);

      // Safety limit
      if (currentStreak > 365) break;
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
      currentStreak,
      longestStreak,
      streakDates,
    };
  }

  private generateDailyStats(
    activities: DetailedActivity[],
  ): { date: string; count: number; score: number }[] {
    const dailyMap = new Map<string, { count: number; score: number }>();

    activities.forEach((activity) => {
      const date = activity.timestamp.toISOString().split("T")[0];
      const existing = dailyMap.get(date) || { count: 0, score: 0 };
      dailyMap.set(date, {
        count: existing.count + 1,
        score: existing.score + activity.score,
      });
    });

    return Array.from(dailyMap.entries())
      .map(([date, stats]) => ({ date, ...stats }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  private generateWeeklyStats(
    activities: DetailedActivity[],
  ): { week: string; count: number; score: number }[] {
    const weeklyMap = new Map<string, { count: number; score: number }>();

    activities.forEach((activity) => {
      const date = new Date(activity.timestamp);
      const weekStart = new Date(date);
      weekStart.setDate(date.getDate() - date.getDay()); // Start of week (Sunday)
      const week = weekStart.toISOString().split("T")[0];

      const existing = weeklyMap.get(week) || { count: 0, score: 0 };
      weeklyMap.set(week, {
        count: existing.count + 1,
        score: existing.score + activity.score,
      });
    });

    return Array.from(weeklyMap.entries())
      .map(([week, stats]) => ({ week, ...stats }))
      .sort((a, b) => a.week.localeCompare(b.week));
  }

  private generateMonthlyStats(
    activities: DetailedActivity[],
  ): { month: string; count: number; score: number }[] {
    const monthlyMap = new Map<string, { count: number; score: number }>();

    activities.forEach((activity) => {
      const date = new Date(activity.timestamp);
      const month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

      const existing = monthlyMap.get(month) || { count: 0, score: 0 };
      monthlyMap.set(month, {
        count: existing.count + 1,
        score: existing.score + activity.score,
      });
    });

    return Array.from(monthlyMap.entries())
      .map(([month, stats]) => ({ month, ...stats }))
      .sort((a, b) => a.month.localeCompare(b.month));
  }
}
