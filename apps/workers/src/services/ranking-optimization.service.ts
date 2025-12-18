import { PrismaClient } from "@prisma/client";
import { dbShardManager } from "../config/database-sharding";
import { redis, CACHE_TTL } from "../config/redis";
import { logger } from "../config/logger";

interface RankingEntry {
  userId: string;
  score: number;
  rank: number;
}

interface RankingUpdate {
  userId: string;
  oldScore: number;
  newScore: number;
  category: "github" | "leetcode" | "combined";
}

export class RankingOptimizationService {
  private static instance: RankingOptimizationService;
  private rankingUpdateQueue: RankingUpdate[] = [];
  private isProcessingRankings = false;
  private lastFullRebuild = 0;
  private fullRebuildInterval = 3600000; // 1 hour

  private constructor() {
    this.startRankingProcessor();
    this.scheduleFullRebuild();
  }

  static getInstance(): RankingOptimizationService {
    if (!RankingOptimizationService.instance) {
      RankingOptimizationService.instance = new RankingOptimizationService();
    }
    return RankingOptimizationService.instance;
  }

  private startRankingProcessor(): void {
    // Process ranking updates every 10 seconds
    setInterval(() => {
      if (this.rankingUpdateQueue.length > 0 && !this.isProcessingRankings) {
        this.processRankingUpdates().catch((error) => {
          logger.error("Ranking update processing failed:", error);
        });
      }
    }, 10000);
  }

  private scheduleFullRebuild(): void {
    // Full ranking rebuild every hour
    setInterval(() => {
      this.fullRankingRebuild().catch((error) => {
        logger.error("Full ranking rebuild failed:", error);
      });
    }, this.fullRebuildInterval);
  }

  async queueRankingUpdate(update: RankingUpdate): Promise<void> {
    // Check if user already has a pending update
    const existingIndex = this.rankingUpdateQueue.findIndex(
      (u) => u.userId === update.userId && u.category === update.category,
    );

    if (existingIndex >= 0) {
      // Update the existing entry with new score
      this.rankingUpdateQueue[existingIndex].newScore = update.newScore;
    } else {
      this.rankingUpdateQueue.push(update);
    }

    logger.debug(
      `Queued ranking update for user ${update.userId} (${update.category}): ${update.oldScore} -> ${update.newScore}`,
    );
  }

  private async processRankingUpdates(): Promise<void> {
    if (this.isProcessingRankings || this.rankingUpdateQueue.length === 0)
      return;

    this.isProcessingRankings = true;
    const updates = [...this.rankingUpdateQueue];
    this.rankingUpdateQueue = [];

    logger.debug(`Processing ${updates.length} ranking updates`);

    try {
      // Group updates by category
      const githubUpdates = updates.filter((u) => u.category === "github");
      const leetcodeUpdates = updates.filter((u) => u.category === "leetcode");
      const combinedUpdates = updates.filter((u) => u.category === "combined");

      // Process each category in parallel
      await Promise.all([
        this.processIncrementalRankingUpdates("github", githubUpdates),
        this.processIncrementalRankingUpdates("leetcode", leetcodeUpdates),
        this.processIncrementalRankingUpdates("combined", combinedUpdates),
      ]);

      logger.debug(`Completed ${updates.length} ranking updates`);
    } catch (error) {
      logger.error("Ranking update processing failed:", error);
      // Re-queue failed updates
      this.rankingUpdateQueue.unshift(...updates);
    } finally {
      this.isProcessingRankings = false;
    }
  }

