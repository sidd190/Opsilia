import { redis } from "../config/redis";
import { logger } from "../config/logger";
import { DomainEvent, EventType } from "../events/event-types";
import { EventHandler } from "../events/event-consumer";

export interface DashboardProjectionData {
  userId: string;

  // Scores
  totalScore: number;
  githubScore: number;
  leetcodeScore: number;
  hireabilityScore: number;

  // Rankings
  overallRank?: number;
  githubRank?: number;
  leetcodeRank?: number;

  // Activity Counts
  totalActivities: number;
  activitiesToday: number;
  activitiesThisWeek: number;
  activitiesThisMonth: number;

  // Streaks
  currentStreak: number;
  longestStreak: number;
  streakDates: string[];

  // Platform Breakdown
  githubActivities: number;
  leetcodeActivities: number;

  // Category Breakdown
  commits: number;
  pullRequests: number;
  issues: number;
  reviews: number;
  problemsSolved: number;
  contestsParticipated: number;

  // Recent Activity
  lastActivityTime: Date;
  lastGithubActivity: Date;
  lastLeetcodeActivity: Date;

  // Metadata
  lastUpdated: Date;
  version: number;
}

export class DashboardProjectionHandler implements EventHandler {
  private readonly PROJECTION_KEY_PREFIX = "projection:dashboard:";
  private readonly GLOBAL_STATS_KEY = "projection:global:stats";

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

  async handle(event: DomainEvent): Promise<void> {
    logger.debug(`Processing dashboard projection for event: ${event.type}`);

    try {
      switch (event.type) {
        case EventType.GITHUB_COMMIT:
          await this.handleGitHubCommit(event);
          break;
        case EventType.GITHUB_PR_OPENED:
        case EventType.GITHUB_PR_MERGED:
          await this.handleGitHubPR(event);
          break;
        case EventType.GITHUB_ISSUE_OPENED:
          await this.handleGitHubIssue(event);
          break;
        case EventType.GITHUB_REVIEW_SUBMITTED:
          await this.handleGitHubReview(event);
          break;
        case EventType.LEETCODE_PROBLEM_SOLVED:
          await this.handleLeetCodeSubmission(event);
          break;
        case EventType.LEETCODE_CONTEST_PARTICIPATED:
          await this.handleLeetCodeContest(event);
          break;
        case EventType.SCORE_UPDATED:
          await this.handleScoreUpdate(event);
          break;
        case EventType.RANK_IMPROVED:
        case EventType.RANK_DROPPED:
          await this.handleRankChange(event);
          break;
        case EventType.STREAK_EXTENDED:
        case EventType.STREAK_BROKEN:
          await this.handleStreakChange(event);
          break;
        default:
          // Handle generic activity
          await this.handleGenericActivity(event);
      }

      await this.updateLastModified(event.userId);
      await this.updateGlobalStats(event);
    } catch (error: any) {
      logger.error(
        `Failed to update dashboard projection for event ${event.id}:`,
        error,
      );
      throw error;
    }
  }

  private async handleGitHubCommit(event: DomainEvent): Promise<void> {
    const key = this.getProjectionKey(event.userId);
    const pipeline = redis.pipeline();

    // Update activity counts
    pipeline.hincrby(key, "totalActivities", 1);
    pipeline.hincrby(key, "githubActivities", 1);
    pipeline.hincrby(key, "commits", 1);

    // Update daily activity
    await this.updateDailyActivity(event.userId, pipeline);

    // Update last activity times
    pipeline.hset(key, "lastActivityTime", event.timestamp.toISOString());
    pipeline.hset(key, "lastGithubActivity", event.timestamp.toISOString());

    // Update streak
    await this.updateStreak(event.userId, event.timestamp, pipeline);

    await pipeline.exec();
  }

  private async handleGitHubPR(event: DomainEvent): Promise<void> {
    const key = this.getProjectionKey(event.userId);
    const pipeline = redis.pipeline();

    pipeline.hincrby(key, "totalActivities", 1);
    pipeline.hincrby(key, "githubActivities", 1);
    pipeline.hincrby(key, "pullRequests", 1);

    await this.updateDailyActivity(event.userId, pipeline);
    pipeline.hset(key, "lastActivityTime", event.timestamp.toISOString());
    pipeline.hset(key, "lastGithubActivity", event.timestamp.toISOString());

    await this.updateStreak(event.userId, event.timestamp, pipeline);
    await pipeline.exec();
  }

