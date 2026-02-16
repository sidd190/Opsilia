import { Injectable } from "@nestjs/common";
import { RedisService } from "./service";

@Injectable()
export class OpsiliaProjectFeedCache {
  constructor(private redis: RedisService) {}

  // Project data (5 minutes)
  async setProject(projectId: string, data: any): Promise<void> {
    await this.redis.setex(
      `project:${projectId}`,
      300, // 5 minutes
      JSON.stringify(data),
    );
  }

  async getProject(projectId: string): Promise<any | null> {
    const data = await this.redis.get(`project:${projectId}`);
    return data ? JSON.parse(data) : null;
  }

  async deleteProject(projectId: string): Promise<number> {
    return await this.redis.del(`project:${projectId}`);
  }

  // Vote counts (real-time, no expiration)
  async getVoteCount(projectId: string): Promise<number> {
    return await this.redis
      .getClient()
      .hget(`project:${projectId}:votes`, "count")
      .then((count) => parseInt(count || "0", 10));
  }

  async incrementVoteCount(projectId: string): Promise<number> {
    return await this.redis
      .getClient()
      .hincrby(`project:${projectId}:votes`, "count", 1);
  }

  async setProjectVoteCount(projectId: string, count: number): Promise<void> {
    await this.redis
      .getClient()
      .hset(`project:${projectId}:votes`, "count", count.toString());
  }

  // User votes (session-based)
  async hasUserVoted(userId: string, projectId: string): Promise<boolean> {
    const result = await this.redis
      .getClient()
      .sismember(`user:${userId}:votes`, projectId);
    return result === 1;
  }

  async addUserVote(userId: string, projectId: string): Promise<number> {
    return await this.redis.getClient().sadd(`user:${userId}:votes`, projectId);
  }

  async removeUserVote(userId: string, projectId: string): Promise<number> {
    return await this.redis.getClient().srem(`user:${userId}:votes`, projectId);
  }

  async getUserVotes(userId: string): Promise<string[]> {
    return await this.redis.getClient().smembers(`user:${userId}:votes`);
  }

  // Decrement vote count (for unvote)
  async decrementVoteCount(projectId: string): Promise<number> {
    const newCount = await this.redis
      .getClient()
      .hincrby(`project:${projectId}:votes`, "count", -1);
    return Math.max(0, newCount); // Never go below 0
  }

  // Phase 3.1: Batch vote operations using Redis pipeline
  async batchVoteOperations(
    userId: string,
    projectId: string,
    action: "vote" | "unvote",
    publishData: any,
  ): Promise<{ voteCount: number }> {
    const pipeline = this.redis.pipeline();

    if (action === "vote") {
      // Add user vote
      pipeline.sadd(`user:${userId}:votes`, projectId);
      // Increment vote count
      pipeline.hincrby(`project:${projectId}:votes`, "count", 1);
    } else {
      // Remove user vote
      pipeline.srem(`user:${userId}:votes`, projectId);
      // Decrement vote count
      pipeline.hincrby(`project:${projectId}:votes`, "count", -1);
    }

    // Execute pipeline to get vote count first
    const results = await pipeline.exec();

    if (!results) {
      throw new Error("Pipeline execution failed");
    }

    // Get vote count from results (second operation)
    const voteCountResult = results[1];
    const voteCount = Math.max(0, voteCountResult[1] as number);

    // Now publish with the actual vote count
    await this.redis.publish(
      "vote_updates",
      JSON.stringify({
        ...publishData,
        voteCount,
      }),
    );

    return { voteCount };
  }

  // Rebuild user votes cache from database
  async rebuildUserVotesCache(
    userId: string,
    projectIds: string[],
  ): Promise<void> {
    if (projectIds.length === 0) return;

    const key = `user:${userId}:votes`;

    // Clear existing cache
    await this.redis.del(key);

    // Add all votes (no expiry - votes are permanent)
    await this.redis.getClient().sadd(key, ...projectIds);
  }

