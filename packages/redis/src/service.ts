import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { Redis } from "ioredis";
import { createRedis, RedisConfig } from "./config";

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private client: Redis;

  constructor(config?: Partial<RedisConfig>) {
    this.client = createRedis(config);
  }

  async onModuleInit() {
    try {
      await this.client.ping();
    } catch (error) {
      console.error("Failed to connect to Redis:", error);
      throw error;
    }
  }

  async onModuleDestroy() {
    await this.client.quit();
  }

  getClient(): Redis {
    return this.client;
  }

  // Basic operations
  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    if (ttlSeconds) {
      await this.client.set(key, value, "EX", ttlSeconds);
      return;
    }
    await this.client.set(key, value);
  }

  async get(key: string): Promise<string | null> {
    return this.client.get(key);
  }

  /**
   * Atomically get and delete a key.
   * Returns the value if it exists, null otherwise.
   * This is useful for single-use tokens to prevent race conditions.
   *
   * @param key - Redis key to get and delete
   * @returns The value if it exists, null otherwise
   */
  async getdel(key: string): Promise<string | null> {
    return this.client.getdel(key);
  }

  async mget(...keys: string[]): Promise<(string | null)[]> {
    return this.client.mget(...keys);
  }

  async setex(key: string, ttlSeconds: number, value: string): Promise<void> {
    await this.client.setex(key, ttlSeconds, value);
  }

  async del(key: string): Promise<number> {
    return this.client.del(key);
  }

  async exists(key: string): Promise<number> {
    return this.client.exists(key);
  }

  async expire(key: string, seconds: number): Promise<number> {
    return this.client.expire(key, seconds);
  }

  async ttl(key: string): Promise<number> {
    return this.client.ttl(key);
  }

  // Hash operations
  async hgetall(key: string): Promise<Record<string, string>> {
    return this.client.hgetall(key);
  }

  async hset(key: string, field: string, value: string): Promise<number>;
  async hset(key: string, data: Record<string, string>): Promise<number>;
  async hset(
    key: string,
    fieldOrData: string | Record<string, string>,
    value?: string,
  ): Promise<number> {
    if (typeof fieldOrData === "string" && value !== undefined) {
      return this.client.hset(key, fieldOrData, value);
    } else if (typeof fieldOrData === "object") {
      return this.client.hset(key, fieldOrData);
    }
    throw new Error("Invalid arguments for hset");
  }

  async hget(key: string, field: string): Promise<string | null> {
    return this.client.hget(key, field);
  }

  async hincrby(
    key: string,
    field: string,
    increment: number,
  ): Promise<number> {
    return this.client.hincrby(key, field, increment);
  }

  // Set operations
  async sadd(key: string, ...members: string[]): Promise<number> {
    return this.client.sadd(key, ...members);
  }

  async sismember(key: string, member: string): Promise<number> {
    return this.client.sismember(key, member);
  }

  async smembers(key: string): Promise<string[]> {
    return this.client.smembers(key);
  }

  // List operations
  async lpush(key: string, ...values: string[]): Promise<number> {
    return this.client.lpush(key, ...values);
  }

  async rpush(key: string, ...values: string[]): Promise<number> {
    return this.client.rpush(key, ...values);
  }

  async lrange(key: string, start: number, stop: number): Promise<string[]> {
    return this.client.lrange(key, start, stop);
  }

  // Counter operations
  async incr(key: string): Promise<number> {
    return this.client.incr(key);
  }

  async incrby(key: string, increment: number): Promise<number> {
    return this.client.incrby(key, increment);
  }

  // Pattern-based operations
  async findKeysByPattern(pattern: string): Promise<string[]> {
    const keys: string[] = [];
    let cursor = "0";

    do {
      const result = await this.client.scan(
        cursor,
        "MATCH",
        pattern,
        "COUNT",
        100,
      );
      cursor = result[0];
      keys.push(...result[1]);
    } while (cursor !== "0");

    return keys;
  }

  async deleteByPattern(pattern: string): Promise<number> {
    const keys = await this.findKeysByPattern(pattern);
    if (keys.length === 0) {
      return 0;
    }
    return this.client.del(...keys);
  }

  // Pipeline operations
  pipeline() {
    return this.client.pipeline();
  }

  // Pub/Sub operations
  async publish(channel: string, message: string): Promise<number> {
    return this.client.publish(channel, message);
  }

  // Stream operations (for event streaming)
  async xadd(key: string, id: string, ...args: string[]): Promise<string> {
    const result = await this.client.xadd(key, id, ...args);
    return result as string;
  }

  async xread(args: (string | number)[]): Promise<any> {
    return (this.client.xread as any)(...args);
  }

  /**
   * Atomically check and increment a rate limit counter.
   * Uses a Lua script to ensure atomicity and prevent race conditions.
   *
   * **TTL Guarantee**: The script guarantees that TTL is always set:
   * - When limit is exceeded: If key exists but has no expiration (TTL == -1), it sets the TTL
   * - When incrementing: Sets TTL on first increment or if key has no expiration
   *
   * This ensures that negative TTL values (-1 or -2) should never be returned
   * under normal operation. If they occur, it indicates a Redis service issue.
   *
   * @param key - Redis key for the rate limit counter
   * @param limit - Maximum allowed count
   * @param ttlSeconds - Time-to-live in seconds for the counter
   * @returns Object with allowed status, current count, and TTL (should always be positive)
   */
  async checkAndIncrementRateLimit(
    key: string,
    limit: number,
    ttlSeconds: number,
  ): Promise<{ allowed: boolean; count: number; ttl: number }> {
    const script = `
      local current = redis.call('GET', KEYS[1])
      local count = tonumber(current) or 0
      
      if count >= tonumber(ARGV[1]) then
        -- Limit exceeded: ensure TTL is set (fixes potential Redis bugs)
        local ttl = redis.call('TTL', KEYS[1])
        if ttl == -1 then
          -- Key exists but has no expiration - this should not happen, fix it
          redis.call('EXPIRE', KEYS[1], ARGV[2])
          ttl = tonumber(ARGV[2])
        end
        return {0, count, ttl}
      end
      
      local newCount = redis.call('INCR', KEYS[1])
      -- Always ensure TTL is set: on first increment OR if key has no expiration
      local currentTtl = redis.call('TTL', KEYS[1])
      if newCount == 1 or currentTtl == -1 then
        redis.call('EXPIRE', KEYS[1], ARGV[2])
      end
      local ttl = redis.call('TTL', KEYS[1])
      return {1, newCount, ttl}
    `;

    const result = (await this.client.eval(
      script,
      1,
      key,
      limit.toString(),
      ttlSeconds.toString(),
    )) as [number, number, number];

    return {
      allowed: result[0] === 1,
      count: result[1],
      ttl: result[2],
    };
  }
}