  private async handleGitHubIssue(event: DomainEvent): Promise<void> {
    const key = this.getProjectionKey(event.userId);
    const pipeline = redis.pipeline();

    pipeline.hincrby(key, "totalActivities", 1);
    pipeline.hincrby(key, "githubActivities", 1);
    pipeline.hincrby(key, "issues", 1);

    await this.updateDailyActivity(event.userId, pipeline);
    pipeline.hset(key, "lastActivityTime", event.timestamp.toISOString());
    pipeline.hset(key, "lastGithubActivity", event.timestamp.toISOString());

    await this.updateStreak(event.userId, event.timestamp, pipeline);
    await pipeline.exec();
  }

  private async handleGitHubReview(event: DomainEvent): Promise<void> {
    const key = this.getProjectionKey(event.userId);
    const pipeline = redis.pipeline();

    pipeline.hincrby(key, "totalActivities", 1);
    pipeline.hincrby(key, "githubActivities", 1);
    pipeline.hincrby(key, "reviews", 1);

    await this.updateDailyActivity(event.userId, pipeline);
    pipeline.hset(key, "lastActivityTime", event.timestamp.toISOString());
    pipeline.hset(key, "lastGithubActivity", event.timestamp.toISOString());

    await this.updateStreak(event.userId, event.timestamp, pipeline);
    await pipeline.exec();
  }

  private async handleLeetCodeSubmission(event: DomainEvent): Promise<void> {
    const key = this.getProjectionKey(event.userId);
    const pipeline = redis.pipeline();

    pipeline.hincrby(key, "totalActivities", 1);
    pipeline.hincrby(key, "leetcodeActivities", 1);
    pipeline.hincrby(key, "problemsSolved", 1);

    await this.updateDailyActivity(event.userId, pipeline);
    pipeline.hset(key, "lastActivityTime", event.timestamp.toISOString());
    pipeline.hset(key, "lastLeetcodeActivity", event.timestamp.toISOString());

    await this.updateStreak(event.userId, event.timestamp, pipeline);
    await pipeline.exec();
  }

  private async handleLeetCodeContest(event: DomainEvent): Promise<void> {
    const key = this.getProjectionKey(event.userId);
    const pipeline = redis.pipeline();

    pipeline.hincrby(key, "totalActivities", 1);
    pipeline.hincrby(key, "leetcodeActivities", 1);
    pipeline.hincrby(key, "contestsParticipated", 1);

    await this.updateDailyActivity(event.userId, pipeline);
    pipeline.hset(key, "lastActivityTime", event.timestamp.toISOString());
    pipeline.hset(key, "lastLeetcodeActivity", event.timestamp.toISOString());

    await pipeline.exec();
  }

  private async handleScoreUpdate(event: DomainEvent): Promise<void> {
    const key = this.getProjectionKey(event.userId);
    const { platform, newScore } = event.data;

    const pipeline = redis.pipeline();

    switch (platform) {
      case "github":
        pipeline.hset(key, "githubScore", newScore);
        break;
      case "leetcode":
        pipeline.hset(key, "leetcodeScore", newScore);
        break;
      case "combined":
        pipeline.hset(key, "totalScore", newScore);
        break;
    }

    await pipeline.exec();
  }

  private async handleRankChange(event: DomainEvent): Promise<void> {
    const key = this.getProjectionKey(event.userId);
    const { leaderboardType, newRank } = event.data;

    const pipeline = redis.pipeline();

    switch (leaderboardType) {
      case "overall":
        pipeline.hset(key, "overallRank", newRank);
        break;
      case "github":
        pipeline.hset(key, "githubRank", newRank);
        break;
      case "leetcode":
        pipeline.hset(key, "leetcodeRank", newRank);
        break;
    }

    await pipeline.exec();
  }

  private async handleStreakChange(event: DomainEvent): Promise<void> {
    const key = this.getProjectionKey(event.userId);
    const { streakLength, streakType } = event.data;

    if (streakType === "daily") {
      await redis.hset(key, "currentStreak", streakLength);

      // Update longest streak if current is longer
      const longestStreak = await redis.hget(key, "longestStreak");
      if (!longestStreak || streakLength > parseInt(longestStreak)) {
        await redis.hset(key, "longestStreak", streakLength);
      }
    }
  }

  private async handleGenericActivity(event: DomainEvent): Promise<void> {
    const key = this.getProjectionKey(event.userId);
    const pipeline = redis.pipeline();

    pipeline.hincrby(key, "totalActivities", 1);

    if (event.metadata.platform === "github") {
      pipeline.hincrby(key, "githubActivities", 1);
      pipeline.hset(key, "lastGithubActivity", event.timestamp.toISOString());
    } else if (event.metadata.platform === "leetcode") {
      pipeline.hincrby(key, "leetcodeActivities", 1);
      pipeline.hset(key, "lastLeetcodeActivity", event.timestamp.toISOString());
    }

    await this.updateDailyActivity(event.userId, pipeline);
    pipeline.hset(key, "lastActivityTime", event.timestamp.toISOString());

    await this.updateStreak(event.userId, event.timestamp, pipeline);
    await pipeline.exec();
  }

