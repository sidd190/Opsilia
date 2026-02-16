import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { Octokit } from "@octokit/rest";
import { GitHubAPIService } from "./github-api.service";
import { redis, CACHE_TTL } from "../config/redis";

export interface BatchUser {
  userId: string;
  username: string;
  priority: number;
  requestedAt: Date;
}

export interface BatchResult {
  userId: string;
  username: string;
  success: boolean;
  data?: any;
  error?: string;
  processingTime: number;
}

/**
 * Batch processor service for efficient GitHub data fetching
 * Migrated from singleton pattern to NestJS dependency injection
 */
@Injectable()
export class BatchProcessorService implements OnModuleInit {
  private readonly logger = new Logger(BatchProcessorService.name);
  private batchQueue: BatchUser[] = [];
  private processing = false;
  private batchSize = 50; // Process 50 users at once
  private batchTimeout = 30000; // 30 seconds max wait
  private lastBatchTime = 0;
  private processingIntervalId: NodeJS.Timeout | null = null;

  constructor(private readonly githubAPIManager: GitHubAPIService) {}

  onModuleInit() {
    this.startBatchProcessor();
  }

  async addToBatch(
    user: BatchUser,
  ): Promise<{ batched: boolean; estimatedTime: string }> {
    // Check if user is already in batch
    const existingIndex = this.batchQueue.findIndex(
      (u) => u.userId === user.userId,
    );
    if (existingIndex >= 0) {
      // Update priority if higher
      if (user.priority < this.batchQueue[existingIndex].priority) {
        this.batchQueue[existingIndex].priority = user.priority;
        this.sortBatchQueue();
      }

      return {
        batched: true,
        estimatedTime: this.estimateBatchTime(),
      };
    }

    // Add to batch queue
    this.batchQueue.push(user);
    this.sortBatchQueue();

    this.logger.debug(
      `Added user ${user.username} to batch queue (${this.batchQueue.length} users queued)`,
    );

    // Trigger immediate processing if batch is full or high priority
    if (this.batchQueue.length >= this.batchSize || user.priority <= 1) {
      this.processBatch().catch((error) => {
        this.logger.error("Batch processing failed:", error);
      });
    }

    return {
      batched: true,
      estimatedTime: this.estimateBatchTime(),
    };
  }

  private startBatchProcessor(): void {
    // Process batches every 30 seconds
    this.processingIntervalId = setInterval(() => {
      if (this.batchQueue.length > 0 && !this.processing) {
        this.processBatch().catch((error) => {
          this.logger.error("Scheduled batch processing failed:", error);
        });
      }
    }, this.batchTimeout);

    this.logger.debug(
      `Batch processor started: ${this.batchSize} users per batch, ${this.batchTimeout / 1000}s timeout`,
    );
  }

  private async processBatch(): Promise<void> {
    if (this.processing || this.batchQueue.length === 0) return;

    this.processing = true;
    this.lastBatchTime = Date.now();

    const batch = this.batchQueue.splice(0, this.batchSize);
    this.logger.log(`Processing batch of ${batch.length} users`);

    try {
      // Process batch using different strategies based on size
      let results: BatchResult[];

      if (batch.length <= 10) {
        // Small batch: Use individual API calls for better accuracy
        results = await this.processIndividualCalls(batch);
      } else if (batch.length <= 30) {
        // Medium batch: Use GraphQL for efficiency
        results = await this.processGraphQLBatch(batch);
      } else {
        // Large batch: Use mixed strategy
        results = await this.processMixedStrategy(batch);
      }

      // Store results and notify completion
      await this.storeResults(results);

      const successful = results.filter((r) => r.success).length;
      this.logger.log(
        `Batch completed: ${successful}/${results.length} successful`,
      );
    } catch (error) {
      this.logger.error("Batch processing error:", error);

      // Mark all as failed
      const failedResults: BatchResult[] = batch.map((user) => ({
        userId: user.userId,
        username: user.username,
        success: false,
        error:
          error instanceof Error ? error.message : "Batch processing failed",
        processingTime: Date.now() - this.lastBatchTime,
      }));

      await this.storeResults(failedResults);
    } finally {
      this.processing = false;
    }
  }

  private async processIndividualCalls(
    batch: BatchUser[],
  ): Promise<BatchResult[]> {
    const results: BatchResult[] = [];
    const octokit = await this.githubAPIManager.getOctokit();

    // Process users in parallel with concurrency limit
    const concurrency = 5;
    for (let i = 0; i < batch.length; i += concurrency) {
      const chunk = batch.slice(i, i + concurrency);

      const chunkResults = await Promise.allSettled(
        chunk.map((user) => this.processIndividualUser(octokit, user)),
      );

      chunkResults.forEach((result, index) => {
        const user = chunk[index];
        if (result.status === "fulfilled") {
          results.push(result.value);
        } else {
          results.push({
            userId: user.userId,
            username: user.username,
            success: false,
            error: result.reason?.message || "Individual processing failed",
            processingTime: 0,
          });
        }
      });
    }

    return results;
  }

