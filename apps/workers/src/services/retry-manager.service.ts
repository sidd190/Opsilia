import { logger } from "../config/logger";
import { redis } from "../config/redis";

export interface RetryConfig {
  maxAttempts: number;
  baseDelay: number;
  maxDelay: number;
  backoffMultiplier: number;
  jitter: boolean;
}

export interface RetryContext {
  userId: string;
  platform: "github" | "leetcode";
  username: string;
  attempt: number;
  lastError?: string;
  nextRetryAt?: Date;
}

export class RetryManagerService {
  private readonly RETRY_CACHE_KEY = "retry:context";
  private readonly FAILED_USERS_KEY = "retry:failed";

  private readonly defaultConfig: RetryConfig = {
    maxAttempts: 5,
    baseDelay: 30000, // 30 seconds
    maxDelay: 300000, // 5 minutes
    backoffMultiplier: 2,
    jitter: true,
  };

  /**
   * Scan for keys matching pattern using SCAN instead of KEYS
   */
  private async scanKeys(pattern: string): Promise<string[]> {
    const keys: string[] = [];
    let cursor = "0";

    do {
      const result = await redis.scan(cursor, "MATCH", pattern, "COUNT", 100);
      cursor = result[0];
      keys.push(...result[1]);
    } while (cursor !== "0");

    return keys;
  }

  private readonly platformConfigs: Record<string, RetryConfig> = {
    github: {
      maxAttempts: 8, // More attempts for GitHub due to rate limits
      baseDelay: 60000, // 1 minute
      maxDelay: 900000, // 15 minutes
      backoffMultiplier: 1.5,
      jitter: true,
    },
    leetcode: {
      maxAttempts: 5,
      baseDelay: 30000, // 30 seconds
      maxDelay: 300000, // 5 minutes
      backoffMultiplier: 2,
      jitter: true,
    },
  };

  /**
   * Record a failed attempt and determine if retry should happen
   */
  async recordFailure(
    userId: string,
    platform: "github" | "leetcode",
    username: string,
    error: string,
  ): Promise<{ shouldRetry: boolean; retryAt?: Date; attempt: number }> {
    const config = this.platformConfigs[platform] || this.defaultConfig;
    const contextKey = `${this.RETRY_CACHE_KEY}:${platform}:${userId}`;

    try {
      // Get existing retry context
      const existingContext = await redis.get(contextKey);
      let context: RetryContext;

      if (existingContext) {
        context = JSON.parse(existingContext);
        context.attempt++;
        context.lastError = error;
      } else {
        context = {
          userId,
          platform,
          username,
          attempt: 1,
          lastError: error,
        };
      }

      // Check if we should retry
      if (context.attempt >= config.maxAttempts) {
        // Max attempts reached, mark as permanently failed
        await this.markAsPermanentlyFailed(userId, platform, username, error);
        await redis.del(contextKey);

        logger.error(
          `Max retry attempts reached for ${platform} user ${username} (${userId})`,
        );
        return { shouldRetry: false, attempt: context.attempt };
      }

      // Calculate next retry time
      const delay = this.calculateDelay(context.attempt, config);
      const retryAt = new Date(Date.now() + delay);
      context.nextRetryAt = retryAt;

      // Store updated context
      await redis.setex(
        contextKey,
        Math.ceil(delay / 1000) + 3600,
        JSON.stringify(context),
      ); // Extra hour buffer

      logger.info(
        `Scheduled retry ${context.attempt}/${config.maxAttempts} for ${platform} user ${username} at ${retryAt.toISOString()}`,
      );

      return { shouldRetry: true, retryAt, attempt: context.attempt };
    } catch (error: any) {
      logger.error(
        `Failed to record retry context for ${platform} user ${username}:`,
        error,
      );
      return { shouldRetry: false, attempt: 1 };
    }
  }

  /**
   * Check if a user should be retried now
   */
  async shouldRetryNow(
    userId: string,
    platform: "github" | "leetcode",
  ): Promise<boolean> {
    const contextKey = `${this.RETRY_CACHE_KEY}:${platform}:${userId}`;

    try {
      const contextData = await redis.get(contextKey);
      if (!contextData) return false;

      const context: RetryContext = JSON.parse(contextData);
      if (!context.nextRetryAt) return false;

      return new Date() >= new Date(context.nextRetryAt);
    } catch (error: any) {
      logger.error(
        `Failed to check retry status for ${platform} user ${userId}:`,
        error,
      );
      return false;
    }
  }