  private async updateDailyActivity(
    userId: string,
    pipeline: any,
  ): Promise<void> {
    const today = new Date().toISOString().split("T")[0];
    const thisWeek = this.getWeekKey(new Date());
    const thisMonth = this.getMonthKey(new Date());

    // Daily activity
    const dailyKey = `activity:daily:${userId}:${today}`;
    pipeline.incr(dailyKey);
    pipeline.expire(dailyKey, 86400 * 7); // Keep for 7 days

    // Weekly activity
    const weeklyKey = `activity:weekly:${userId}:${thisWeek}`;
    pipeline.incr(weeklyKey);
    pipeline.expire(weeklyKey, 86400 * 30); // Keep for 30 days

    // Monthly activity
    const monthlyKey = `activity:monthly:${userId}:${thisMonth}`;
    pipeline.incr(monthlyKey);
    pipeline.expire(monthlyKey, 86400 * 365); // Keep for 1 year

    // Update projection counters
    const projectionKey = this.getProjectionKey(userId);
    pipeline.hincrby(projectionKey, "activitiesToday", 1);
    pipeline.hincrby(projectionKey, "activitiesThisWeek", 1);
    pipeline.hincrby(projectionKey, "activitiesThisMonth", 1);
  }

  private async updateStreak(
    userId: string,
    timestamp: Date,
    pipeline: any,
  ): Promise<void> {
    const today = timestamp.toISOString().split("T")[0];
    const streakKey = `streak:${userId}`;
    const projectionKey = this.getProjectionKey(userId);

    // Use Lua script for atomic streak calculation
    const luaScript = `
      local streakKey = KEYS[1]
      local projectionKey = KEYS[2]
      local today = ARGV[1]
      local expiry = ARGV[2]
      
      -- Add today to streak set
      redis.call('SADD', streakKey, today)
      redis.call('EXPIRE', streakKey, expiry)
      
      -- Get all streak dates and sort them
      local streakDates = redis.call('SMEMBERS', streakKey)
      table.sort(streakDates)
      
      -- Calculate current streak
      local streak = 0
      if #streakDates > 0 then
        -- Check if today is included
        local todayIncluded = false
        for i, date in ipairs(streakDates) do
          if date == today then
            todayIncluded = true
            break
          end
        end
        
        if todayIncluded then
          streak = 1
          -- Count backwards from today
          for i = #streakDates - 1, 1, -1 do
            local currentDate = streakDates[i + 1]
            local prevDate = streakDates[i]
            
            -- Calculate day difference (simplified for consecutive dates)
            local currentYear, currentMonth, currentDay = currentDate:match("(%d+)-(%d+)-(%d+)")
            local prevYear, prevMonth, prevDay = prevDate:match("(%d+)-(%d+)-(%d+)")
            
            local currentTime = os.time({year=currentYear, month=currentMonth, day=currentDay})
            local prevTime = os.time({year=prevYear, month=prevMonth, day=prevDay})
            local dayDiff = (currentTime - prevTime) / 86400
            
            if dayDiff == 1 then
              streak = streak + 1
            else
              break
            end
          end
        end
      end
      
      -- Update streak in projection
      redis.call('HSET', projectionKey, 'currentStreak', streak)
      
      return streak
    `;

    // Execute the Lua script atomically
    pipeline.eval(
      luaScript,
      2,
      streakKey,
      projectionKey,
      today,
      86400 * 365, // 1 year expiry
    );
  }

  private calculateCurrentStreak(sortedDates: string[]): number {
    if (sortedDates.length === 0) return 0;

    let streak = 1;
    const today = new Date().toISOString().split("T")[0];

    // Check if today is included
    if (!sortedDates.includes(today)) return 0;

    // Count backwards from today
    for (let i = sortedDates.length - 2; i >= 0; i--) {
      const currentDate = new Date(sortedDates[i + 1]);
      const prevDate = new Date(sortedDates[i]);

      const dayDiff =
        (currentDate.getTime() - prevDate.getTime()) / (1000 * 60 * 60 * 24);

      if (dayDiff === 1) {
        streak++;
      } else {
        break;
      }
    }

    return streak;
  }

  private async updateLastModified(userId: string): Promise<void> {
    const key = this.getProjectionKey(userId);
    await redis.hset(key, "lastUpdated", new Date().toISOString());

    // Increment version for optimistic locking
    await redis.hincrby(key, "version", 1);
  }

