import { redis, CACHE_TTL } from "../config/redis";
import { logger } from "../config/logger";
import { DomainEvent, EventType } from "../events/event-types";
import { EventConsumer, EventHandler } from "../events/event-consumer";
import { generateToken } from "@repo/utils";

export class StreamProcessor {
  private consumers: EventConsumer[] = [];
  private isRunning = false;

  async start(): Promise<void> {
    if (this.isRunning) return;

    logger.debug("Starting stream processors...");
    this.isRunning = true;

    // Initialize specialized processors
    this.consumers = [
      this.createRealTimeAnalyticsProcessor(),
      this.createLeaderboardProcessor(),
      this.createAchievementProcessor(),
      this.createNotificationProcessor(),
    ];

    // Start all processors
    await Promise.all(this.consumers.map((consumer) => consumer.start()));

    logger.debug("All stream processors started successfully");
  }

  async stop(): Promise<void> {
    if (!this.isRunning) return;

    logger.info("Stopping stream processors...");
    this.isRunning = false;

    await Promise.all(this.consumers.map((consumer) => consumer.stop()));
    this.consumers = [];

    logger.info("All stream processors stopped");
  }

  private createRealTimeAnalyticsProcessor(): EventConsumer {
    const consumer = new EventConsumer({
      groupName: "realtime-analytics",
      consumerName: `analytics-${process.pid}`,
      streams: ["events:global"],
      batchSize: 100,
      blockTime: 1000,
    });

    // Register handlers for analytics
    consumer.on(EventType.GITHUB_COMMIT, new RealTimeMetricsHandler());
    consumer.on(EventType.GITHUB_PR_OPENED, new RealTimeMetricsHandler());
    consumer.on(
      EventType.LEETCODE_PROBLEM_SOLVED,
      new RealTimeMetricsHandler(),
    );
    consumer.on(EventType.SCORE_UPDATED, new RealTimeMetricsHandler());

    return consumer;
  }

  private createLeaderboardProcessor(): EventConsumer {
    const consumer = new EventConsumer({
      groupName: "leaderboard-processor",
      consumerName: `leaderboard-${process.pid}`,
      streams: ["events:global"],
      batchSize: 50,
      blockTime: 2000,
    });

    consumer.on(EventType.SCORE_UPDATED, new LeaderboardUpdateHandler());
    consumer.on(
      EventType.COMBINED_SCORE_CALCULATED,
      new LeaderboardUpdateHandler(),
    );

    return consumer;
  }

  private createAchievementProcessor(): EventConsumer {
    const consumer = new EventConsumer({
      groupName: "achievement-processor",
      consumerName: `achievement-${process.pid}`,
      streams: ["events:user:*"],
      batchSize: 20,
      blockTime: 1000,
    });

    consumer.on(EventType.STREAK_EXTENDED, new AchievementDetectionHandler());
    consumer.on(
      EventType.SCORE_MILESTONE_REACHED,
      new AchievementDetectionHandler(),
    );
    consumer.on(EventType.GITHUB_COMMIT, new AchievementDetectionHandler());
    consumer.on(
      EventType.LEETCODE_PROBLEM_SOLVED,
      new AchievementDetectionHandler(),
    );

    return consumer;
  }

  private createNotificationProcessor(): EventConsumer {
    const consumer = new EventConsumer({
      groupName: "notification-processor",
      consumerName: `notification-${process.pid}`,
      streams: ["events:user:*"],
      batchSize: 30,
      blockTime: 1000,
    });

    consumer.on(EventType.RANK_IMPROVED, new NotificationHandler());
    consumer.on(EventType.STREAK_ACHIEVED, new NotificationHandler());
    consumer.on(EventType.BADGE_UNLOCKED, new NotificationHandler());
    consumer.on(EventType.MILESTONE_ACHIEVED, new NotificationHandler());

    return consumer;
  }
}

// Real-time metrics handler
class RealTimeMetricsHandler implements EventHandler {
  async handle(event: DomainEvent): Promise<void> {
    const pipeline = redis.pipeline();
    const now = Date.now();
    const minute = Math.floor(now / 60000) * 60000; // Round to minute
    const hour = Math.floor(now / 3600000) * 3600000; // Round to hour

    // Update real-time counters
    pipeline.hincrby("metrics:realtime", "total_events", 1);
    pipeline.hincrby("metrics:realtime", `events_${event.type}`, 1);
    // Track unique active users with HyperLogLog
    pipeline.pfadd("metrics:realtime:active_users", event.userId);

    // Time-based metrics
    pipeline.hincrby(`metrics:minute:${minute}`, "events", 1);
    pipeline.hincrby(`metrics:hour:${hour}`, "events", 1);
    pipeline.expire(`metrics:minute:${minute}`, CACHE_TTL.METRICS_MINUTE);
    pipeline.expire(`metrics:hour:${hour}`, CACHE_TTL.METRICS_HOUR);

    // Platform-specific metrics
    if (event.metadata.platform) {
      pipeline.hincrby(
        "metrics:realtime",
        `platform_${event.metadata.platform}`,
        1,
      );
      pipeline.hincrby(
        `metrics:platform:${event.metadata.platform}:${hour}`,
        "events",
        1,
      );
      pipeline.expire(
        `metrics:platform:${event.metadata.platform}:${hour}`,
        86400 * 7,
      );
    }

    // User activity tracking
    pipeline.setex(`user:active:${event.userId}`, CACHE_TTL.USER_ACTIVE, "1");
    pipeline.hincrby(`user:metrics:${event.userId}`, "total_events", 1);
    pipeline.hincrby(`user:metrics:${event.userId}`, `events_${event.type}`, 1);

    await pipeline.exec();

    // Update global activity feed
    await this.updateGlobalActivityFeed(event);
  }

