import { Redis } from "ioredis";

export interface RedisInstance {
  client: Redis;
}

export interface CacheOptions {
  ttl?: number;
  prefix?: string;
}

export interface RedisHealthCheck {
  status: "healthy" | "unhealthy";
  latency?: number;
  error?: string;
}
