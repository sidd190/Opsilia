import { Injectable, Logger } from "@nestjs/common";
import { RedisService } from "../../redis/redis.service";

@Injectable()
export class HireabilityCacheService {
  private readonly logger = new Logger(HireabilityCacheService.name);
  private readonly CACHE_PREFIX = "hireability:";
  private readonly DEFAULT_TTL = 24 * 60 * 60; // 24 hours

  constructor(private readonly redis: RedisService) {}

  /**
   * Cache analysis results with tiered TTL based on user type
   */
  async cacheAnalysisResult(
    userId: string,
    result: any,
    isPremium: boolean = false,
  ): Promise<void> {
    try {
      const key = `${this.CACHE_PREFIX}analysis:${userId}`;
      const ttl = isPremium ? this.DEFAULT_TTL * 2 : this.DEFAULT_TTL; // Premium users get longer cache

      await this.redis.getClient().setex(
        key,
        ttl,
        JSON.stringify({
          ...result,
          cachedAt: new Date().toISOString(),
          isPremium,
        }),
      );

      this.logger.debug(`Cached analysis result for user ${userId}`, {
        ttl,
        isPremium,
        overallScore: result.overallScore,
      });
    } catch (error) {
      this.logger.error(
        `Failed to cache analysis result for user ${userId}:`,
        error,
      );
    }
  }

  /**
   * Get cached analysis result
   */
  async getCachedAnalysisResult(userId: string): Promise<any | null> {
    try {
      const key = `${this.CACHE_PREFIX}analysis:${userId}`;
      const cached = await this.redis.getClient().get(key);

      if (cached) {
        const result = JSON.parse(cached);
        this.logger.debug(`Retrieved cached analysis for user ${userId}`, {
          cachedAt: result.cachedAt,
          isPremium: result.isPremium,
        });
        return { ...result, cached: true };
      }

      return null;
    } catch (error) {
      this.logger.warn(
        `Failed to retrieve cached analysis for user ${userId}:`,
        error,
      );
      return null;
    }
  }

  /**
   * Cache eligibility check with short TTL
   */
  async cacheEligibilityCheck(userId: string, eligibility: any): Promise<void> {
    try {
      const key = `${this.CACHE_PREFIX}eligibility:${userId}`;
      const ttl = 300; // 5 minutes - short cache for eligibility

      await this.redis.getClient().setex(
        key,
        ttl,
        JSON.stringify({
          ...eligibility,
          cachedAt: new Date().toISOString(),
        }),
      );

      this.logger.debug(`Cached eligibility check for user ${userId}`);
    } catch (error) {
      this.logger.error(
        `Failed to cache eligibility for user ${userId}:`,
        error,
      );
    }
  }

  /**
   * Get cached eligibility check
   */
  async getCachedEligibilityCheck(userId: string): Promise<any | null> {
    try {
      const key = `${this.CACHE_PREFIX}eligibility:${userId}`;
      const cached = await this.redis.getClient().get(key);

      if (cached) {
        const result = JSON.parse(cached);
        this.logger.debug(`Retrieved cached eligibility for user ${userId}`);
        return result;
      }

      return null;
    } catch (error) {
      this.logger.warn(
        `Failed to retrieve cached eligibility for user ${userId}:`,
        error,
      );
      return null;
    }
  }

  /**
   * Cache user data snapshot for analysis
   */
  async cacheUserDataSnapshot(userId: string, snapshot: any): Promise<void> {
    try {
      const key = `${this.CACHE_PREFIX}snapshot:${userId}`;
      const ttl = 60 * 60; // 1 hour for user data snapshots

      await this.redis.getClient().setex(
        key,
        ttl,
        JSON.stringify({
          ...snapshot,
          cachedAt: new Date().toISOString(),
        }),
      );

      this.logger.debug(`Cached user data snapshot for user ${userId}`);
    } catch (error) {
      this.logger.error(
        `Failed to cache user snapshot for user ${userId}:`,
        error,
      );
    }
  }

  /**
   * Get cached user data snapshot
   */
  async getCachedUserDataSnapshot(userId: string): Promise<any | null> {
    try {
      const key = `${this.CACHE_PREFIX}snapshot:${userId}`;
      const cached = await this.redis.getClient().get(key);

      if (cached) {
        const result = JSON.parse(cached);
        this.logger.debug(`Retrieved cached user snapshot for user ${userId}`);
        return result;
      }

      return null;
    } catch (error) {
      this.logger.warn(
        `Failed to retrieve cached snapshot for user ${userId}:`,
        error,
      );
      return null;
    }
  }

  /**
   * Invalidate all cache entries for a user
   */
  async invalidateUserCache(userId: string): Promise<void> {
    try {
      const keys = [
        `${this.CACHE_PREFIX}analysis:${userId}`,
        `${this.CACHE_PREFIX}eligibility:${userId}`,
        `${this.CACHE_PREFIX}snapshot:${userId}`,
      ];

      await Promise.all(keys.map((key) => this.redis.getClient().del(key)));
      this.logger.log(`Invalidated all cache entries for user ${userId}`);
    } catch (error) {
      this.logger.error(
        `Failed to invalidate cache for user ${userId}:`,
        error,
      );
    }
  }

  /**
   * Get cache statistics
   */
  async getCacheStats(): Promise<any> {
    try {
      const keys = await this.redis.getClient().keys(`${this.CACHE_PREFIX}*`);
      const analysisKeys = keys.filter((k) => k.includes(":analysis:"));
      const eligibilityKeys = keys.filter((k) => k.includes(":eligibility:"));
      const snapshotKeys = keys.filter((k) => k.includes(":snapshot:"));

      return {
        totalKeys: keys.length,
        analysisCache: analysisKeys.length,
        eligibilityCache: eligibilityKeys.length,
        snapshotCache: snapshotKeys.length,
        cacheHitRate: await this.calculateCacheHitRate(),
      };
    } catch (error) {
      this.logger.error("Failed to get cache stats:", error);
      return {
        totalKeys: 0,
        analysisCache: 0,
        eligibilityCache: 0,
        snapshotCache: 0,
        cacheHitRate: 0,
      };
    }
  }

  /**
   * Calculate cache hit rate (simplified)
   */
  private async calculateCacheHitRate(): Promise<number> {
    try {
      // This is a simplified calculation - in production you'd track hits/misses
      const info = await this.redis.getClient().info("stats");
      const lines = info.split("\r\n");

      let hits = 0;
      let misses = 0;

      for (const line of lines) {
        if (line.startsWith("keyspace_hits:")) {
          hits = parseInt(line.split(":")[1]);
        } else if (line.startsWith("keyspace_misses:")) {
          misses = parseInt(line.split(":")[1]);
        }
      }

      const total = hits + misses;
      return total > 0 ? Math.round((hits / total) * 100) : 0;
    } catch (error) {
      return 0;
    }
  }

  /**
   * Warm up cache for premium users
   */
  async warmUpPremiumUserCache(userId: string): Promise<void> {
    try {
      // Pre-load frequently accessed data for premium users
      this.logger.log(`Warming up cache for premium user ${userId}`);

      // This could trigger background jobs to pre-compute analysis
      // For now, we'll just log the intent
    } catch (error) {
      this.logger.error(`Failed to warm up cache for user ${userId}:`, error);
    }
  }
}