  private async processIndividualUser(
    octokit: Octokit,
    user: BatchUser,
  ): Promise<BatchResult> {
    const startTime = Date.now();

    try {
      // Get basic user info and stats
      const [userInfo, commits, prs, issues] = await Promise.allSettled([
        octokit.rest.users.getByUsername({ username: user.username }),
        octokit.rest.search.commits({
          q: `author:${user.username}`,
          per_page: 1,
        }),
        octokit.rest.search.issuesAndPullRequests({
          q: `author:${user.username} type:pr`,
          per_page: 1,
        }),
        octokit.rest.search.issuesAndPullRequests({
          q: `author:${user.username} type:issue`,
          per_page: 1,
        }),
      ]);

      const userData =
        userInfo.status === "fulfilled" ? userInfo.value.data : null;
      const commitCount =
        commits.status === "fulfilled" ? commits.value.data.total_count : 0;
      const prCount =
        prs.status === "fulfilled" ? prs.value.data.total_count : 0;
      const issueCount =
        issues.status === "fulfilled" ? issues.value.data.total_count : 0;

      const data = {
        profile: userData,
        stats: {
          totalCommits: commitCount,
          totalPRs: prCount,
          totalIssues: issueCount,
          publicRepos: userData?.public_repos || 0,
          followers: userData?.followers || 0,
          totalStars: 0, // Would need additional API call
        },
        score: this.calculateQuickScore(
          commitCount,
          prCount,
          issueCount,
          userData?.public_repos || 0,
        ),
      };

      return {
        userId: user.userId,
        username: user.username,
        success: true,
        data,
        processingTime: Date.now() - startTime,
      };
    } catch (error) {
      return {
        userId: user.userId,
        username: user.username,
        success: false,
        error: error instanceof Error ? error.message : "Processing failed",
        processingTime: Date.now() - startTime,
      };
    }
  }

  private async processGraphQLBatch(
    batch: BatchUser[],
  ): Promise<BatchResult[]> {
    const startTime = Date.now();

    try {
      const octokit = await this.githubAPIManager.getOctokit();

      // Build GraphQL query for multiple users
      const query = this.buildBatchGraphQLQuery(batch);

      const response = await octokit.graphql(query);

      // Parse results
      return this.parseGraphQLResults(batch, response, startTime);
    } catch (error) {
      this.logger.error("GraphQL batch processing failed:", error);

      // Fallback to individual processing
      return this.processIndividualCalls(batch);
    }
  }

  private buildBatchGraphQLQuery(batch: BatchUser[]): string {
    const userQueries = batch
      .map(
        (user, index) => `
      user${index}: user(login: "${this.escapeGraphQLString(user.username)}") {
        login
        name
        avatarUrl
        bio
        company
        location
        publicRepositories {
          totalCount
        }
        followers {
          totalCount
        }
        following {
          totalCount
        }
        contributionsCollection {
          totalCommitContributions
          totalIssueContributions
          totalPullRequestContributions
          totalPullRequestReviewContributions
        }
        repositories(first: 10, orderBy: {field: STARGAZERS, direction: DESC}) {
          nodes {
            name
            stargazerCount
            forkCount
            primaryLanguage {
              name
            }
          }
          totalCount
        }
      }
    `,
      )
      .join("\n");

    return `
      query BatchUserQuery {
        ${userQueries}
      }
    `;
  }