  private async processIncrementalRankingUpdates(
    category: "github" | "leetcode" | "combined",
    updates: RankingUpdate[],
  ): Promise<void> {
    if (updates.length === 0) return;

    const cacheKey = `rankings:${category}`;

    try {
      // Get current rankings from cache
      const cachedRankings = await redis.get(cacheKey);
      let rankings: RankingEntry[] = cachedRankings
        ? JSON.parse(cachedRankings)
        : [];

      // If cache is empty, rebuild from database
      if (rankings.length === 0) {
        rankings = await this.buildRankingsFromDatabase(category);
      }

      // Apply incremental updates
      for (const update of updates) {
        rankings = this.applyIncrementalUpdate(rankings, update);
      }

      // Sort and re-rank
      rankings.sort((a, b) => b.score - a.score);
      rankings.forEach((entry, index) => {
        entry.rank = index + 1;
      });

      // Update cache
      await redis.setex(
        cacheKey,
        CACHE_TTL.DETAILED_STATS,
        JSON.stringify(rankings),
      );

      // Update database with new rankings (batch update)
      await this.updateDatabaseRankings(category, rankings);

      logger.debug(`Updated ${category} rankings for ${updates.length} users`);
    } catch (error) {
      logger.error(`Failed to process ${category} ranking updates:`, error);
      throw error;
    }
  }

  private applyIncrementalUpdate(
    rankings: RankingEntry[],
    update: RankingUpdate,
  ): RankingEntry[] {
    // Find existing entry
    const existingIndex = rankings.findIndex((r) => r.userId === update.userId);

    if (existingIndex >= 0) {
      // Update existing entry
      rankings[existingIndex].score = update.newScore;
    } else {
      // Add new entry
      rankings.push({
        userId: update.userId,
        score: update.newScore,
        rank: 0, // Will be calculated after sorting
      });
    }

    return rankings;
  }

  private async buildRankingsFromDatabase(
    category: "github" | "leetcode" | "combined",
  ): Promise<RankingEntry[]> {
    logger.debug(`Building ${category} rankings from database`);

    const scoreField =
      category === "github"
        ? "githubScore"
        : category === "leetcode"
          ? "leetcodeScore"
          : "combinedScore";

    // Get data from all shards
    const shardResults = await dbShardManager.executeOnAllShards(
      async (prisma) => {
        return prisma.developerProfile.findMany({
          select: {
            userId: true,
            [scoreField]: true,
          },
          where: {
            [scoreField]: {
              gt: 0,
            },
          },
          orderBy: {
            [scoreField]: "desc",
          },
        });
      },
    );

    // Merge results from all shards
    const allProfiles = shardResults.flat();

    // Sort by score and assign ranks
    allProfiles.sort((a, b) => (b[scoreField] || 0) - (a[scoreField] || 0));

    const rankings: RankingEntry[] = allProfiles.map((profile, index) => ({
      userId: profile.userId,
      score: profile[scoreField] || 0,
      rank: index + 1,
    }));

    logger.info(`Built ${category} rankings for ${rankings.length} users`);
    return rankings;
  }

  private async updateDatabaseRankings(
    category: "github" | "leetcode" | "combined",
    rankings: RankingEntry[],
  ): Promise<void> {
    const rankField =
      category === "github"
        ? "githubRank"
        : category === "leetcode"
          ? "leetcodeRank"
          : "leaderboardRank";

    // Group by shard and update in batches
    const shardGroups = new Map<PrismaClient, RankingEntry[]>();

    for (const entry of rankings) {
      const shard = dbShardManager.getShardForUser(entry.userId);
      if (!shardGroups.has(shard)) {
        shardGroups.set(shard, []);
      }
      shardGroups.get(shard)!.push(entry);
    }

    // Update each shard in parallel
    const updatePromises = Array.from(shardGroups.entries()).map(
      ([shard, entries]) => this.updateShardRankings(shard, rankField, entries),
    );

    await Promise.all(updatePromises);
  }

  // Whitelist of allowed rank fields to prevent injection
  private readonly ALLOWED_RANK_FIELDS = new Set([
    "githubRank",
    "leetcodeRank",
    "combinedRank",
    "overallRank",
    "activityRank",
    "contributionRank",
  ]);