  private async updateGlobalActivityFeed(event: DomainEvent): Promise<void> {
    const feedEntry = {
      id: event.id,
      type: event.type,
      userId: event.userId,
      timestamp: event.timestamp.toISOString(),
      data: event.data,
      platform: event.metadata.platform,
    };

    // Add to global activity feed
    await redis.lpush("feed:global:activity", JSON.stringify(feedEntry));
    await redis.ltrim("feed:global:activity", 0, 999); // Keep last 1000 activities

    // Add to platform-specific feeds
    if (event.metadata.platform) {
      const platformFeed = `feed:${event.metadata.platform}:activity`;
      await redis.lpush(platformFeed, JSON.stringify(feedEntry));
      await redis.ltrim(platformFeed, 0, 499); // Keep last 500 activities per platform
    }
  }
}

// Leaderboard update handler
class LeaderboardUpdateHandler implements EventHandler {
  async handle(event: DomainEvent): Promise<void> {
    if (
      event.type !== EventType.SCORE_UPDATED &&
      event.type !== EventType.COMBINED_SCORE_CALCULATED
    ) {
      return;
    }

    const { platform, newScore } = event.data;

    // Update sorted sets for leaderboards
    const pipeline = redis.pipeline();

    switch (platform) {
      case "github":
        pipeline.zadd("leaderboard:github", newScore, event.userId);
        break;
      case "leetcode":
        pipeline.zadd("leaderboard:leetcode", newScore, event.userId);
        break;
      case "combined":
        pipeline.zadd("leaderboard:combined", newScore, event.userId);
        break;
    }

    await pipeline.exec();

    // Calculate new rank
    const newRank = await this.calculateRank(event.userId, platform, newScore);

    // Publish rank change event if rank improved
    if (newRank) {
      await this.publishRankChangeEvent(event.userId, platform, newRank);
    }

    // Update leaderboard cache
    await this.updateLeaderboardCache(platform);
  }

  private async calculateRank(
    userId: string,
    platform: string,
    score: number,
  ): Promise<number | null> {
    const leaderboardKey = `leaderboard:${platform}`;

    // Get user's rank (0-based, so add 1)
    const rank = await redis.zrevrank(leaderboardKey, userId);

    return rank !== null ? rank + 1 : null;
  }

  private async publishRankChangeEvent(
    userId: string,
    platform: string,
    newRank: number,
  ): Promise<void> {
    // This would publish a rank change event
    // Implementation depends on your event publishing system
    logger.info(
      `User ${userId} rank changed to ${newRank} in ${platform} leaderboard`,
    );
  }

  private async updateLeaderboardCache(platform: string): Promise<void> {
    const leaderboardKey = `leaderboard:${platform}`;
    const cacheKey = `cache:leaderboard:${platform}:top100`;

    // Get top 100 users
    const topUsers = await redis.zrevrange(leaderboardKey, 0, 99, "WITHSCORES");

    // Format for cache
    const leaderboard = [];
    for (let i = 0; i < topUsers.length; i += 2) {
      leaderboard.push({
        userId: topUsers[i],
        score: parseInt(topUsers[i + 1]),
        rank: Math.floor(i / 2) + 1,
      });
    }

    // Cache leaderboard data
    await redis.setex(
      cacheKey,
      CACHE_TTL.LEADERBOARD,
      JSON.stringify(leaderboard),
    );
  }
}

// Achievement detection handler
class AchievementDetectionHandler implements EventHandler {
  async handle(event: DomainEvent): Promise<void> {
    const achievements = await this.detectAchievements(event);

    for (const achievement of achievements) {
      await this.unlockAchievement(event.userId, achievement);
    }
  }

  private async detectAchievements(event: DomainEvent): Promise<Achievement[]> {
    const achievements: Achievement[] = [];
    const userMetrics = await redis.hgetall(`user:metrics:${event.userId}`);

    switch (event.type) {
      case EventType.GITHUB_COMMIT:
        achievements.push(...(await this.checkCommitAchievements(userMetrics)));
        break;
      case EventType.LEETCODE_PROBLEM_SOLVED:
        achievements.push(
          ...(await this.checkProblemSolvingAchievements(userMetrics)),
        );
        break;
      case EventType.STREAK_EXTENDED:
        achievements.push(...(await this.checkStreakAchievements(event.data)));
        break;
    }

    return achievements;
  }

