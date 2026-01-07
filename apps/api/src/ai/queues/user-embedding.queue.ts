import { Injectable, Logger } from '@nestjs/common';
import { Queue } from 'bullmq';

@Injectable()
export class UserEmbeddingQueue {
  private readonly logger = new Logger(UserEmbeddingQueue.name);
  private queue: Queue;

  constructor() {
    const redisConnection = {
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379'),
      maxRetriesPerRequest: null,
    };

    // Parse and validate rate limiting configuration
    const rateLimitMax = parseInt(process.env.EMBEDDING_RATE_LIMIT_MAX || '100', 10);
    const rateLimitDuration = parseInt(process.env.EMBEDDING_RATE_LIMIT_DURATION || '60000', 10);

    // Validate rate limit values
    const validRateLimitMax = Math.max(1, Math.min(10000, rateLimitMax));
    const validRateLimitDuration = Math.max(1000, Math.min(600000, rateLimitDuration));

    if (rateLimitMax !== validRateLimitMax || rateLimitDuration !== validRateLimitDuration) {
      this.logger.warn(
        `Invalid rate limit configuration adjusted: ` +
        `MAX: ${rateLimitMax}->${validRateLimitMax}, ` +
        `DURATION: ${rateLimitDuration}->${validRateLimitDuration}ms`
      );
    }

    // Initialize queue for user embedding generation
    this.queue = new Queue('user-embedding', {
      connection: redisConnection,
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 1000,
        },
        removeOnComplete: {
          age: 24 * 3600, // 24 hours
        },
        removeOnFail: {
          age: 7 * 24 * 3600, // 7 days
        },
      },
    });

    // Log queue configuration
    this.logger.log(
      `[CONFIG] User embedding queue initialized:`
    );
    this.logger.log(`  - Redis: ${redisConnection.host}:${redisConnection.port}`);
    this.logger.log(`  - Rate limit: ${validRateLimitMax} jobs per ${validRateLimitDuration}ms`);
    this.logger.log(`  - Retry attempts: 3 with exponential backoff`);
    this.logger.log(`  - Job retention: 24h (completed), 7d (failed)`);
    this.logger.log(`  - Priority support: Enabled (1=highest, 10=lowest)`);
  }

  /**
   * Add a job to generate embedding for a user
   * @param userId User ID
   * @param priority Priority level (1=highest, 10=lowest)
   * @returns Job ID
   */
  async addEmbeddingJob(userId: string, priority: number = 5): Promise<string> {
    try {
      const job = await this.queue.add(
        'generate-embedding',
        { userId },
        {
          priority, // Lower number = higher priority (1=highest, 10=lowest)
        }
      );

      this.logger.debug(
        `Queued embedding job for user ${userId} with priority ${priority} (job ID: ${job.id})`
      );

      return job.id!;
    } catch (error: any) {
      this.logger.error(
        `Failed to queue embedding job for user ${userId}: ${error.message}`,
        error.stack
      );
      throw error;
    }
  }

  /**
   * Get queue statistics
   * @returns Queue statistics including waiting, active, completed, and failed job counts
   */
  async getQueueStats(): Promise<{
    waiting: number;
    active: number;
    completed: number;
    failed: number;
    delayed: number;
    paused: boolean;
  }> {
    const [waiting, active, completed, failed, delayed, isPaused] = await Promise.all([
      this.queue.getWaitingCount(),
      this.queue.getActiveCount(),
      this.queue.getCompletedCount(),
      this.queue.getFailedCount(),
      this.queue.getDelayedCount(),
      this.queue.isPaused(),
    ]);

    return {
      waiting,
      active,
      completed,
      failed,
      delayed,
      paused: isPaused,
    };
  }

  /**
   * Get queue health status
   * @returns Health status with metrics
   */
  async getHealth(): Promise<{
    healthy: boolean;
    queueName: string;
    stats: {
      waiting: number;
      active: number;
      completed: number;
      failed: number;
      delayed: number;
      paused: boolean;
    };
    warnings: string[];
  }> {
    const stats = await this.getQueueStats();
    const warnings: string[] = [];
    let healthy = true;

    // Check for potential issues
    if (stats.waiting > 1000) {
      warnings.push(`High queue backlog: ${stats.waiting} jobs waiting`);
      healthy = false;
    }

    if (stats.failed > 100) {
      warnings.push(`High failure rate: ${stats.failed} failed jobs`);
    }

    if (stats.paused) {
      warnings.push('Queue is paused');
      healthy = false;
    }

    return {
      healthy,
      queueName: 'user-embedding',
      stats,
      warnings,
    };
  }

  /**
   * Clean old completed and failed jobs
   * @param completedAge Age in seconds for completed jobs (default: 24 hours)
   * @param failedAge Age in seconds for failed jobs (default: 7 days)
   * @returns Number of jobs cleaned
   */
  async cleanOldJobs(
    completedAge: number = 24 * 3600,
    failedAge: number = 7 * 24 * 3600,
  ): Promise<{ completed: number; failed: number }> {
    const [completed, failed] = await Promise.all([
      this.queue.clean(completedAge * 1000, 100, 'completed'),
      this.queue.clean(failedAge * 1000, 100, 'failed'),
    ]);

    this.logger.log(
      `Cleaned old jobs: ${completed.length} completed, ${failed.length} failed`
    );

    return {
      completed: completed.length,
      failed: failed.length,
    };
  }

  /**
   * Close the queue connection
   */
  async close(): Promise<void> {
    await this.queue.close();
    this.logger.log('User embedding queue closed');
  }
}

