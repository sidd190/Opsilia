/*  */ import { NestFactory } from "@nestjs/core";
import { AppModule } from "../../app.module";
import { PrismaService } from "../../database/prisma.service";
import { Logger } from "@nestjs/common";
import Redis from "ioredis";

/**
 * Script to populate the username Bloom filter with existing usernames
 * Run with: npx ts-node apps/api/src/users/scripts/populate-username-bloom-filter.ts
 */
async function populateUsernameBloomFilter() {
  const logger = new Logger("PopulateUsernameBloomFilter");

  logger.log("Starting username Bloom filter population...");

  const app = await NestFactory.createApplicationContext(AppModule);
  const prisma = app.get(PrismaService);

  // Connect to Redis
  const redis = new Redis(process.env.REDIS_URL || "redis://localhost:6379");

  const BLOOM_FILTER_KEY = "bloom:usernames";
  const BATCH_SIZE = 1000;

  try {
    // Get total count
    const totalUsers = await prisma.user.count({
      where: { username: { not: null } },
    });

    logger.log(`Found ${totalUsers} users with usernames`);

    let processed = 0;
    let page = 0;

    while (processed < totalUsers) {
      // Fetch batch of usernames
      const users = await prisma.user.findMany({
        where: { username: { not: null } },
        select: { username: true },
        skip: page * BATCH_SIZE,
        take: BATCH_SIZE,
      });

      if (users.length === 0) break;

      // Add to Bloom filter
      const pipeline = redis.pipeline();

      for (const user of users) {
        if (user.username) {
          const positions = getUsernameBitPositions(user.username);
          positions.forEach((pos) => {
            pipeline.setbit(BLOOM_FILTER_KEY, pos, 1);
          });
        }
      }

      await pipeline.exec();

      processed += users.length;
      page++;

      logger.log(
        `Processed ${processed}/${totalUsers} usernames (${Math.round((processed / totalUsers) * 100)}%)`,
      );
    }

    logger.log("✅ Username Bloom filter populated successfully!");

    // Get stats
    const exists = await redis.exists(BLOOM_FILTER_KEY);
    logger.log(`Bloom filter exists: ${exists === 1}`);
    logger.log(`Estimated size: ~1.2MB`);
  } catch (error) {
    logger.error("❌ Error populating Bloom filter:", error);
    throw error;
  } finally {
    await redis.quit();
    await app.close();
  }
}

/**
 * Get bit positions for username in Bloom filter (3 hash functions)
 */
function getUsernameBitPositions(username: string): number[] {
  const size = 10000000; // 10 million bits (~1.2MB)
  return [
    hash(username, 0) % size,
    hash(username, 1) % size,
    hash(username, 2) % size,
  ];
}

/**
 * Hash function for bloom filter (FNV-1a)
 */
function hash(str: string, seed: number = 0): number {
  let hash = 2166136261 ^ seed;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash +=
      (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
  }
  return hash >>> 0;
}

// Run the script
populateUsernameBloomFilter()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
