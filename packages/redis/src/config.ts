import { Redis, RedisOptions } from "ioredis";

export interface RedisConfig {
  host?: string;
  port?: number;
  url?: string;
  maxRetriesPerRequest?: number | null;
  enableReadyCheck?: boolean;
  retryDelayOnFailover?: number;
  lazyConnect?: boolean;
}

/**
 * Create Redis configuration from environment variables
 */
export function createRedisConfig(
  options: Partial<RedisConfig> = {},
): RedisOptions {
  // Support both REDIS_URL and REDIS_HOST/REDIS_PORT patterns
  const redisUrl = process.env.REDIS_URL;
  const redisHost = process.env.REDIS_HOST || "localhost";
  const redisPort = parseInt(process.env.REDIS_PORT || "6379");

  const baseConfig: RedisOptions = {
    retryDelayOnFailover: 100,
    lazyConnect: true,
    ...options,
  };

  if (redisUrl && !options.host && !options.port) {
    // Use URL if provided and no explicit host/port
    return {
      ...baseConfig,
      ...parseRedisUrl(redisUrl),
    };
  }

  // Use host/port configuration
  return {
    ...baseConfig,
    host: options.host || redisHost,
    port: options.port || redisPort,
  };
}

/**
 * Create Redis instance with BullMQ-compatible configuration
 */
export function createBullMQRedis(options: Partial<RedisConfig> = {}): Redis {
  const config = createRedisConfig({
    maxRetriesPerRequest: null, // Required for BullMQ
    enableReadyCheck: false, // Required for BullMQ
    ...options,
  });

  return new Redis(config);
}

/**
 * Create standard Redis instance
 */
export function createRedis(options: Partial<RedisConfig> = {}): Redis {
  const config = createRedisConfig(options);
  return new Redis(config);
}

/**
 * Parse Redis URL into connection options
 */
function parseRedisUrl(url: string): Partial<RedisOptions> {
  try {
    const parsed = new URL(url);
    return {
      host: parsed.hostname,
      port: parseInt(parsed.port) || 6379,
      ...(parsed.password && { password: parsed.password }),
      ...(parsed.pathname.length > 1 && {
        db: parseInt(parsed.pathname.slice(1)),
      }),
    };
  } catch (error) {
    throw new Error(`Invalid Redis URL: ${url}`);
  }
}
