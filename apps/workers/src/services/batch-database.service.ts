import { Injectable, Logger, OnModuleDestroy } from "@nestjs/common";
import { PrismaClient } from "@repo/database";
import { dbShardManager } from "../config/database-sharding";

interface BatchUserProfile {
  userId: string;
  githubStats?: any;
  githubScore?: number;
  leetcodeStats?: any;
  leetcodeScore?: number;
  combinedScore?: number;
  retryCount?: number;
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
  externalId?: string; // Platform-specific ID for deduplication
  retryCount?: number;
}

/**
 * Batch database service for efficient bulk operations
 * Migrated from singleton pattern to NestJS dependency injection
 */
@Injectable()
export class BatchDatabaseService implements OnModuleDestroy {
  private readonly logger = new Logger(BatchDatabaseService.name);
  private intervalId: NodeJS.Timeout | null = null;
  private profileBatch: BatchUserProfile[] = [];
  private activityBatch: BatchActivity[] = [];
  private batchSize = 50;
  private flushInterval = 5000; // 5 seconds
  private lastFlush = Date.now();
  private maxRetries = 3;

  constructor() {
    this.startBatchProcessor();
  }

  async onModuleDestroy() {
    await this.shutdown();
  }

  private startBatchProcessor(): void {
    this.intervalId = setInterval(() => {
      if (Date.now() - this.lastFlush > this.flushInterval) {
        this.flushBatches().catch((error) => {
          this.logger.error("Batch flush failed:", error);
        });
      }
    }, 1000);
  }

  async shutdown(): Promise<void> {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    await this.forceFlush();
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

    this.logger.log(`Flushing ${batch.length} profile updates`);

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
      this.profileBatch = this.profileBatch.slice(batch.length);
      this.logger.log(`Successfully flushed ${batch.length} profile updates`);
    } catch (error) {
      this.logger.error("Profile batch flush failed:", error);
      const retriableItems = batch.filter(
        (item) => (item.retryCount || 0) < this.maxRetries,
      );
      retriableItems.forEach(
        (item) => (item.retryCount = (item.retryCount || 0) + 1),
      );
      // Re-add retriable items to batch for next flush attempt
      this.profileBatch.unshift(...retriableItems);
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

    this.logger.log(`Flushing ${batch.length} activities`);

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
      this.logger.log(`Successfully flushed ${batch.length} activities`);
    } catch (error) {
      this.logger.error("Activity batch flush failed:", error);
      // Re-add failed items to batch for retry with retry limit
      const retriableItems = batch.filter(
        (item) => (item.retryCount || 0) < this.maxRetries,
      );
      retriableItems.forEach(
        (item) => (item.retryCount = (item.retryCount || 0) + 1),
      );
      this.activityBatch.unshift(...retriableItems);
    }
  }

  /**
   * Process batch activities on a database shard.
   *
   * DEDUPLICATION NOTE:
   * - skipDuplicates: true only prevents duplicates for records WITH externalId
   *   (protected by partial unique index in database)
   * - Records WITHOUT externalId can still be duplicated in batch operations
   *   See USERACTIVITY_DEDUPLICATION_GUIDE.md for details
   *
   * @param shard - Prisma client for the shard
   * @param activities - Batch of activities to insert
   */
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
        externalId: activity.externalId,
        createdAt: new Date(),
      })),
      skipDuplicates: true, // Only works for unique constraints (externalId IS NOT NULL)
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
