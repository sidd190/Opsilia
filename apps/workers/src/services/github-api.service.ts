import { Injectable, Logger } from "@nestjs/common";
import { Octokit } from "@octokit/rest";
import { redis } from "../config/redis";

interface TokenUsage {
  remaining: number;
  resetTime: number;
  lastUsed: number;
}

/**
 * GitHub API service with token rotation and circuit breaker
 * Migrated from singleton pattern to NestJS dependency injection
 */
@Injectable()
export class GitHubAPIService {
  private readonly logger = new Logger(GitHubAPIService.name);
  private apiKeys: string[] = [];
  private rateLimitTracker = new Map<string, TokenUsage>();
  private currentKeyIndex = 0;
  private circuitBreaker = new Map<
    string,
    {
      failures: number;
      lastFailure: number;
      state: "CLOSED" | "OPEN" | "HALF_OPEN";
    }
  >();
  private maxConcurrentRequests = 1000;
  private currentRequests = 0;

  constructor() {
    this.initializeTokens();
  }

  private initializeTokens(): void {
    const tokens = [
      process.env.GITHUB_TOKEN_1,
      process.env.GITHUB_TOKEN_2,
      process.env.GITHUB_TOKEN_3,
      process.env.GITHUB_TOKEN_4,
      process.env.GITHUB_TOKEN_5,
      process.env.GITHUB_TOKEN_6,
      process.env.GITHUB_TOKEN_7,
      process.env.GITHUB_TOKEN_8,
      process.env.GITHUB_TOKEN_9,
      process.env.GITHUB_TOKEN_10,
    ].filter(Boolean) as string[];

    if (tokens.length === 0) {
      const fallbackToken =
        process.env.GITHUB_TOKEN || process.env.GITHUB_FALLBACK_TOKENS;
      if (fallbackToken) {
        const splitTokens = fallbackToken
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean);
        tokens.push(...splitTokens);
        this.logger.log(`Using ${splitTokens.length} fallback GitHub token(s)`);
      } else {
        this.logger.warn(
          "No GitHub tokens configured - using public API with severe rate limits (60 requests/hour)",
        );
        tokens.push("");
      }
    }

    this.apiKeys = tokens;
    this.logger.debug(
      `Initialized GitHub API manager with ${this.apiKeys.length} token(s)`,
    );
    this.apiKeys.forEach((token, index) => {
      const tokenPreview = token ? `${token.substring(0, 7)}...` : "public-api";
      this.logger.debug(
        `  Token ${index + 1}: ${tokenPreview} (${token ? "authenticated" : "public"})`,
      );
    });