  private async checkCommitAchievements(
    metrics: Record<string, string>,
  ): Promise<Achievement[]> {
    const achievements: Achievement[] = [];
    const totalCommits = parseInt(metrics.events_github_commit || "0");

    const commitMilestones = [10, 50, 100, 500, 1000, 5000];

    for (const milestone of commitMilestones) {
      if (totalCommits >= milestone) {
        achievements.push({
          id: `commits_${milestone}`,
          title: `${milestone} Commits`,
          description: `Made ${milestone} commits`,
          type: "milestone",
          platform: "github",
          points: milestone / 10,
        });
      }
    }

    return achievements;
  }

  private async checkProblemSolvingAchievements(
    metrics: Record<string, string>,
  ): Promise<Achievement[]> {
    const achievements: Achievement[] = [];
    const totalProblems = parseInt(
      metrics.events_leetcode_problem_solved || "0",
    );

    const problemMilestones = [10, 50, 100, 250, 500, 1000];

    for (const milestone of problemMilestones) {
      if (totalProblems >= milestone) {
        achievements.push({
          id: `problems_${milestone}`,
          title: `${milestone} Problems Solved`,
          description: `Solved ${milestone} LeetCode problems`,
          type: "milestone",
          platform: "leetcode",
          points: milestone / 5,
        });
      }
    }

    return achievements;
  }

  private async checkStreakAchievements(
    streakData: any,
  ): Promise<Achievement[]> {
    const achievements: Achievement[] = [];
    const streakLength = streakData.streakLength;

    const streakMilestones = [7, 30, 100, 365];

    for (const milestone of streakMilestones) {
      if (streakLength >= milestone) {
        achievements.push({
          id: `streak_${milestone}`,
          title: `${milestone} Day Streak`,
          description: `Maintained coding activity for ${milestone} consecutive days`,
          type: "streak",
          platform: "combined",
          points: milestone,
        });
      }
    }

    return achievements;
  }

  private async unlockAchievement(
    userId: string,
    achievement: Achievement,
  ): Promise<void> {
    const achievementKey = `achievements:${userId}`;

    // Check if already unlocked
    const isUnlocked = await redis.sismember(achievementKey, achievement.id);
    if (isUnlocked) return;

    // Unlock achievement
    await redis.sadd(achievementKey, achievement.id);

    // Store achievement details
    await redis.hset(`achievement:${achievement.id}:${userId}`, {
      title: achievement.title,
      description: achievement.description,
      type: achievement.type,
      platform: achievement.platform,
      points: achievement.points.toString(),
      unlockedAt: new Date().toISOString(),
    });

    logger.info(
      `Achievement unlocked for user ${userId}: ${achievement.title}`,
    );

    // Publish achievement event
    // This would trigger notifications, etc.
  }
}

// Notification handler
class NotificationHandler implements EventHandler {
  async handle(event: DomainEvent): Promise<void> {
    const notification = await this.createNotification(event);

    if (notification) {
      await this.sendNotification(event.userId, notification);
    }
  }

  private async createNotification(
    event: DomainEvent,
  ): Promise<Notification | null> {
    switch (event.type) {
      case EventType.RANK_IMPROVED:
        return {
          type: "rank_improved",
          title: "Rank Improved!",
          message: `You've moved up to rank #${event.data.newRank}`,
          priority: "high",
        };

      case EventType.STREAK_ACHIEVED:
        return {
          type: "streak_achieved",
          title: "Streak Achievement!",
          message: `${event.data.streakLength} day coding streak achieved!`,
          priority: "medium",
        };

      case EventType.BADGE_UNLOCKED:
        return {
          type: "badge_unlocked",
          title: "New Badge Unlocked!",
          message: `You've earned the "${event.data.badgeName}" badge`,
          priority: "medium",
        };

      default:
        return null;
    }
  }

  private async sendNotification(
    userId: string,
    notification: Notification,
  ): Promise<void> {
    // Store notification with CUID2 (short-lived, better collision resistance)
    const notificationId = generateToken();

    await redis.hset(`notification:${notificationId}`, {
      userId,
      type: notification.type,
      title: notification.title,
      message: notification.message,
      priority: notification.priority,
      createdAt: new Date().toISOString(),
      read: "false",
    });

    // Add to user's notification list
    await redis.lpush(`notifications:${userId}`, notificationId);
    await redis.ltrim(`notifications:${userId}`, 0, 99); // Keep last 100 notifications

    // Publish to real-time channel
    await redis.publish(
      `notifications:${userId}`,
      JSON.stringify({
        id: notificationId,
        ...notification,
        timestamp: new Date().toISOString(),
      }),
    );

    logger.debug(`Notification sent to user ${userId}: ${notification.title}`);
  }
}

// Type definitions
interface Achievement {
  id: string;
  title: string;
  description: string;
  type: "milestone" | "streak" | "badge" | "special";
  platform: "github" | "leetcode" | "combined";
  points: number;
}

interface Notification {
  type: string;
  title: string;
  message: string;
  priority: "low" | "medium" | "high";
}
