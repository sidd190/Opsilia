import { Injectable, NestMiddleware, Logger } from "@nestjs/common";
import { Request, Response, NextFunction } from "express";
import { PrismaService } from "../../database/prisma.service";
import { RedisService } from "../../redis/redis.service";

interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    [key: string]: any;
  };
}

@Injectable()
export class ActivityTrackerMiddleware implements NestMiddleware {
  private readonly logger = new Logger(ActivityTrackerMiddleware.name);
  private readonly ACTIVITY_CACHE_TTL = 5 * 60; // 5 minutes cache
  private readonly DB_UPDATE_INTERVAL = 30 * 60 * 1000; // Update DB every 30 minutes

  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
  ) {}

  async use(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    // Only track activity for authenticated users
    if (!req.user?.id) {
      return next();
    }

    const userId = req.user.id;
    const now = new Date();

    try {
      // Track activity in Redis for fast access
      await this.trackActivityInRedis(userId, now);

      // Periodically update database (throttled to avoid excessive writes)
      await this.maybeUpdateDatabase(userId, now);
    } catch (error: any) {
      // Don't block the request if activity tracking fails
      this.logger.warn(`Failed to track activity for user ${userId}:`, error);
    }

    next();
  }

  private async trackActivityInRedis(
    userId: string,
    timestamp: Date,
  ): Promise<void> {
    const key = `user:activity:${userId}`;

    try {
      // Store last activity timestamp in Redis
      await this.redis.setex(
        key,
        this.ACTIVITY_CACHE_TTL,
        timestamp.toISOString(),
      );

      // Also track daily activity count
      const dailyKey = `user:activity:daily:${userId}:${this.getDayKey(timestamp)}`;
      await this.redis.incr(dailyKey);
      await this.redis.expire(dailyKey, 24 * 60 * 60); // Expire after 24 hours
    } catch (error: any) {
      this.logger.warn(
        `Failed to track activity in Redis for user ${userId}:`,
        error,
      );
    }
  }

  private async maybeUpdateDatabase(
    userId: string,
    timestamp: Date,
  ): Promise<void> {
    const lastUpdateKey = `user:activity:db_update:${userId}`;

    try {
      // Check when we last updated the database for this user
      const lastUpdate = await this.redis.get(lastUpdateKey);
      const lastUpdateTime = lastUpdate ? new Date(lastUpdate) : null;

      // Only update database if it's been more than the update interval
      if (
        !lastUpdateTime ||
        timestamp.getTime() - lastUpdateTime.getTime() >=
          this.DB_UPDATE_INTERVAL
      ) {
        // Update user's lastLoginAt in database
        await this.prisma.user.update({
          where: { id: userId },
          data: { lastLoginAt: timestamp },
        });

        // Mark that we've updated the database
        await this.redis.setex(
          lastUpdateKey,
          Math.floor(this.DB_UPDATE_INTERVAL / 1000),
          timestamp.toISOString(),
        );

        this.logger.debug(`Updated database activity for user ${userId}`);
      }
    } catch (error: any) {
      this.logger.warn(
        `Failed to update database activity for user ${userId}:`,
        error,
      );
    }
  }

  private getDayKey(date: Date): string {
    return date.toISOString().split("T")[0]; // YYYY-MM-DD format
  }

  // Helper method to check if user is currently active
  async isUserActive(userId: string): Promise<boolean> {
    try {
      const key = `user:activity:${userId}`;
      const lastActivity = await this.redis.get(key);

      if (!lastActivity) return false;

      const lastActivityTime = new Date(lastActivity);
      const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

      return lastActivityTime > twentyFourHoursAgo;
    } catch (error: any) {
      this.logger.warn(`Failed to check user activity for ${userId}:`, error);
      return false;
    }
  }

  // Get user's daily activity count
  async getDailyActivityCount(
    userId: string,
    date: Date = new Date(),
  ): Promise<number> {
    try {
      const dailyKey = `user:activity:daily:${userId}:${this.getDayKey(date)}`;
      const count = await this.redis.get(dailyKey);
      return count ? parseInt(count) : 0;
    } catch (error: any) {
      this.logger.warn(
        `Failed to get daily activity count for ${userId}:`,
        error,
      );
      return 0;
    }
  }

  // Get user's last activity timestamp
  async getLastActivity(userId: string): Promise<Date | null> {
    try {
      const key = `user:activity:${userId}`;
      const lastActivity = await this.redis.get(key);
      return lastActivity ? new Date(lastActivity) : null;
    } catch (error: any) {
      this.logger.warn(`Failed to get last activity for ${userId}:`, error);
      return null;
    }
  }

  // Batch method to check activity for multiple users
  async getUsersActivity(
    userIds: string[],
  ): Promise<Map<string, { isActive: boolean; lastActivity: Date | null }>> {
    const results = new Map();

    try {
      // Build Redis keys for all users
      const keys = userIds.map((id) => `user:activity:${id}`);

      // Get all activity timestamps in one Redis call
      const activities = await this.redis.mget(...keys);

      // Process results
      userIds.forEach((userId, index) => {
        const lastActivityStr = activities[index];
        const lastActivity = lastActivityStr ? new Date(lastActivityStr) : null;
        const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
        const isActive = lastActivity
          ? lastActivity > twentyFourHoursAgo
          : false;

        results.set(userId, { isActive, lastActivity });
      });
    } catch (error: any) {
      this.logger.warn("Failed to get batch user activity:", error);

      // Return default values on error
      userIds.forEach((userId) => {
        results.set(userId, { isActive: false, lastActivity: null });
      });
    }

    return results;
  }
}