  /**
   * Get all users ready for retry
   */
  async getUsersReadyForRetry(
    platform: "github" | "leetcode",
  ): Promise<RetryContext[]> {
    try {
      const pattern = `${this.RETRY_CACHE_KEY}:${platform}:*`;
      const keys = await this.scanKeys(pattern);

      const contexts: RetryContext[] = [];
      if (keys.length === 0) return contexts;

      // Use mget for batch retrieval instead of individual gets
      const values = await redis.mget(...keys);

      for (const contextData of values) {
        if (contextData) {
          const context: RetryContext = JSON.parse(contextData);
          if (
            context.nextRetryAt &&
            new Date() >= new Date(context.nextRetryAt)
          ) {
            contexts.push(context);
          }
        }
      }

      return contexts;
    } catch (error: any) {
      logger.error(
        `Failed to get users ready for retry on ${platform}:`,
        error,
      );
      return [];
    }
  }

  /**
   * Mark a user as successfully processed (remove from retry)
   */
  async markAsSuccessful(
    userId: string,
    platform: "github" | "leetcode",
  ): Promise<void> {
    const contextKey = `${this.RETRY_CACHE_KEY}:${platform}:${userId}`;
    await redis.del(contextKey);

    logger.info(`Marked ${platform} user ${userId} as successfully processed`);
  }

  /**
   * Get retry statistics
   */
  async getRetryStats(): Promise<{
    github: { pending: number; failed: number };
    leetcode: { pending: number; failed: number };
  }> {
    try {
      const [githubKeys, leetcodeKeys, failedUsers] = await Promise.all([
        this.scanKeys(`${this.RETRY_CACHE_KEY}:github:*`),
        this.scanKeys(`${this.RETRY_CACHE_KEY}:leetcode:*`),
        redis.smembers(this.FAILED_USERS_KEY),
      ]);

      const failedGithub = failedUsers.filter((user) =>
        user.startsWith("github:"),
      ).length;
      const failedLeetcode = failedUsers.filter((user) =>
        user.startsWith("leetcode:"),
      ).length;

      return {
        github: { pending: githubKeys.length, failed: failedGithub },
        leetcode: { pending: leetcodeKeys.length, failed: failedLeetcode },
      };
    } catch (error: any) {
      logger.error("Failed to get retry stats:", error);
      return {
        github: { pending: 0, failed: 0 },
        leetcode: { pending: 0, failed: 0 },
      };
    }
  }

  /**
   * Reset retry attempts for a user (manual intervention)
   */
  async resetRetryAttempts(
    userId: string,
    platform: "github" | "leetcode",
  ): Promise<void> {
    const contextKey = `${this.RETRY_CACHE_KEY}:${platform}:${userId}`;
    await redis.del(contextKey);

    // Remove from permanently failed list
    await redis.srem(this.FAILED_USERS_KEY, `${platform}:${userId}`);

    logger.info(`Reset retry attempts for ${platform} user ${userId}`);
  }

  /**
   * Get all permanently failed users
   */
  async getPermanentlyFailedUsers(): Promise<string[]> {
    try {
      return await redis.smembers(this.FAILED_USERS_KEY);
    } catch (error: any) {
      logger.error("Failed to get permanently failed users:", error);
      return [];
    }
  }

  private calculateDelay(attempt: number, config: RetryConfig): number {
    let delay =
      config.baseDelay * Math.pow(config.backoffMultiplier, attempt - 1);
    delay = Math.min(delay, config.maxDelay);

    if (config.jitter) {
      // Add ±25% jitter to prevent thundering herd
      const jitterRange = delay * 0.25;
      delay += (Math.random() - 0.5) * 2 * jitterRange;
    }

    return Math.max(delay, config.baseDelay);
  }

  private async markAsPermanentlyFailed(
    userId: string,
    platform: "github" | "leetcode",
    username: string,
    lastError: string,
  ): Promise<void> {
    const failedUserKey = `${platform}:${userId}`;
    await redis.sadd(this.FAILED_USERS_KEY, failedUserKey);

    // Store detailed failure info
    const failureInfo = {
      userId,
      platform,
      username,
      lastError,
      failedAt: new Date().toISOString(),
    };

    await redis.setex(
      `${this.FAILED_USERS_KEY}:detail:${failedUserKey}`,
      86400 * 7, // Keep for 7 days
      JSON.stringify(failureInfo),
    );

    logger.error(
      `Permanently failed ${platform} user ${username} (${userId}): ${lastError}`,
    );
  }
}
