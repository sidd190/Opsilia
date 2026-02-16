import { Injectable } from "@nestjs/common";
import { RedisService } from "./service";

@Injectable()
export class RateLimiterService {
  constructor(private redis: RedisService) {}

  /**
   * Check and increment rate limit
   * Returns: { allowed: boolean, remaining: number, resetAt: number }
   */
  async checkRateLimit(
    userId: string,
    action: string,
    limit: number = 10,
    windowSeconds: number = 60,
  ): Promise<{ allowed: boolean; remaining: number; resetAt: number }> {
    const key = `rate_limit:${action}:${userId}`;

    const result = await this.redis.checkAndIncrementRateLimit(
      key,
      limit,
      windowSeconds,
    );

    return {
      allowed: result.allowed,
      remaining: Math.max(0, limit - result.count),
      resetAt: Date.now() + result.ttl * 1000,
    };
  }

  /**
   * Get current rate limit status without incrementing
   */
  async getRateLimitStatus(
    userId: string,
    action: string,
    limit: number = 10,
  ): Promise<{ count: number; remaining: number; ttl: number }> {
    const key = `rate_limit:${action}:${userId}`;

    const count = parseInt((await this.redis.get(key)) || "0", 10);
    const ttl = await this.redis.ttl(key);

    return {
      count,
      remaining: Math.max(0, limit - count),
      ttl: ttl > 0 ? ttl : 0,
    };
  }

  /**
   * Reset rate limit for a user (for admin/testing purposes)
   */
  async resetRateLimit(userId: string, action: string): Promise<void> {
    const key = `rate_limit:${action}:${userId}`;
    await this.redis.del(key);
  }

  /**
   * Check multiple rate limits at once
   */
  async checkMultipleRateLimits(
    userId: string,
    checks: Array<{ action: string; limit: number; windowSeconds: number }>,
  ): Promise<
    Array<{
      action: string;
      allowed: boolean;
      remaining: number;
      resetAt: number;
    }>
  > {
    const results = await Promise.all(
      checks.map((check) =>
        this.checkRateLimit(
          userId,
          check.action,
          check.limit,
          check.windowSeconds,
        ),
      ),
    );

    return checks.map((check, index) => ({
      action: check.action,
      ...results[index],
    }));
  }
}
