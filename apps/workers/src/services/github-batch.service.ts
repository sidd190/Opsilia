import { logger } from "../config/logger";
import { GitHubService } from "./github.service";
import { scoreQueue } from "../queues";

interface BatchUser {
  userId: string;
  githubUsername: string;
  tier: number;
}

interface BatchResult {
  userId: string;
  username: string;
  success: boolean;
  score?: number;
  error?: string;
  processingTime: number;
}

export class GitHubBatchService {
  private githubService: GitHubService;
  private maxConcurrentUsers = 10;
  private batchSize = 50;

  constructor() {
    this.githubService = new GitHubService();
  }

  /**
   * Process multiple users efficiently in batches
   * Designed to handle 1000+ users with proper rate limiting
   */
  async processBatch(users: BatchUser[]): Promise<BatchResult[]> {
    logger.info(`🚀 Starting batch processing for ${users.length} users`);
    const startTime = Date.now();

    const results: BatchResult[] = [];

    // Process users in chunks to avoid overwhelming the API
    for (let i = 0; i < users.length; i += this.batchSize) {
      const chunk = users.slice(i, i + this.batchSize);
      logger.info(
        `📦 Processing batch ${Math.floor(i / this.batchSize) + 1}/${Math.ceil(users.length / this.batchSize)} (${chunk.length} users)`,
      );

      const chunkResults = await this.processChunk(chunk);
      results.push(...chunkResults);

      // Brief pause between batches to be respectful to GitHub API
      if (i + this.batchSize < users.length) {
        await this.sleep(1000); // 1 second pause
      }
    }

    const totalTime = Date.now() - startTime;
    const successCount = results.filter((r) => r.success).length;
    const avgTime = totalTime / users.length;

    logger.info(
      `✅ Batch processing completed: ${successCount}/${users.length} successful in ${totalTime}ms (${avgTime.toFixed(0)}ms/user)`,
    );

    return results;
  }

  private async processChunk(users: BatchUser[]): Promise<BatchResult[]> {
    // Process users in parallel with concurrency limit
    const semaphore = new Semaphore(this.maxConcurrentUsers);

    const promises = users.map(async (user) => {
      return semaphore.acquire(async () => {
        return this.processUser(user);
      });
    });

    return Promise.all(promises);
  }

  private async processUser(user: BatchUser): Promise<BatchResult> {
    const startTime = Date.now();

    try {
      logger.debug(`🔄 Processing user ${user.githubUsername}`);

      // Fetch GitHub stats efficiently (6-8 API calls total)
      const stats = await this.githubService.fetchUserStatsEfficiently(
        user.githubUsername,
        true, // Use cache
        user.userId,
      );

      // Save to database
      await this.githubService.saveStats(
        user.userId,
        user.githubUsername,
        stats,
      );

      // Queue score calculation
      await scoreQueue.add(
        "calculate-combined-score",
        {
          userId: user.userId,
          type: "github",
          data: {
            score: stats.score,
            stats: stats,
          },
        },
        {
          priority: user.tier === 0 ? 1 : 10,
        },
      );

      const processingTime = Date.now() - startTime;

      logger.info(
        `✅ Processed ${user.githubUsername}: ${stats.score} points in ${processingTime}ms`,
      );

      return {
        userId: user.userId,
        username: user.githubUsername,
        success: true,
        score: stats.score,
        processingTime,
      };
    } catch (error: any) {
      const processingTime = Date.now() - startTime;

      logger.error(
        `❌ Failed to process ${user.githubUsername}: ${error.message}`,
      );

      return {
        userId: user.userId,
        username: user.githubUsername,
        success: false,
        error: error.message,
        processingTime,
      };
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Get processing statistics
   */
  getStats() {
    return {
      maxConcurrentUsers: this.maxConcurrentUsers,
      batchSize: this.batchSize,
      estimatedApiCallsPerUser: 8, // Maximum API calls per user
      estimatedUsersPerHour: Math.floor(5000 / 8), // ~625 users per hour per token
    };
  }
}

/**
 * Simple semaphore for controlling concurrency
 */
class Semaphore {
  private permits: number;
  private waiting: Array<() => void> = [];

  constructor(permits: number) {
    this.permits = permits;
  }

  async acquire<T>(task: () => Promise<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      if (this.permits > 0) {
        this.permits--;
        this.executeTask(task, resolve, reject);
      } else {
        this.waiting.push(() => {
          this.permits--;
          this.executeTask(task, resolve, reject);
        });
      }
    });
  }

  private async executeTask<T>(
    task: () => Promise<T>,
    resolve: (value: T) => void,
    reject: (reason: any) => void,
  ) {
    try {
      const result = await task();
      resolve(result);
    } catch (error) {
      reject(error);
    } finally {
      this.permits++;
      if (this.waiting.length > 0) {
        const next = this.waiting.shift()!;
        next();
      }
    }
  }
}