  // Sync vote count from database
  async syncVoteCountFromDB(projectId: string, dbCount: number): Promise<void> {
    await this.redis
      .getClient()
      .hset(
        `project:${projectId}:votes`,
        "count",
        dbCount.toString(),
        "lastSync",
        Date.now().toString(),
      );
  }

  // Get cache sync status
  async getCacheSyncStatus(projectId: string): Promise<{
    count: number;
    lastSync: number | null;
    isStale: boolean;
  }> {
    const data = await this.redis
      .getClient()
      .hgetall(`project:${projectId}:votes`);

    const count = parseInt(data.count || "0", 10);
    const lastSync = data.lastSync ? parseInt(data.lastSync, 10) : null;
    const isStale = lastSync ? Date.now() - lastSync > 60000 : true; // Stale after 1 min

    return { count, lastSync, isStale };
  }

  // Weekly rankings (1 hour)
  async setWeeklyRankings(
    year: number,
    week: number,
    rankings: any[],
  ): Promise<void> {
    const key = `weekly_rankings:${year}:${week}`;
    await this.redis.setex(
      key,
      3600, // 1 hour
      JSON.stringify(rankings),
    );
  }

  async getWeeklyRankings(year: number, week: number): Promise<any[] | null> {
    const key = `weekly_rankings:${year}:${week}`;
    const data = await this.redis.get(key);
    return data ? JSON.parse(data) : null;
  }

  async deleteWeeklyRankings(year: number, week: number): Promise<number> {
    const key = `weekly_rankings:${year}:${week}`;
    return await this.redis.del(key);
  }

  // Tech stack filters (10 minutes)
  async setTechStackProjects(
    techStack: string[],
    projectIds: string[],
  ): Promise<void> {
    const key = `tech_stack:${techStack.sort().join(",")}`;
    await this.redis.setex(key, 600, JSON.stringify(projectIds)); // 10 minutes
  }

  async getTechStackProjects(techStack: string[]): Promise<string[] | null> {
    const key = `tech_stack:${techStack.sort().join(",")}`;
    const data = await this.redis.get(key);
    return data ? JSON.parse(data) : null;
  }

  // Cache invalidation helpers
  async invalidateProject(projectId: string): Promise<void> {
    await this.deleteProject(projectId);
  }

  async invalidateWeeklyRankings(year: number, week: number): Promise<void> {
    await this.deleteWeeklyRankings(year, week);
  }

  async invalidateTechStackCache(): Promise<void> {
    // Find all tech stack keys and delete them
    const pattern = "tech_stack:*";
    const keys = await this.redis.findKeysByPattern(pattern);
    if (keys.length > 0) {
      await this.redis.getClient().del(...keys);
    }
  }

  // Generic get method for custom cache keys
  async get(key: string): Promise<string | null> {
    return await this.redis.get(key);
  }

  // Direct Redis client access for advanced operations
  getClient() {
    return this.redis.getClient();
  }

  // Cache warming/preloading
  async preloadWeeklyRankings(
    year: number,
    week: number,
    rankings: any[],
  ): Promise<void> {
    await this.setWeeklyRankings(year, week, rankings);
  }

  async preloadProject(projectId: string, data: any): Promise<void> {
    await this.setProject(projectId, data);
  }

  // Project metadata caching (for vote optimization)
  async setProjectMetadata(
    projectId: string,
    metadata: { weekYear: number; weekNumber: number },
  ): Promise<void> {
    // No expiry - metadata is immutable and never changes
    await this.redis.set(
      `project:${projectId}:metadata`,
      JSON.stringify(metadata),
    );
  }

  async getProjectMetadata(
    projectId: string,
  ): Promise<{ weekYear: number; weekNumber: number } | null> {
    const data = await this.redis.get(`project:${projectId}:metadata`);
    return data ? JSON.parse(data) : null;
  }
}
