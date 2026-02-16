import { Injectable, Inject, Logger } from "@nestjs/common";
import { RedisService } from "@repo/redis";

export interface SmartRetryConfig {
  maxAttempts: number;
  baseDelay: number;
  maxDelay: number;
  backoffMultiplier: number;
  circuitBreakerThreshold: number;
  cooldownPeriod: number;
}

@Injectable()
export class SmartRetryService {
  private readonly logger = new Logger(SmartRetryService.name);
  private readonly RETRY_KEY = "smart_retry";
  private readonly CIRCUIT_BREAKER_KEY = "circuit_breaker";
  private readonly FAILURE_COUNT_KEY = "failure_count";
  private readonly CACHE_TTL_FAILURE_COUNT = 3600; // 1 hour

  constructor(@Inject(RedisService) private readonly redis: RedisService) {}

  private readonly configs: Record<string, SmartRetryConfig> = {
    github: {
      maxAttempts: 3, // Limited attempts to avoid rate limit abuse
      baseDelay: 300000, // 5 minutes (GitHub rate limit resets)
      maxDelay: 3600000, // 1 hour max
      backoffMultiplier: 2,
      circuitBreakerThreshold: 5, // Stop if 5 consecutive failures
      cooldownPeriod: 1800000, // 30 minutes cooldown
    },
    leetcode: {
      maxAttempts: 3, // Limited attempts for efficiency
      baseDelay: 60000, // 1 minute
      maxDelay: 600000, // 10 minutes max
      backoffMultiplier: 2,
      circuitBreakerThreshold: 3, // Stop if 3 consecutive failures
      cooldownPeriod: 900000, // 15 minutes cooldown
    },
  };

  /**
   * Check if we should attempt processing for a user
   */
  async shouldAttempt(
    userId: string,
    platform: "github" | "leetcode",
  ): Promise<{
    shouldAttempt: boolean;
    reason?: string;
    retryAfter?: Date;
  }> {
    const config = this.configs[platform];

    // Check circuit breaker
    const circuitOpen = await this.isCircuitBreakerOpen(platform);
    if (circuitOpen) {
      const cooldownEnd = await this.getCircuitBreakerCooldownEnd(platform);
      return {
        shouldAttempt: false,
        reason: "Circuit breaker open - too many recent failures",
        retryAfter: cooldownEnd,
      };
    }

    // Check user-specific retry status
    const retryInfo = await this.getUserRetryInfo(userId, platform);
    if (retryInfo.attempts >= config.maxAttempts) {
      return {
        shouldAttempt: false,
        reason: "Max attempts reached for this user",
      };
    }

    if (retryInfo.nextRetryAt && new Date() < retryInfo.nextRetryAt) {
      return {
        shouldAttempt: false,
        reason: "Still in backoff period",
        retryAfter: retryInfo.nextRetryAt,
      };
    }

    return { shouldAttempt: true };
  }

  /**
   * Record a failure and calculate next retry time
   */
  async recordFailure(
    userId: string,
    platform: "github" | "leetcode",
    error: string,
    isRateLimit = false,
  ): Promise<{ willRetry: boolean; nextRetryAt?: Date }> {
    const config = this.configs[platform];

    // Update user retry info
    const retryInfo = await this.getUserRetryInfo(userId, platform);
    retryInfo.attempts++;
    retryInfo.lastError = error;
    retryInfo.lastFailureAt = new Date();

    // Calculate next retry time with smart delays
    if (retryInfo.attempts < config.maxAttempts) {
      let delay = config.baseDelay;

      // Special handling for rate limits
      if (isRateLimit) {
        delay = Math.max(delay, 3600000); // At least 1 hour for rate limits
      } else {
        delay = Math.min(
          config.baseDelay *
            Math.pow(config.backoffMultiplier, retryInfo.attempts - 1),
          config.maxDelay,
        );
      }

      retryInfo.nextRetryAt = new Date(Date.now() + delay);
      await this.saveUserRetryInfo(userId, platform, retryInfo);

      // Update platform failure count for circuit breaker
      await this.incrementFailureCount(platform);

      this.logger.warn(
        `Scheduled retry ${retryInfo.attempts}/${config.maxAttempts} for ${platform}:${userId} at ${retryInfo.nextRetryAt.toISOString()}`,
      );

      return { willRetry: true, nextRetryAt: retryInfo.nextRetryAt };
    } else {
      // Max attempts reached, mark as permanently failed
      await this.markAsPermanentlyFailed(userId, platform, error);
      await this.incrementFailureCount(platform);

      this.logger.error(
        `Permanently failed ${platform}:${userId} after ${retryInfo.attempts} attempts: ${error}`,
      );

      return { willRetry: false };
    }
  }