  private async updateGlobalStats(event: DomainEvent): Promise<void> {
    const pipeline = redis.pipeline();

    pipeline.hincrby(this.GLOBAL_STATS_KEY, "totalEvents", 1);
    pipeline.hincrby(this.GLOBAL_STATS_KEY, `events:${event.type}`, 1);
    // Use HyperLogLog for unique user counting
    pipeline.pfadd(`${this.GLOBAL_STATS_KEY}:activeUsers`, event.userId);

    if (event.metadata.platform) {
      pipeline.hincrby(
        this.GLOBAL_STATS_KEY,
        `platform:${event.metadata.platform}`,
        1,
      );
    }

    await pipeline.exec();
  }

  // Public methods for querying projections
  async getProjection(userId: string): Promise<DashboardProjectionData | null> {
    const key = this.getProjectionKey(userId);
    const data = await redis.hgetall(key);

    if (Object.keys(data).length === 0) {
      return null;
    }

    return this.parseProjectionData(userId, data);
  }

  async getMultipleProjections(
    userIds: string[],
  ): Promise<Map<string, DashboardProjectionData>> {
    const pipeline = redis.pipeline();

    userIds.forEach((userId) => {
      pipeline.hgetall(this.getProjectionKey(userId));
    });

    const results = await pipeline.exec();
    const projections = new Map<string, DashboardProjectionData>();

    results?.forEach((result, index) => {
      if (result && result[1] && Object.keys(result[1]).length > 0) {
        const userId = userIds[index];
        projections.set(
          userId,
          this.parseProjectionData(userId, result[1] as Record<string, string>),
        );
      }
    });

    return projections;
  }

  private parseProjectionData(
    userId: string,
    data: Record<string, string>,
  ): DashboardProjectionData {
    return {
      userId,
      totalScore: parseInt(data.totalScore || "0"),
      githubScore: parseInt(data.githubScore || "0"),
      leetcodeScore: parseInt(data.leetcodeScore || "0"),
      hireabilityScore: parseInt(data.hireabilityScore || "0"),
      overallRank: data.overallRank ? parseInt(data.overallRank) : undefined,
      githubRank: data.githubRank ? parseInt(data.githubRank) : undefined,
      leetcodeRank: data.leetcodeRank ? parseInt(data.leetcodeRank) : undefined,
      totalActivities: parseInt(data.totalActivities || "0"),
      activitiesToday: parseInt(data.activitiesToday || "0"),
      activitiesThisWeek: parseInt(data.activitiesThisWeek || "0"),
      activitiesThisMonth: parseInt(data.activitiesThisMonth || "0"),
      currentStreak: parseInt(data.currentStreak || "0"),
      longestStreak: parseInt(data.longestStreak || "0"),
      streakDates: [], // Would need separate query for this
      githubActivities: parseInt(data.githubActivities || "0"),
      leetcodeActivities: parseInt(data.leetcodeActivities || "0"),
      commits: parseInt(data.commits || "0"),
      pullRequests: parseInt(data.pullRequests || "0"),
      issues: parseInt(data.issues || "0"),
      reviews: parseInt(data.reviews || "0"),
      problemsSolved: parseInt(data.problemsSolved || "0"),
      contestsParticipated: parseInt(data.contestsParticipated || "0"),
      lastActivityTime: new Date(data.lastActivityTime || Date.now()),
      lastGithubActivity: new Date(data.lastGithubActivity || Date.now()),
      lastLeetcodeActivity: new Date(data.lastLeetcodeActivity || Date.now()),
      lastUpdated: new Date(data.lastUpdated || Date.now()),
      version: parseInt(data.version || "1"),
    };
  }

  private getProjectionKey(userId: string): string {
    return `${this.PROJECTION_KEY_PREFIX}${userId}`;
  }

  private getWeekKey(date: Date): string {
    const year = date.getFullYear();
    const week = this.getWeekNumber(date);
    return `${year}-W${week}`;
  }

  private getMonthKey(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    return `${year}-${month}`;
  }

  private getWeekNumber(date: Date): number {
    const d = new Date(
      Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()),
    );
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  }

  // Cleanup old projection data
  async cleanup(): Promise<void> {
    // Reset daily counters
    const today = new Date().toISOString().split("T")[0];
    const yesterday = new Date(Date.now() - 86400000)
      .toISOString()
      .split("T")[0];

    if (today !== yesterday) {
      // Reset daily counters for all users
      const userKeys = await this.scanKeys(`${this.PROJECTION_KEY_PREFIX}*`);

      const pipeline = redis.pipeline();
      userKeys.forEach((key) => {
        pipeline.hset(key, "activitiesToday", 0);
      });

      await pipeline.exec();
    }
  }
}