  private async updateShardRankings(
    shard: PrismaClient,
    rankField: string,
    entries: RankingEntry[],
  ): Promise<void> {
    // Validate rankField against whitelist
    if (!this.ALLOWED_RANK_FIELDS.has(rankField)) {
      throw new Error(
        `Invalid rank field: ${rankField}. Must be one of: ${Array.from(this.ALLOWED_RANK_FIELDS).join(", ")}`,
      );
    }

    // Group entries by rank value for efficient batch updates
    const rankGroups = new Map<number, string[]>();
    for (const entry of entries) {
      if (!rankGroups.has(entry.rank)) {
        rankGroups.set(entry.rank, []);
      }
      rankGroups.get(entry.rank)!.push(entry.userId);
    }

    // Perform batched updates outside transaction for better performance
    const batchSize = 500; // Larger batch size for updateMany operations
    const updatePromises: Promise<any>[] = [];

    for (const [rank, userIds] of rankGroups) {
      // Split large groups into batches
      for (let i = 0; i < userIds.length; i += batchSize) {
        const batchUserIds = userIds.slice(i, i + batchSize);

        const updatePromise = shard.developerProfile.updateMany({
          where: { userId: { in: batchUserIds } },
          data: { [rankField]: rank },
        });

        updatePromises.push(updatePromise);
      }
    }

    // Execute all batches in parallel
    await Promise.all(updatePromises);
  }

  async fullRankingRebuild(): Promise<void> {
    if (Date.now() - this.lastFullRebuild < this.fullRebuildInterval / 2) {
      return; // Don't rebuild too frequently
    }

    logger.info("Starting full ranking rebuild");
    this.lastFullRebuild = Date.now();

    try {
      // Rebuild all ranking categories
      await Promise.all([
        this.rebuildCategoryRankings("github"),
        this.rebuildCategoryRankings("leetcode"),
        this.rebuildCategoryRankings("combined"),
      ]);

      logger.debug("Full ranking rebuild completed");
    } catch (error) {
      logger.error("Full ranking rebuild failed:", error);
    }
  }

  private async rebuildCategoryRankings(
    category: "github" | "leetcode" | "combined",
  ): Promise<void> {
    const rankings = await this.buildRankingsFromDatabase(category);

    // Update cache
    const cacheKey = `rankings:${category}`;
    await redis.setex(
      cacheKey,
      CACHE_TTL.DETAILED_STATS,
      JSON.stringify(rankings),
    );

    // Update database
    await this.updateDatabaseRankings(category, rankings);

    logger.info(`Rebuilt ${category} rankings for ${rankings.length} users`);
  }

  // Get user's current rank from cache (fast)
  async getUserRank(
    userId: string,
    category: "github" | "leetcode" | "combined",
  ): Promise<number | null> {
    try {
      const cacheKey = `rankings:${category}`;
      const cachedRankings = await redis.get(cacheKey);

      if (cachedRankings) {
        const rankings: RankingEntry[] = JSON.parse(cachedRankings);
        const userEntry = rankings.find((r) => r.userId === userId);
        return userEntry ? userEntry.rank : null;
      }

      return null;
    } catch (error) {
      logger.warn(`Failed to get user rank for ${userId}:`, error);
      return null;
    }
  }

  // Get top N users from cache (fast)
  async getTopUsers(
    category: "github" | "leetcode" | "combined",
    limit = 10,
  ): Promise<RankingEntry[]> {
    try {
      const cacheKey = `rankings:${category}`;
      const cachedRankings = await redis.get(cacheKey);

      if (cachedRankings) {
        const rankings: RankingEntry[] = JSON.parse(cachedRankings);
        return rankings.slice(0, limit);
      }

      return [];
    } catch (error) {
      logger.warn(`Failed to get top users for ${category}:`, error);
      return [];
    }
  }

  // Get ranking statistics
  async getRankingStats(): Promise<any> {
    const stats = {
      queueLength: this.rankingUpdateQueue.length,
      isProcessing: this.isProcessingRankings,
      lastFullRebuild: this.lastFullRebuild,
      categories: {} as any,
    };

    for (const category of ["github", "leetcode", "combined"]) {
      const cacheKey = `rankings:${category}`;
      const cachedRankings = await redis.get(cacheKey);

      if (cachedRankings) {
        const rankings: RankingEntry[] = JSON.parse(cachedRankings);
        stats.categories[category] = {
          totalUsers: rankings.length,
          topScore: rankings[0]?.score || 0,
          lastUpdated: await redis.ttl(cacheKey),
        };
      }
    }

    return stats;
  }
}

export const rankingService = RankingOptimizationService.getInstance();
