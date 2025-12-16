import { PrismaClient } from "@prisma/client";
import { dbShardManager } from "../config/database-sharding";
import { logger } from "../config/logger";

interface BatchUserProfile {
  userId: string;
  githubStats?: any;
  githubScore?: number;
  leetcodeStats?: any;
  leetcodeScore?: number;
  combinedScore?: number;
}

interface BatchActivity {
  userId: string;
  platform: string;
  type: string;
  title: string;
  description: string;
  url?: string;
  metadata: any;
  timestamp: Date;
  score: number;
  category: string;
  difficulty?: string;
  tags: string[];
}

export class BatchDatabaseService {
  private static instance: BatchDatabaseService;
  private profileBatch: BatchUserProfile[] = [];
  private activityBatch: BatchActivity[] = [];
  private batchSize = 50;
  private flushInterval = 5000; // 5 seconds
  private lastFlush = Date.now();

  private constructor() {
    this.startBatchProcessor();
  }

  static getInstance(): BatchDatabaseService {
    if (!BatchDatabaseService.instance) {
      BatchDatabaseService.instance = new BatchDatabaseService();
    }
    return BatchDatabaseService.instance;
  }

  private startBatchProcessor(): void {
    setInterval(() => {
      if (Date.now() - this.lastFlush > this.flushInterval) {
        this.flushBatches().catch((error) => {
          logger.error("Batch flush failed:", error);
        });
      }
    }, 1000);
  }

  async addProfileUpdate(profile: BatchUserProfile): Promise<void> {
    // Check if user already in batch, update if exists
    const existingIndex = this.profileBatch.findIndex(
      (p) => p.userId === profile.userId,
    );
    if (existingIndex >= 0) {
      this.profileBatch[existingIndex] = {
        ...this.profileBatch[existingIndex],
        ...profile,
      };
    } else {
      this.profileBatch.push(profile);
    }

    // Flush if batch is full
    if (this.profileBatch.length >= this.batchSize) {
      await this.flushProfileBatch();
    }
  }

  async addActivityBatch(activities: BatchActivity[]): Promise<void> {
    this.activityBatch.push(...activities);

    // Flush if batch is full
    if (this.activityBatch.length >= this.batchSize * 2) {
      await this.flushActivityBatch();
    }
  }

  private async flushBatches(): Promise<void> {
    const promises: Promise<void>[] = [];

    if (this.profileBatch.length > 0) {
      promises.push(this.flushProfileBatch());
    }

    if (this.activityBatch.length > 0) {
      promises.push(this.flushActivityBatch());
    }

    if (promises.length > 0) {
      await Promise.all(promises);
      this.lastFlush = Date.now();
    }
  }

  private async flushProfileBatch(): Promise<void> {
    if (this.profileBatch.length === 0) return;

    const batch = [...this.profileBatch];
    this.profileBatch = [];

    logger.info(`🔄 Flushing ${batch.length} profile updates`);

    try {
      // Group by shard
      const shardGroups = new Map<PrismaClient, BatchUserProfile[]>();

      for (const profile of batch) {
        const shard = dbShardManager.getShardForUser(profile.userId);
        if (!shardGroups.has(shard)) {
          shardGroups.set(shard, []);
        }
        shardGroups.get(shard)!.push(profile);
      }

      // Process each shard in parallel
      const shardPromises = Array.from(shardGroups.entries()).map(
        ([shard, profiles]) =>
          this.processBatchProfilesOnShard(shard, profiles),
      );

      await Promise.all(shardPromises);
      logger.info(`✅ Successfully flushed ${batch.length} profile updates`);
    } catch (error) {
      logger.error("Profile batch flush failed:", error);
      // Re-add failed items to batch for retry
      this.profileBatch.unshift(...batch);
    }
  }

  private async processBatchProfilesOnShard(
    shard: PrismaClient,
    profiles: BatchUserProfile[],
  ): Promise<void> {
    // Use transaction for consistency
    await shard.$transaction(async (tx) => {
      // Batch upsert profiles
      for (const profile of profiles) {
        await tx.developerProfile.upsert({
          where: { userId: profile.userId },
          create: {
            userId: profile.userId,
            githubStats: profile.githubStats || {},
            githubScore: profile.githubScore || 0,
            leetcodeStats: profile.leetcodeStats || {},
            leetcodeScore: profile.leetcodeScore || 0,
            combinedScore: profile.combinedScore || 0,
            githubAnalyzedAt: profile.githubStats ? new Date() : undefined,
            leetcodeAnalyzedAt: profile.leetcodeStats ? new Date() : undefined,
            lastAnalyzedAt: new Date(),
          },
          update: {
            ...(profile.githubStats && {
              githubStats: profile.githubStats,
              githubScore: profile.githubScore || 0,
              githubAnalyzedAt: new Date(),
            }),
            ...(profile.leetcodeStats && {
              leetcodeStats: profile.leetcodeStats,
              leetcodeScore: profile.leetcodeScore || 0,
              leetcodeAnalyzedAt: new Date(),
            }),
            ...(profile.combinedScore !== undefined && {
              combinedScore: profile.combinedScore,
            }),
            lastAnalyzedAt: new Date(),
          },
        });
      }
    });
  }

  private async flushActivityBatch(): Promise<void> {
    if (this.activityBatch.length === 0) return;

    const batch = [...this.activityBatch];
    this.activityBatch = [];

    logger.info(`🔄 Flushing ${batch.length} activities`);

    try {
      // Group by shard
      const shardGroups = new Map<PrismaClient, BatchActivity[]>();

      for (const activity of batch) {
        const shard = dbShardManager.getShardForUser(activity.userId);
        if (!shardGroups.has(shard)) {
          shardGroups.set(shard, []);
        }
        shardGroups.get(shard)!.push(activity);
      }

      // Process each shard in parallel
      const shardPromises = Array.from(shardGroups.entries()).map(
        ([shard, activities]) =>
          this.processBatchActivitiesOnShard(shard, activities),
      );

      await Promise.all(shardPromises);
      logger.info(`✅ Successfully flushed ${batch.length} activities`);
    } catch (error) {
      logger.error("Activity batch flush failed:", error);
      // Re-add failed items to batch for retry
      this.activityBatch.unshift(...batch);
    }
  }

  private async processBatchActivitiesOnShard(
    shard: PrismaClient,
    activities: BatchActivity[],
  ): Promise<void> {
    // Use createMany for bulk insert
    await shard.userActivity.createMany({
      data: activities.map((activity) => ({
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
        createdAt: new Date(),
      })),
      skipDuplicates: true,
    });
  }

  // Force flush all batches (for testing or shutdown)
  async forceFlush(): Promise<void> {
    await this.flushBatches();
  }

  // Get batch statistics
  getBatchStats(): {
    profileBatchSize: number;
    activityBatchSize: number;
    lastFlush: number;
  } {
    return {
      profileBatchSize: this.profileBatch.length,
      activityBatchSize: this.activityBatch.length,
      lastFlush: this.lastFlush,
    };
  }
}

export const batchDbService = BatchDatabaseService.getInstance();
