import { createBullMQRedis } from "@repo/redis";

// Create Redis instance optimized for BullMQ
const redis = createBullMQRedis();

export { redis };

// Re-export shared constants and utilities
export { CACHE_TTL, REDIS_KEYS } from "@repo/redis";
