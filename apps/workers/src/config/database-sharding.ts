import { PrismaClient } from "@prisma/client";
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
  private shardConfigs: ShardConfig[] = [];
  private defaultShard: PrismaClient;

  private constructor() {
    this.initializeShards();
    this.defaultShard = new PrismaClient();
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

    for (let i = 0; i < shardCount; i++) {
      const shardId = `shard_${i}`;
      const connectionString =
        process.env[`DATABASE_SHARD_${i}_URL`] || process.env.DATABASE_URL;

      if (connectionString) {
        const shard = new PrismaClient({
          datasources: {
            db: { url: connectionString },
          },
        });

        this.shards.set(shardId, shard);
        this.shardConfigs.push({
          id: shardId,
          connectionString,
          userRange: {
            min: i * (1000000 / shardCount),
            max: (i + 1) * (1000000 / shardCount) - 1,
          },
          isActive: true,
        });

        logger.info(`Initialized database shard: ${shardId}`);
      }
    }

    if (this.shards.size === 0) {
      logger.warn("No database shards configured, using default connection");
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
        connectionState: prisma.$connect ? "connected" : "disconnected",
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