  private escapeGraphQLString(str: string): string {
    return str
      .replace(/[\\"]/g, "\\$&")
      .replace(/\n/g, "\\n")
      .replace(/\r/g, "\\r")
      .replace(/\t/g, "\\t");
  }

  private parseGraphQLResults(
    batch: BatchUser[],
    response: any,
    startTime: number,
  ): BatchResult[] {
    const results: BatchResult[] = [];

    batch.forEach((user, index) => {
      const userData = response[`user${index}`];

      if (userData && userData.login) {
        const contributions = userData.contributionsCollection;
        const repos = userData.repositories.nodes || [];
        const totalStars = repos.reduce(
          (sum: number, repo: any) => sum + repo.stargazerCount,
          0,
        );

        const data = {
          profile: {
            login: userData.login,
            name: userData.name,
            avatar_url: userData.avatarUrl,
            bio: userData.bio,
            company: userData.company,
            location: userData.location,
            public_repos: userData.publicRepositories.totalCount,
            followers: userData.followers.totalCount,
            following: userData.following.totalCount,
          },
          stats: {
            totalCommits: contributions.totalCommitContributions,
            totalPRs: contributions.totalPullRequestContributions,
            totalIssues: contributions.totalIssueContributions,
            totalReviews: contributions.totalPullRequestReviewContributions,
            publicRepos: userData.publicRepositories.totalCount,
            followers: userData.followers.totalCount,
            totalStars,
          },
          repositories: repos.slice(0, 5),
          score: this.calculateQuickScore(
            contributions.totalCommitContributions,
            contributions.totalPullRequestContributions,
            contributions.totalIssueContributions,
            userData.publicRepositories.totalCount,
          ),
        };

        results.push({
          userId: user.userId,
          username: user.username,
          success: true,
          data,
          processingTime: Date.now() - startTime,
        });
      } else {
        results.push({
          userId: user.userId,
          username: user.username,
          success: false,
          error: "User not found or inaccessible",
          processingTime: Date.now() - startTime,
        });
      }
    });

    return results;
  }

  private async processMixedStrategy(
    batch: BatchUser[],
  ): Promise<BatchResult[]> {
    // Split batch by priority
    const highPriority = batch.filter((u) => u.priority <= 2);
    const normalPriority = batch.filter((u) => u.priority > 2);

    const results: BatchResult[] = [];

    // Process high priority users with GraphQL for speed
    if (highPriority.length > 0) {
      const highPriorityResults = await this.processGraphQLBatch(highPriority);
      results.push(...highPriorityResults);
    }

    // Process normal priority users in smaller chunks
    if (normalPriority.length > 0) {
      const chunkSize = 10;
      for (let i = 0; i < normalPriority.length; i += chunkSize) {
        const chunk = normalPriority.slice(i, i + chunkSize);
        const chunkResults = await this.processIndividualCalls(chunk);
        results.push(...chunkResults);
      }
    }

    return results;
  }

  private calculateQuickScore(
    commits: number,
    prs: number,
    issues: number,
    repos: number,
  ): number {
    // Quick scoring algorithm for batch processing
    return commits * 1 + prs * 6 + issues * 2 + repos * 5;
  }

  private async storeResults(results: BatchResult[]): Promise<void> {
    try {
      // Store results in Redis for retrieval
      const pipeline = redis.pipeline();

      results.forEach((result) => {
        const key = `batch:result:${result.userId}`;
        pipeline.setex(key, CACHE_TTL.BATCH_RESULT, JSON.stringify(result));
      });

      await pipeline.exec();

      // Update batch processing stats
      const successful = results.filter((r) => r.success).length;
      const avgProcessingTime =
        results.reduce((sum, r) => sum + r.processingTime, 0) / results.length;

      await redis.hset("batch:stats", {
        lastBatchSize: results.length.toString(),
        lastBatchSuccess: successful.toString(),
        lastBatchTime: Date.now().toString(),
        avgProcessingTime: Math.round(avgProcessingTime).toString(),
      });

      this.logger.log(
        `Batch results stored: ${successful}/${results.length} successful, avg ${Math.round(avgProcessingTime)}ms`,
      );
    } catch (error) {
      this.logger.error("Failed to store batch results:", error);
    }
  }

  private sortBatchQueue(): void {
    // Sort by priority (lower number = higher priority), then by request time
    this.batchQueue.sort((a, b) => {
      if (a.priority !== b.priority) {
        return a.priority - b.priority;
      }
      return a.requestedAt.getTime() - b.requestedAt.getTime();
    });
  }

  private estimateBatchTime(): string {
    const queuePosition = this.batchQueue.length;
    const batchesAhead = Math.ceil(queuePosition / this.batchSize);
    const estimatedMinutes = batchesAhead * 2; // Assume 2 minutes per batch

    if (estimatedMinutes < 1) return "< 1 minute";
    if (estimatedMinutes < 5) return `${estimatedMinutes} minutes`;
    if (estimatedMinutes < 30) return `${estimatedMinutes} minutes`;
    return "30+ minutes";
  }

  // Get batch processing statistics
  getBatchStats(): Promise<any> {
    return redis.hgetall("batch:stats");
  }

  // Get result for a specific user
  async getBatchResult(userId: string): Promise<BatchResult | null> {
    try {
      const result = await redis.get(`batch:result:${userId}`);
      return result ? JSON.parse(result) : null;
    } catch (error) {
      this.logger.warn(`Failed to get batch result for user ${userId}:`, error);
      return null;
    }
  }

  // Get current queue status
  getQueueStatus(): {
    queueLength: number;
    processing: boolean;
    estimatedWaitTime: string;
    lastBatchTime: number;
  } {
    return {
      queueLength: this.batchQueue.length,
      processing: this.processing,
      estimatedWaitTime: this.estimateBatchTime(),
      lastBatchTime: this.lastBatchTime,
    };
  }

  // Emergency queue flush (admin only)
  async flushQueue(): Promise<void> {
    this.logger.warn("Emergency queue flush requested");
    this.batchQueue = [];
  }
}
