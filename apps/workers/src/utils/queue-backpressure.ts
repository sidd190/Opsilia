import { redis, CACHE_TTL } from "../config/redis";
import { logger } from "../config/logger";

export interface BackpressureConfig {
  maxConcurrentJobs: number;
  maxQueueSize: number;
  priorityLevels: number;
  emergencyThreshold: number;
}

export class QueueBackpressureManager {
  private static instance: QueueBackpressureManager;
  private config: BackpressureConfig;
  private currentJobs = new Map<string, number>(); // queueName -> count
  private lastCleanup = Date.now();

  private constructor() {
    this.config = {
      maxConcurrentJobs: parseInt(process.env.MAX_CONCURRENT_JOBS || "500"),
      maxQueueSize: parseInt(process.env.MAX_QUEUE_SIZE || "100000"),
      priorityLevels: 4,
      emergencyThreshold: 0.9,
    };

    logger.debug(
      `Queue backpressure initialized: ${this.config.maxConcurrentJobs} concurrent jobs, ${this.config.maxQueueSize} max queue size`,
    );
  }

  static getInstance(): QueueBackpressureManager {
    if (!QueueBackpressureManager.instance) {
      QueueBackpressureManager.instance = new QueueBackpressureManager();
    }
    return QueueBackpressureManager.instance;
  }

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

  async canAcceptJob(
    queueName: string,
    priority: number = 5,
  ): Promise<{
    canAccept: boolean;
    reason?: string;
    estimatedWaitTime?: string;
    suggestedAction?: string;
  }> {
    // Clean up stale job counts periodically
    await this.cleanupStaleJobs();

    // Check global concurrent job limit
    const totalJobs = Array.from(this.currentJobs.values()).reduce(
      (sum, count) => sum + count,
      0,
    );

    if (totalJobs >= this.config.maxConcurrentJobs) {
      // Allow high priority jobs to bypass limit (up to 10% over)
      const emergencyLimit = Math.floor(this.config.maxConcurrentJobs * 1.1);

      if (priority <= 1 && totalJobs < emergencyLimit) {
        logger.warn(
          `Emergency job accepted (${totalJobs}/${emergencyLimit}): priority ${priority}`,
        );
        return { canAccept: true };
      }

      const waitTime = await this.estimateWaitTime(queueName, priority);
      return {
        canAccept: false,
        reason: "System at maximum concurrent job capacity",
        estimatedWaitTime: waitTime,
        suggestedAction:
          "Queue for later processing or try again in a few minutes",
      };
    }

    // Check queue-specific limits
    const queueSize = await this.getQueueSize(queueName);

    if (queueSize >= this.config.maxQueueSize) {
      return {
        canAccept: false,
        reason: `Queue ${queueName} is full`,
        estimatedWaitTime: "Unknown - queue overflow",
        suggestedAction: "Try again later or contact support if urgent",
      };
    }

    // Check if we're approaching emergency threshold
    const utilizationRatio = totalJobs / this.config.maxConcurrentJobs;

    if (utilizationRatio >= this.config.emergencyThreshold) {
      // Only accept high priority jobs
      if (priority > 2) {
        const waitTime = await this.estimateWaitTime(queueName, priority);
        return {
          canAccept: false,
          reason: "System under high load - only accepting priority jobs",
          estimatedWaitTime: waitTime,
          suggestedAction: "Queue for later processing",
        };
      }

      logger.warn(
        `⚠️ System under high load (${Math.round(utilizationRatio * 100)}%), accepting priority job`,
      );
    }

    return { canAccept: true };
  }

  async jobStarted(queueName: string, jobId: string): Promise<void> {
    const current = this.currentJobs.get(queueName) || 0;
    this.currentJobs.set(queueName, current + 1);

    // Store job start time in Redis for tracking
    await redis.setex(
      `job:active:${jobId}`,
      CACHE_TTL.JOB_TRACKING,
      Date.now().toString(),
    );

    const totalJobs = Array.from(this.currentJobs.values()).reduce(
      (sum, count) => sum + count,
      0,
    );
    logger.debug(
      `Job started: ${queueName} (${current + 1} in queue, ${totalJobs} total)`,
    );
  }

  async jobCompleted(queueName: string, jobId: string): Promise<void> {
    const current = this.currentJobs.get(queueName) || 0;
    if (current > 0) {
      this.currentJobs.set(queueName, current - 1);
    }

    // Remove job tracking
    await redis.del(`job:active:${jobId}`);

    const totalJobs = Array.from(this.currentJobs.values()).reduce(
      (sum, count) => sum + count,
      0,
    );
    logger.debug(
      `📉 Job completed: ${queueName} (${Math.max(0, current - 1)} in queue, ${totalJobs} total)`,
    );
  }

  async jobFailed(
    queueName: string,
    jobId: string,
    error: Error,
  ): Promise<void> {
    await this.jobCompleted(queueName, jobId);

    // Track failure for monitoring
    const failureKey = `failures:${queueName}:${new Date().toISOString().split("T")[0]}`;
    await redis.incr(failureKey);
    await redis.expire(failureKey, CACHE_TTL.RETRY_INFO);

    logger.warn(`Job failed: ${queueName} - ${error.message}`);
  }