  /**
   * Record a success and reset retry info
   */
  async recordSuccess(
    userId: string,
    platform: "github" | "leetcode",
  ): Promise<void> {
    // Clear user retry info
    await this.redis.del(`${this.RETRY_KEY}:${platform}:${userId}`);

    // Reset platform failure count (success breaks the failure streak)
    await this.redis.del(`${this.FAILURE_COUNT_KEY}:${platform}`);

    this.logger.log(
      `Success recorded for ${platform}:${userId}, retry info cleared`,
    );
  }

  /**
   * Get users ready for retry (respects circuit breaker)
   */
  async getUsersReadyForRetry(
    platform: "github" | "leetcode",
    limit = 10,
  ): Promise<string[]> {
    // Check circuit breaker first
    const circuitOpen = await this.isCircuitBreakerOpen(platform);
    if (circuitOpen) {
      this.logger.log(
        `Circuit breaker open for ${platform}, no retries allowed`,
      );
      return [];
    }

    const pattern = `${this.RETRY_KEY}:${platform}:*`;
    const keys = await this.scanKeys(pattern);
    const readyUsers: string[] = [];

    for (const key of keys.slice(0, limit * 2)) {
      // Check more than limit to find ready ones
      const retryInfo = await this.redis.get(key);
      if (retryInfo) {
        const info = JSON.parse(retryInfo);
        if (!info.nextRetryAt || new Date() >= new Date(info.nextRetryAt)) {
          const userId = key.split(":").pop();
          if (userId) {
            readyUsers.push(userId);
            if (readyUsers.length >= limit) break;
          }
        }
      }
    }

    return readyUsers;
  }

  /**
   * Scan for keys matching pattern using SCAN instead of KEYS
   */
  private async scanKeys(pattern: string): Promise<string[]> {
    const keys: string[] = [];
    let cursor = "0";

    do {
      const result = await this.redis
        .getClient()
        .scan(cursor, "MATCH", pattern, "COUNT", 100);
      cursor = result[0];
      keys.push(...result[1]);
    } while (cursor !== "0");

    return keys;
  }

  /**
   * Get retry statistics for monitoring
   */
  async getRetryStats(): Promise<{
    github: {
      pendingRetries: number;
      permanentFailures: number;
      circuitBreakerOpen: boolean;
      failureStreak: number;
    };
    leetcode: {
      pendingRetries: number;
      permanentFailures: number;
      circuitBreakerOpen: boolean;
      failureStreak: number;
    };
  }> {
    const [
      githubPending,
      leetcodePending,
      githubFailed,
      leetcodeFailed,
      githubCircuit,
      leetcodeCircuit,
      githubFailures,
      leetcodeFailures,
    ] = await Promise.all([
      this.scanKeys(`${this.RETRY_KEY}:github:*`),
      this.scanKeys(`${this.RETRY_KEY}:leetcode:*`),
      this.scanKeys(`${this.RETRY_KEY}:failed:github:*`),
      this.scanKeys(`${this.RETRY_KEY}:failed:leetcode:*`),
      this.isCircuitBreakerOpen("github"),
      this.isCircuitBreakerOpen("leetcode"),
      this.redis.get(`${this.FAILURE_COUNT_KEY}:github`),
      this.redis.get(`${this.FAILURE_COUNT_KEY}:leetcode`),
    ]);

    return {
      github: {
        pendingRetries: githubPending.length,
        permanentFailures: githubFailed.length,
        circuitBreakerOpen: githubCircuit,
        failureStreak: parseInt(githubFailures || "0"),
      },
      leetcode: {
        pendingRetries: leetcodePending.length,
        permanentFailures: leetcodeFailed.length,
        circuitBreakerOpen: leetcodeCircuit,
        failureStreak: parseInt(leetcodeFailures || "0"),
      },
    };
  }

  /**
   * Manual intervention: reset circuit breaker
   */
  async resetCircuitBreaker(platform: "github" | "leetcode"): Promise<void> {
    await Promise.all([
      this.redis.del(`${this.CIRCUIT_BREAKER_KEY}:${platform}`),
      this.redis.del(`${this.FAILURE_COUNT_KEY}:${platform}`),
    ]);

    this.logger.log(`Circuit breaker reset for ${platform}`);
  }

