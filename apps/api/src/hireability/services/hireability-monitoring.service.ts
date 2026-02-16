import { Injectable, Logger } from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service";
import { RedisService } from "../../redis/redis.service";
import { HireabilityCacheService } from "./hireability-cache.service";

interface SystemMetrics {
  timestamp: Date;
  api: {
    totalRequests: number;
    successfulRequests: number;
    failedRequests: number;
    averageResponseTime: number;
    rateLimitedRequests: number;
  };
  queue: {
    totalJobs: number;
    completedJobs: number;
    failedJobs: number;
    activeJobs: number;
    waitingJobs: number;
    averageProcessingTime: number;
  };
  cache: {
    hitRate: number;
    totalKeys: number;
    memoryUsage: number;
  };
  database: {
    activeConnections: number;
    queryTime: number;
    totalAnalyses: number;
    premiumUsers: number;
  };
  business: {
    dailyAnalyses: number;
    monthlyAnalyses: number;
    premiumConversionRate: number;
    userGrowthRate: number;
  };
}

@Injectable()
export class HireabilityMonitoringService {
  private readonly logger = new Logger(HireabilityMonitoringService.name);
  private metrics: Map<string, any> = new Map();
  private readonly METRICS_RETENTION_HOURS = 24;

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly cacheService: HireabilityCacheService,
  ) {
    // Start metrics collection only if enabled
    if (process.env.ENABLE_METRICS_COLLECTION === "true") {
      this.startMetricsCollection();
      this.logger.log("Automated metrics collection enabled");
    }
  }

  /**
   * Get real-time system metrics
   */
  async getSystemMetrics(): Promise<SystemMetrics> {
    try {
      const [
        apiMetrics,
        queueMetrics,
        cacheMetrics,
        dbMetrics,
        businessMetrics,
      ] = await Promise.all([
        this.getApiMetrics(),
        this.getQueueMetrics(),
        this.getCacheMetrics(),
        this.getDatabaseMetrics(),
        this.getBusinessMetrics(),
      ]);

      return {
        timestamp: new Date(),
        api: apiMetrics,
        queue: queueMetrics,
        cache: cacheMetrics,
        database: dbMetrics,
        business: businessMetrics,
      };
    } catch (error) {
      this.logger.error("Failed to collect system metrics:", error);
      throw error;
    }
  }

  /**
   * Get API performance metrics
   */
  private async getApiMetrics() {
    const metricsKey = "hireability:metrics:api";
    const metrics = await this.redis.getClient().hgetall(metricsKey);

    return {
      totalRequests: parseInt(metrics.totalRequests || "0"),
      successfulRequests: parseInt(metrics.successfulRequests || "0"),
      failedRequests: parseInt(metrics.failedRequests || "0"),
      averageResponseTime: parseFloat(metrics.averageResponseTime || "0"),
      rateLimitedRequests: parseInt(metrics.rateLimitedRequests || "0"),
    };
  }

  /**
   * Get queue performance metrics
   */
  private async getQueueMetrics() {
    try {
      // Get queue statistics from Redis
      const queueKey = "bull:hireability-analysis:";
      const [waiting, active, completed, failed] = await Promise.all([
        this.redis.getClient().llen(`${queueKey}waiting`),
        this.redis.getClient().llen(`${queueKey}active`),
        this.redis.getClient().zcard(`${queueKey}completed`),
        this.redis.getClient().zcard(`${queueKey}failed`),
      ]);

      const metricsKey = "hireability:metrics:queue";
      const queueMetrics = await this.redis.getClient().hgetall(metricsKey);

      return {
        totalJobs: completed + failed,
        completedJobs: completed,
        failedJobs: failed,
        activeJobs: active,
        waitingJobs: waiting,
        averageProcessingTime: parseFloat(
          queueMetrics.averageProcessingTime || "0",
        ),
      };
    } catch (error) {
      this.logger.warn("Failed to get queue metrics:", error);
      return {
        totalJobs: 0,
        completedJobs: 0,
        failedJobs: 0,
        activeJobs: 0,
        waitingJobs: 0,
        averageProcessingTime: 0,
      };
    }
  }

  /**
   * Get cache performance metrics
   */
  private async getCacheMetrics() {
    const cacheStats = await this.cacheService.getCacheStats();

    // Get Redis memory usage
    const info = await this.redis.getClient().info("memory");
    const memoryMatch = info.match(/used_memory:(\d+)/);
    const memoryUsage = memoryMatch ? parseInt(memoryMatch[1]) : 0;

    return {
      hitRate: cacheStats.cacheHitRate,
      totalKeys: cacheStats.totalKeys,
      memoryUsage: Math.round(memoryUsage / 1024 / 1024), // MB
    };
  }

  /**
   * Get database performance metrics
   */
  private async getDatabaseMetrics() {
    try {
      const [totalAnalyses, premiumUsers] = await Promise.all([
        this.prisma.developerProfile.count({
          where: { lastAnalyzedAt: { not: null } },
        }),
        this.prisma.developerProfile.count({
          where: { isPremium: true },
        }),
      ]);

      // Simulate connection count (would need actual monitoring in production)
      const activeConnections = 10; // Placeholder
      const queryTime = 50; // Placeholder average query time in ms

      return {
        activeConnections,
        queryTime,
        totalAnalyses,
        premiumUsers,
      };
    } catch (error) {
      this.logger.warn("Failed to get database metrics:", error);
      return {
        activeConnections: 0,
        queryTime: 0,
        totalAnalyses: 0,
        premiumUsers: 0,
      };
    }
  }

  /**
   * Get business metrics
   */
  private async getBusinessMetrics() {
    try {
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);

      const [dailyAnalyses, monthlyAnalyses, totalUsers, lastMonthUsers] =
        await Promise.all([
          this.prisma.developerProfile.count({
            where: { lastAnalyzedAt: { gte: today } },
          }),
          this.prisma.developerProfile.count({
            where: { lastAnalyzedAt: { gte: thisMonth } },
          }),
          this.prisma.user.count(),
          this.prisma.user.count({
            where: { createdAt: { lt: lastMonth } },
          }),
        ]);

      const userGrowthRate =
        totalUsers > 0
          ? ((totalUsers - lastMonthUsers) / lastMonthUsers) * 100
          : 0;
      const premiumConversionRate = 15; // Placeholder - would calculate from actual data

      return {
        dailyAnalyses,
        monthlyAnalyses,
        premiumConversionRate,
        userGrowthRate: Math.round(userGrowthRate * 100) / 100,
      };
    } catch (error) {
      this.logger.warn("Failed to get business metrics:", error);
      return {
        dailyAnalyses: 0,
        monthlyAnalyses: 0,
        premiumConversionRate: 0,
        userGrowthRate: 0,
      };
    }
  }

  /**
   * Record API request metrics
   */
  async recordApiRequest(
    endpoint: string,
    responseTime: number,
    success: boolean,
    rateLimited: boolean = false,
  ) {
    try {
      const metricsKey = "hireability:metrics:api";
      const pipeline = this.redis.getClient().pipeline();

      pipeline.hincrby(metricsKey, "totalRequests", 1);

      if (success) {
        pipeline.hincrby(metricsKey, "successfulRequests", 1);
      } else {
        pipeline.hincrby(metricsKey, "failedRequests", 1);
      }

      if (rateLimited) {
        pipeline.hincrby(metricsKey, "rateLimitedRequests", 1);
      }

      // Update average response time (simplified)
      pipeline.hset(metricsKey, "averageResponseTime", responseTime.toString());
      pipeline.expire(metricsKey, 24 * 60 * 60); // 24 hour expiry

      await pipeline.exec();

      // Store detailed metrics for trending
      const detailKey = `hireability:metrics:detail:${endpoint}:${Date.now()}`;
      await this.redis.getClient().setex(
        detailKey,
        60 * 60,
        JSON.stringify({
          endpoint,
          responseTime,
          success,
          rateLimited,
          timestamp: new Date(),
        }),
      );
    } catch (error) {
      this.logger.warn("Failed to record API metrics:", error);
    }
  }

  /**
   * Record queue job metrics
   */
  async recordQueueJob(
    jobId: string,
    processingTime: number,
    success: boolean,
  ) {
    try {
      const metricsKey = "hireability:metrics:queue";
      const pipeline = this.redis.getClient().pipeline();

      if (success) {
        pipeline.hincrby(metricsKey, "completedJobs", 1);
      } else {
        pipeline.hincrby(metricsKey, "failedJobs", 1);
      }

      // Update average processing time (simplified)
      pipeline.hset(
        metricsKey,
        "averageProcessingTime",
        processingTime.toString(),
      );
      pipeline.expire(metricsKey, 24 * 60 * 60);

      await pipeline.exec();
    } catch (error) {
      this.logger.warn("Failed to record queue metrics:", error);
    }
  }

  /**
   * Get system health status
   */
  async getHealthStatus() {
    try {
      const metrics = await this.getSystemMetrics();

      // Determine overall health based on metrics
      const health = {
        status: "healthy" as "healthy" | "degraded" | "unhealthy",
        checks: {
          api: this.checkApiHealth(metrics.api),
          queue: this.checkQueueHealth(metrics.queue),
          cache: this.checkCacheHealth(metrics.cache),
          database: this.checkDatabaseHealth(metrics.database),
        },
        metrics,
      };

      // Determine overall status
      const failedChecks = Object.values(health.checks).filter(
        (check) => !check.healthy,
      );
      if (failedChecks.length === 0) {
        health.status = "healthy";
      } else if (failedChecks.length <= 1) {
        health.status = "degraded";
      } else {
        health.status = "unhealthy";
      }

      return health;
    } catch (error) {
      this.logger.error("Failed to get health status:", error);
      return {
        status: "unhealthy",
        error: error.message,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Get performance trends
   */
  async getPerformanceTrends(hours: number = 24) {
    try {
      const endTime = Date.now();
      const startTime = endTime - hours * 60 * 60 * 1000;

      // Get detailed metrics for the time period
      const keys = await this.redis
        .getClient()
        .keys("hireability:metrics:detail:*");
      const relevantKeys = keys.filter((key) => {
        const timestamp = parseInt(key.split(":").pop() || "0");
        return timestamp >= startTime && timestamp <= endTime;
      });

      const metricsData = await Promise.all(
        relevantKeys.map(async (key) => {
          const data = await this.redis.getClient().get(key);
          return data ? JSON.parse(data) : null;
        }),
      );

      const validMetrics = metricsData.filter((m) => m !== null);

      // Group by hour for trending
      const hourlyTrends = this.groupMetricsByHour(validMetrics);

      return {
        timeRange: { start: new Date(startTime), end: new Date(endTime) },
        trends: hourlyTrends,
        summary: {
          totalRequests: validMetrics.length,
          averageResponseTime: this.calculateAverage(
            validMetrics.map((m) => m.responseTime),
          ),
          successRate:
            (validMetrics.filter((m) => m.success).length /
              validMetrics.length) *
            100,
        },
      };
    } catch (error) {
      this.logger.error("Failed to get performance trends:", error);
      return {
        timeRange: { start: new Date(), end: new Date() },
        trends: [],
        summary: { totalRequests: 0, averageResponseTime: 0, successRate: 0 },
      };
    }
  }

  /**
   * Start automated metrics collection
   */
  private startMetricsCollection() {
    // Collect metrics every 5 minutes
    setInterval(
      async () => {
        try {
          const metrics = await this.getSystemMetrics();

          // Store historical metrics
          const historyKey = `hireability:metrics:history:${Date.now()}`;
          await this.redis
            .getClient()
            .setex(historyKey, 24 * 60 * 60, JSON.stringify(metrics));

          // Clean up old metrics
          await this.cleanupOldMetrics();

          this.logger.debug("Metrics collected and stored", {
            timestamp: metrics.timestamp,
            apiRequests: metrics.api.totalRequests,
            queueJobs: metrics.queue.totalJobs,
          });
        } catch (error) {
          this.logger.error("Failed to collect automated metrics:", error);
        }
      },
      5 * 60 * 1000,
    ); // 5 minutes
  }

  /**
   * Health check helpers
   */
  private checkApiHealth(apiMetrics: any) {
    const successRate =
      apiMetrics.totalRequests > 0
        ? (apiMetrics.successfulRequests / apiMetrics.totalRequests) * 100
        : 100;

    return {
      healthy: successRate >= 95 && apiMetrics.averageResponseTime < 1000,
      successRate,
      averageResponseTime: apiMetrics.averageResponseTime,
      message:
        successRate < 95
          ? "High error rate detected"
          : apiMetrics.averageResponseTime >= 1000
            ? "High response times detected"
            : "API healthy",
    };
  }

  private checkQueueHealth(queueMetrics: any) {
    const failureRate =
      queueMetrics.totalJobs > 0
        ? (queueMetrics.failedJobs / queueMetrics.totalJobs) * 100
        : 0;

    return {
      healthy: failureRate < 5 && queueMetrics.waitingJobs < 100,
      failureRate,
      waitingJobs: queueMetrics.waitingJobs,
      message:
        failureRate >= 5
          ? "High job failure rate"
          : queueMetrics.waitingJobs >= 100
            ? "Queue backlog detected"
            : "Queue healthy",
    };
  }

  private checkCacheHealth(cacheMetrics: any) {
    return {
      healthy: cacheMetrics.hitRate >= 70 && cacheMetrics.memoryUsage < 1000,
      hitRate: cacheMetrics.hitRate,
      memoryUsage: cacheMetrics.memoryUsage,
      message:
        cacheMetrics.hitRate < 70
          ? "Low cache hit rate"
          : cacheMetrics.memoryUsage >= 1000
            ? "High memory usage"
            : "Cache healthy",
    };
  }

  private checkDatabaseHealth(dbMetrics: any) {
    return {
      healthy: dbMetrics.queryTime < 200 && dbMetrics.activeConnections < 50,
      queryTime: dbMetrics.queryTime,
      activeConnections: dbMetrics.activeConnections,
      message:
        dbMetrics.queryTime >= 200
          ? "Slow database queries"
          : dbMetrics.activeConnections >= 50
            ? "High connection count"
            : "Database healthy",
    };
  }

  /**
   * Helper methods
   */
  private groupMetricsByHour(metrics: any[]) {
    const grouped = new Map();

    metrics.forEach((metric) => {
      const hour = new Date(metric.timestamp).getHours();
      if (!grouped.has(hour)) {
        grouped.set(hour, []);
      }
      grouped.get(hour).push(metric);
    });

    return Array.from(grouped.entries()).map(([hour, hourMetrics]) => ({
      hour,
      requests: hourMetrics.length,
      averageResponseTime: this.calculateAverage(
        hourMetrics.map((m: any) => m.responseTime),
      ),
      successRate:
        (hourMetrics.filter((m: any) => m.success).length /
          hourMetrics.length) *
        100,
    }));
  }

  private calculateAverage(numbers: number[]): number {
    if (numbers.length === 0) return 0;
    return numbers.reduce((sum, num) => sum + num, 0) / numbers.length;
  }

  private async cleanupOldMetrics() {
    try {
      const cutoff = Date.now() - this.METRICS_RETENTION_HOURS * 60 * 60 * 1000;
      const keys = await this.redis.getClient().keys("hireability:metrics:*");

      const oldKeys = keys.filter((key) => {
        const timestamp = parseInt(key.split(":").pop() || "0");
        return timestamp < cutoff;
      });

      if (oldKeys.length > 0) {
        await this.redis.getClient().del(...oldKeys);
        this.logger.debug(`Cleaned up ${oldKeys.length} old metric entries`);
      }
    } catch (error) {
      this.logger.warn("Failed to cleanup old metrics:", error);
    }
  }
}