    this.apiKeys.forEach((token) => {
      this.circuitBreaker.set(token, {
        failures: 0,
        lastFailure: 0,
        state: "CLOSED",
      });
    });
  }

  async getOctokit(): Promise<Octokit> {
    if (this.currentRequests >= this.maxConcurrentRequests) {
      const error = new Error(
        `Maximum concurrent requests reached (${this.currentRequests}/${this.maxConcurrentRequests}). Please try again later.`,
      );
      this.logger.warn(error.message);
      throw error;
    }

    const token = await this.getAvailableToken();
    if (token == null) {
      const stats = this.getStats();
      const error = new Error(
        `No available GitHub tokens. All ${stats.totalTokens} tokens are rate limited or in circuit breaker state.`,
      );
      this.logger.error(error.message);
      this.logger.error("Token status:", JSON.stringify(stats.tokens, null, 2));
      throw error;
    }

    this.currentRequests++;
    try {
      const octokit = new Octokit({
        auth: token || undefined, // Don't pass empty string, use undefined for public API
        request: {
          timeout: 15000, // Increased timeout
        },
      });

      // Wrap octokit to track usage and handle errors
      return this.wrapOctokit(octokit, token);
    } catch (error) {
      this.currentRequests--;
      throw error;
    }
  }

  private async getAvailableToken(): Promise<string | null> {
    const now = Date.now();

    // First, try to find a token that's not rate limited
    for (let i = 0; i < this.apiKeys.length; i++) {
      const tokenIndex = (this.currentKeyIndex + i) % this.apiKeys.length;
      const token = this.apiKeys[tokenIndex];

      // Check circuit breaker state
      const breaker = this.circuitBreaker.get(token)!;
      if (breaker.state === "OPEN") {
        if (now - breaker.lastFailure > 60000) {
          // 1 minute
          breaker.state = "HALF_OPEN";
          this.logger.log(
            `Circuit breaker HALF_OPEN for token ${tokenIndex + 1}`,
          );
        } else {
          this.logger.debug(
            `Skipping token ${tokenIndex + 1} - circuit breaker OPEN`,
          );
          continue; // Skip this token
        }
      }

      const usage = this.rateLimitTracker.get(token);
      if (!usage || usage.remaining > 50 || now > usage.resetTime) {
        this.currentKeyIndex = (tokenIndex + 1) % this.apiKeys.length;
        if (!usage || now > usage.resetTime) {
          this.rateLimitTracker.set(token, {
            remaining: token ? 5000 : 60,
            resetTime: now + 3600000,
            lastUsed: now,
          });
        }

        this.logger.log(
          `Using GitHub token ${tokenIndex + 1} (${usage?.remaining || 5000} requests remaining)`,
        );
        return token;
      } else {
        const resetIn = Math.round((usage.resetTime - now) / 60000);
        this.logger.debug(
          `Skipping token ${tokenIndex + 1} - rate limited (${usage.remaining} remaining, resets in ${resetIn}m)`,
        );
      }
    }

    this.logger.warn("All GitHub tokens are rate limited or circuit broken:");
    this.apiKeys.forEach((token, index) => {
      const usage = this.rateLimitTracker.get(token);
      const breaker = this.circuitBreaker.get(token)!;
      const resetIn = usage ? Math.round((usage.resetTime - now) / 60000) : 0;
      this.logger.warn(
        `  Token ${index + 1}: ${usage?.remaining || 0} remaining, resets in ${resetIn}m, circuit: ${breaker.state}`,
      );
    });

    return null;
  }

  private wrapOctokit(octokit: Octokit, token: string): Octokit {
    // Use Octokit's built-in hook system instead of overriding methods
    octokit.hook.before("request", async (options) => {
      this.logger.debug(`GitHub API request: ${options.method} ${options.url}`);
    });

    octokit.hook.after("request", async (response, options) => {
      // Update rate limit tracking from response headers
      this.updateRateLimitFromResponse(token, response);

      // Reset circuit breaker on success
      const breaker = this.circuitBreaker.get(token)!;
      if (breaker.state === "HALF_OPEN") {
        breaker.state = "CLOSED";
        breaker.failures = 0;
        this.logger.log(`Circuit breaker CLOSED for token`);
      }
    });

    octokit.hook.error("request", async (error: any, options) => {
      // Handle rate limiting
      if (error.status === 403 && error.message?.includes("rate limit")) {
        this.handleRateLimit(token, error);
      }

      // Handle other API errors
      if (error.status >= 500 || error.code === "ECONNRESET") {
        this.handleCircuitBreaker(token, error);
      }

      // Always decrement request count on error
      this.currentRequests--;

      throw error;
    });

    // Decrement request count on successful completion
    octokit.hook.after("request", async () => {
      this.currentRequests--;
    });

    return octokit;
  }

  private updateRateLimitFromResponse(token: string, response: any): void {
    const headers = response.headers;
    if (headers["x-ratelimit-remaining"] && headers["x-ratelimit-reset"]) {
      const remaining = parseInt(headers["x-ratelimit-remaining"]);
      const resetTime = parseInt(headers["x-ratelimit-reset"]) * 1000; // Convert to milliseconds

      this.rateLimitTracker.set(token, {
        remaining,
        resetTime,
        lastUsed: Date.now(),
      });

      if (remaining < 100) {
        this.logger.warn(
          `⚠️ GitHub token approaching rate limit: ${remaining} requests remaining`,
        );
      }
    }
  }

  private handleRateLimit(token: string, error: any): void {
    this.logger.warn(`GitHub token rate limited:`, error.message);

    // Mark token as rate limited
    const resetTime = error.response?.headers?.["x-ratelimit-reset"]
      ? parseInt(error.response.headers["x-ratelimit-reset"]) * 1000
      : Date.now() + 3600000; // Default to 1 hour

    this.rateLimitTracker.set(token, {
      remaining: 0,
      resetTime,
      lastUsed: Date.now(),
    });
  }

  private handleCircuitBreaker(token: string, error: any): void {
    const breaker = this.circuitBreaker.get(token)!;
    breaker.failures++;
    breaker.lastFailure = Date.now();

    if (breaker.failures >= 5) {
      breaker.state = "OPEN";
      this.logger.error(
        `Circuit breaker OPEN for GitHub token (${breaker.failures} failures)`,
      );
    }

    this.logger.warn(
      `GitHub API error (${breaker.failures}/5 failures):`,
      error.message,
    );
  }

  // Get statistics for monitoring
  getStats(): any {
    const stats = {
      totalTokens: this.apiKeys.length,
      currentRequests: this.currentRequests,
      maxConcurrentRequests: this.maxConcurrentRequests,
      tokens: this.apiKeys.map((token, index) => {
        const usage = this.rateLimitTracker.get(token);
        const breaker = this.circuitBreaker.get(token)!;

        return {
          index: index + 1,
          remaining: usage?.remaining || 5000,
          resetTime: usage?.resetTime || 0,
          circuitState: breaker.state,
          failures: breaker.failures,
        };
      }),
    };

    return stats;
  }

  // Force reset a token's circuit breaker (for admin use)
  resetCircuitBreaker(tokenIndex: number): void {
    if (tokenIndex >= 0 && tokenIndex < this.apiKeys.length) {
      const token = this.apiKeys[tokenIndex];
      const breaker = this.circuitBreaker.get(token)!;
      breaker.state = "CLOSED";
      breaker.failures = 0;
      breaker.lastFailure = 0;

      this.logger.log(
        `Manually reset circuit breaker for token ${tokenIndex + 1}`,
      );
    }
  }

  // Get health status
  getHealthStatus(): {
    healthy: boolean;
    availableTokens: number;
    totalTokens: number;
  } {
    const now = Date.now();
    let availableTokens = 0;

    for (const token of this.apiKeys) {
      const usage = this.rateLimitTracker.get(token);
      const breaker = this.circuitBreaker.get(token)!;

      const isRateLimited =
        usage && usage.remaining <= 100 && now < usage.resetTime;
      const isCircuitOpen =
        breaker.state === "OPEN" && now - breaker.lastFailure < 60000;

      if (!isRateLimited && !isCircuitOpen) {
        availableTokens++;
      }
    }

    return {
      healthy: availableTokens > 0,
      availableTokens,
      totalTokens: this.apiKeys.length,
    };
  }
}