  /**
   * Manual intervention: reset user retry attempts
   */
  async resetUserRetries(
    userId: string,
    platform: "github" | "leetcode",
  ): Promise<void> {
    await Promise.all([
      this.redis.del(`${this.RETRY_KEY}:${platform}:${userId}`),
      this.redis.del(`${this.RETRY_KEY}:failed:${platform}:${userId}`),
    ]);

    this.logger.log(`Reset retry attempts for ${platform}:${userId}`);
  }

  private async getUserRetryInfo(
    userId: string,
    platform: "github" | "leetcode",
  ): Promise<{
    attempts: number;
    lastError?: string;
    lastFailureAt?: Date;
    nextRetryAt?: Date;
  }> {
    const key = `${this.RETRY_KEY}:${platform}:${userId}`;
    const data = await this.redis.get(key);

    if (data) {
      const parsed = JSON.parse(data);
      return {
        attempts: parsed.attempts || 0,
        lastError: parsed.lastError,
        lastFailureAt: parsed.lastFailureAt
          ? new Date(parsed.lastFailureAt)
          : undefined,
        nextRetryAt: parsed.nextRetryAt
          ? new Date(parsed.nextRetryAt)
          : undefined,
      };
    }

    return { attempts: 0 };
  }

  private async saveUserRetryInfo(
    userId: string,
    platform: "github" | "leetcode",
    info: any,
  ): Promise<void> {
    const key = `${this.RETRY_KEY}:${platform}:${userId}`;
    await this.redis.setex(key, 86400 * 7, JSON.stringify(info)); // Keep for 7 days
  }

  private async isCircuitBreakerOpen(
    platform: "github" | "leetcode",
  ): Promise<boolean> {
    const config = this.configs[platform];
    const failureCount = await this.redis.get(
      `${this.FAILURE_COUNT_KEY}:${platform}`,
    );
    const count = parseInt(failureCount || "0");

    if (count >= config.circuitBreakerThreshold) {
      // Check if cooldown period has passed
      const breakerTime = await this.redis.get(
        `${this.CIRCUIT_BREAKER_KEY}:${platform}`,
      );
      if (breakerTime) {
        const breakerStart = new Date(breakerTime);
        const cooldownEnd = new Date(
          breakerStart.getTime() + config.cooldownPeriod,
        );

        if (new Date() > cooldownEnd) {
          // Cooldown passed, reset circuit breaker
          await this.resetCircuitBreaker(platform);
          return false;
        }
        return true;
      } else {
        // First time hitting threshold, set circuit breaker
        await this.redis.setex(
          `${this.CIRCUIT_BREAKER_KEY}:${platform}`,
          Math.ceil(config.cooldownPeriod / 1000),
          new Date().toISOString(),
        );
        this.logger.warn(
          `Circuit breaker opened for ${platform} due to ${count} consecutive failures`,
        );
        return true;
      }
    }

    return false;
  }

  private async getCircuitBreakerCooldownEnd(
    platform: "github" | "leetcode",
  ): Promise<Date | undefined> {
    const config = this.configs[platform];
    const breakerTime = await this.redis.get(
      `${this.CIRCUIT_BREAKER_KEY}:${platform}`,
    );

    if (breakerTime) {
      const breakerStart = new Date(breakerTime);
      return new Date(breakerStart.getTime() + config.cooldownPeriod);
    }

    return undefined;
  }

  private async incrementFailureCount(
    platform: "github" | "leetcode",
  ): Promise<void> {
    const key = `${this.FAILURE_COUNT_KEY}:${platform}`;
    await this.redis.incr(key);
    await this.redis.expire(key, this.CACHE_TTL_FAILURE_COUNT);
  }

  private async markAsPermanentlyFailed(
    userId: string,
    platform: "github" | "leetcode",
    error: string,
  ): Promise<void> {
    const key = `${this.RETRY_KEY}:failed:${platform}:${userId}`;
    const failureInfo = {
      userId,
      platform,
      error,
      failedAt: new Date().toISOString(),
    };

    await this.redis.setex(key, 86400 * 30, JSON.stringify(failureInfo)); // Keep for 30 days

    // Remove from retry queue
    await this.redis.del(`${this.RETRY_KEY}:${platform}:${userId}`);
  }
}