  private async estimateWaitTime(
    queueName: string,
    priority: number,
  ): Promise<string> {
    try {
      const queueSize = await this.getQueueSize(queueName);
      const avgProcessingTime = await this.getAverageProcessingTime(queueName);
      const currentJobs = this.currentJobs.get(queueName) || 0;

      // Estimate based on queue position and processing time
      const estimatedMinutes = Math.ceil(
        ((queueSize + currentJobs) * avgProcessingTime) / 60,
      );

      // Adjust for priority (higher priority = shorter wait)
      const priorityMultiplier = Math.max(0.1, priority / 10);
      const adjustedMinutes = Math.ceil(estimatedMinutes * priorityMultiplier);

      if (adjustedMinutes < 5) return "1-5 minutes";
      if (adjustedMinutes < 30) return "5-30 minutes";
      if (adjustedMinutes < 120) return "30 minutes - 2 hours";
      return "2+ hours";
    } catch (error) {
      return "Unknown";
    }
  }

  private async getQueueSize(queueName: string): Promise<number> {
    try {
      // Get queue size from BullMQ
      const waitingKey = `bull:${queueName}:waiting`;
      const activeKey = `bull:${queueName}:active`;

      const [waiting, active] = await Promise.all([
        redis.llen(waitingKey),
        redis.llen(activeKey),
      ]);

      return waiting + active;
    } catch (error) {
      logger.warn(`Failed to get queue size for ${queueName}:`, error);
      return 0;
    }
  }

  private async getAverageProcessingTime(queueName: string): Promise<number> {
    try {
      // Get average processing time from recent completed jobs
      const statsKey = `queue:stats:${queueName}`;
      const avgTime = await redis.get(statsKey);

      return avgTime ? parseFloat(avgTime) : 120; // Default 2 minutes
    } catch (error) {
      return 120; // Default 2 minutes
    }
  }

  private async cleanupStaleJobs(): Promise<void> {
    const now = Date.now();

    // Only cleanup every 5 minutes
    if (now - this.lastCleanup < 300000) return;

    try {
      // Get all active job keys using SCAN
      const activeJobKeys = await this.scanKeys("job:active:*");
      let cleanedCount = 0;

      for (const key of activeJobKeys) {
        const startTime = await redis.get(key);
        if (startTime) {
          const jobAge = now - parseInt(startTime);

          // If job is older than 1 hour, consider it stale
          if (jobAge > 3600000) {
            await redis.del(key);
            cleanedCount++;
          }
        }
      }

      if (cleanedCount > 0) {
        logger.info(`Cleaned up ${cleanedCount} stale job tracking entries`);

        // Reset job counts (they'll be rebuilt as jobs complete)
        this.currentJobs.clear();
      }

      this.lastCleanup = now;
    } catch (error) {
      logger.warn("Failed to cleanup stale jobs:", error);
    }
  }

  // Get system load statistics
  getSystemLoad(): {
    totalJobs: number;
    maxJobs: number;
    utilizationPercent: number;
    queueBreakdown: Array<{ queue: string; jobs: number }>;
    status: "healthy" | "warning" | "critical";
  } {
    const totalJobs = Array.from(this.currentJobs.values()).reduce(
      (sum, count) => sum + count,
      0,
    );
    const utilizationPercent = Math.round(
      (totalJobs / this.config.maxConcurrentJobs) * 100,
    );

    let status: "healthy" | "warning" | "critical" = "healthy";
    if (utilizationPercent >= 90) status = "critical";
    else if (utilizationPercent >= 70) status = "warning";

    const queueBreakdown = Array.from(this.currentJobs.entries()).map(
      ([queue, jobs]) => ({
        queue,
        jobs,
      }),
    );

    return {
      totalJobs,
      maxJobs: this.config.maxConcurrentJobs,
      utilizationPercent,
      queueBreakdown,
      status,
    };
  }

  // Emergency methods for admin use
  async emergencyStop(): Promise<void> {
    logger.error("EMERGENCY STOP: Blocking all new jobs");
    this.config.maxConcurrentJobs = 0;
  }

  async emergencyResume(): Promise<void> {
    logger.info("EMERGENCY RESUME: Restoring normal operations");
    this.config.maxConcurrentJobs = parseInt(
      process.env.MAX_CONCURRENT_JOBS || "500",
    );
  }

  async scaleUp(newLimit: number): Promise<void> {
    const oldLimit = this.config.maxConcurrentJobs;
    this.config.maxConcurrentJobs = Math.max(newLimit, 1);
    logger.info(
      `Scaled up: ${oldLimit} -> ${this.config.maxConcurrentJobs} concurrent jobs`,
    );
  }

  async scaleDown(newLimit: number): Promise<void> {
    const oldLimit = this.config.maxConcurrentJobs;
    this.config.maxConcurrentJobs = Math.max(newLimit, 1);
    logger.info(
      `📉 Scaled down: ${oldLimit} -> ${this.config.maxConcurrentJobs} concurrent jobs`,
    );
  }
}
