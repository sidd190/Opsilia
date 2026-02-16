import { PrismaClient } from "@repo/database";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import { logger } from "./logger";

interface ShardConfig {
  id: string;
  connectionString: string;
  userRange: { min: number; max: number };
  isActive: boolean;
}

export class DatabaseShardManager {
  private static instance: DatabaseShardManager;
  private shards: Map<string, PrismaClient> = new Map();
  private pools: Map<string, pg.Pool> = new Map();
  private shardConfigs: ShardConfig[] = [];
  private defaultShard: PrismaClient;
  private defaultPool: pg.Pool;

  private constructor() {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL environment variable is not set");
    }

    const pool = new pg.Pool({ connectionString });
    const adapter = new PrismaPg(pool);
    this.defaultShard = new PrismaClient({ adapter });
    this.defaultPool = pool;

    this.initializeShards();
  }

  static getInstance(): DatabaseShardManager {
    if (!DatabaseShardManager.instance) {
      DatabaseShardManager.instance = new DatabaseShardManager();
    }
    return DatabaseShardManager.instance;
  }

  private initializeShards(): void {
    // For now, we'll use a simple hash-based sharding
    // In production, you'd configure multiple database URLs
    const shardCount = parseInt(process.env.DATABASE_SHARD_COUNT || "1");

    // If only one shard is configured, use the default DATABASE_URL
    if (shardCount === 1) {
      const connectionString = process.env.DATABASE_URL;
      if (connectionString) {
        const shardId = "shard_0";
        const pool = new pg.Pool({ connectionString });
        const adapter = new PrismaPg(pool);
        const shard = new PrismaClient({ adapter });

        this.shards.set(shardId, shard);
        this.pools.set(shardId, pool);
        this.shardConfigs.push({
          id: shardId,
          connectionString,
          userRange: { min: 0, max: 999999 },
          isActive: true,
        });

        logger.debug(`Initialized single database shard: ${shardId}`);
      }
      return;
    }

    // For multiple shards, require explicit shard URLs
    for (let i = 0; i < shardCount; i++) {
      const shardId = `shard_${i}`;
      const connectionString = process.env[`DATABASE_SHARD_${i}_URL`];

      if (!connectionString) {
        logger.warn(
          `DATABASE_SHARD_${i}_URL not configured, skipping shard ${i}`,
        );
        continue;
      }

      const pool = new pg.Pool({ connectionString });
      const adapter = new PrismaPg(pool);
      const shard = new PrismaClient({ adapter });

      this.shards.set(shardId, shard);
      this.pools.set(shardId, pool);
      this.shardConfigs.push({
        id: shardId,
        connectionString,
        userRange: {
          min: i * (1000000 / shardCount),
          max: (i + 1) * (1000000 / shardCount) - 1,
        },
        isActive: true,
      });

      logger.debug(`Initialized database shard: ${shardId}`);
    }

    if (this.shards.size === 0) {
      logger.warn("No database shards configured, using default connection");
    } else if (this.shards.size < shardCount) {
      logger.warn(
        `Only ${this.shards.size} of ${shardCount} configured shards are active`,
      );
    }
  }

  getShardForUser(userId: string): PrismaClient {
    if (this.shards.size === 0) {
      return this.defaultShard;
    }

    // Simple hash-based sharding
    const hash = this.hashUserId(userId);
    const shardIndex = hash % this.shards.size;
    const shardId = `shard_${shardIndex}`;

    return this.shards.get(shardId) || this.defaultShard;
  }

  private hashUserId(userId: string): number {
    let hash = 0;
    for (let i = 0; i < userId.length; i++) {
      const char = userId.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash);
  }

  async executeOnAllShards<T>(
    operation: (prisma: PrismaClient) => Promise<T>,
  ): Promise<T[]> {
    const promises: Promise<T>[] = [];

    if (this.shards.size === 0) {
      promises.push(operation(this.defaultShard));
    } else {
      for (const shard of this.shards.values()) {
        promises.push(operation(shard));
      }
    }

    return Promise.all(promises);
  }

  async getShardStats(): Promise<any[]> {
    return this.executeOnAllShards(async (prisma) => {
      const userCount = await prisma.user.count();
      const profileCount = await prisma.developerProfile.count();

      return {
        userCount,
        profileCount,
        connectionState: "connected", // PrismaClient connects lazily on first query
      };
    });
  }

  async disconnect(): Promise<void> {
    const disconnectPromises: Promise<void>[] = [];

    for (const shard of this.shards.values()) {
      disconnectPromises.push(shard.$disconnect());
    }

    if (this.defaultShard) {
      disconnectPromises.push(this.defaultShard.$disconnect());
    }

    await Promise.all(disconnectPromises);
    logger.info("All database shards disconnected");
  }
}

export const dbShardManager = DatabaseShardManager.getInstance();
