import { Injectable, Logger } from "@nestjs/common";
import { RedisService } from "../redis/redis.service";

export interface ValidationResult {
  isValid: boolean;
  username?: string;
  error?: string;
  responseTime?: number;
}

@Injectable()
export class ValidationService {
  private readonly logger = new Logger(ValidationService.name);
  private static readonly CACHE_DURATION = 5 * 60; // 5 minutes in seconds

  constructor(private redis: RedisService) {}

  async validateLeetCodeUsername(username: string): Promise<ValidationResult> {
    if (!username || username.trim().length === 0) {
      return { isValid: false, error: "Username cannot be empty" };
    }

    const trimmedUsername = username.trim();
    const cacheKey = `validation:leetcode:${trimmedUsername}`;

    // Check cache first
    try {
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        return JSON.parse(cached);
      }
    } catch (error) {
      this.logger.warn(`Cache read failed for ${cacheKey}:`, error);
    }

    const startTime = Date.now();

    try {
      const response = await fetch("https://leetcode.com/graphql", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36",
          Accept: "application/json",
          "Accept-Language": "en-US,en;q=0.9",
          Origin: "https://leetcode.com",
          Referer: "https://leetcode.com/",
        },
        body: JSON.stringify({
          query: `
            query getUserProfile($username: String!) {
              matchedUser(username: $username) {
                username
                profile {
                  realName
                  userAvatar
                }
              }
            }
          `,
          variables: { username: trimmedUsername },
        }),
      });

      const responseTime = Date.now() - startTime;

      if (!response.ok) {
        const result = {
          isValid: false,
          error: `HTTP ${response.status}: ${response.statusText}`,
          responseTime,
        };

        // Cache negative results for shorter time
        try {
          await this.redis.setex(cacheKey, 60, JSON.stringify(result)); // 1 minute for errors
        } catch (error) {
          this.logger.warn(`Cache write failed for ${cacheKey}:`, error);
        }

        return result;
      }

      const data = await response.json();

      if (data.errors) {
        const result = {
          isValid: false,
          error: data.errors[0]?.message || "GraphQL error",
          responseTime,
        };

        try {
          await this.redis.setex(cacheKey, 60, JSON.stringify(result)); // 1 minute for errors
        } catch (error) {
          this.logger.warn(`Cache write failed for ${cacheKey}:`, error);
        }

        return result;
      }

      const isValid = !!data.data?.matchedUser;
      const result = {
        isValid,
        username: isValid ? data.data.matchedUser.username : undefined,
        error: isValid ? undefined : "Username not found",
        responseTime,
      };

      // Cache the result
      try {
        const cacheDuration = isValid ? ValidationService.CACHE_DURATION : 60; // Cache valid results longer
        await this.redis.setex(cacheKey, cacheDuration, JSON.stringify(result));
      } catch (error) {
        this.logger.warn(`Cache write failed for ${cacheKey}:`, error);
      }

      return result;
    } catch (error: any) {
      const responseTime = Date.now() - startTime;

      let errorMessage = "Validation failed";
      if (error.name === "AbortError" || error.code === "ECONNABORTED") {
        errorMessage = "Request timeout";
      } else if (
        error.message?.includes("fetch") ||
        error.code === "ENOTFOUND"
      ) {
        errorMessage = "Network error";
      } else {
        errorMessage = error.message || "Unknown error";
      }

      const result = { isValid: false, error: errorMessage, responseTime };

      // Don't cache network errors
      if (!error.message?.includes("fetch") && error.code !== "ENOTFOUND") {
        try {
          await this.redis.setex(cacheKey, 60, JSON.stringify(result)); // 1 minute for errors
        } catch (cacheError) {
          this.logger.warn(`Cache write failed for ${cacheKey}:`, cacheError);
        }
      }

      return result;
    }
  }

  async validateGitHubUsername(username: string): Promise<ValidationResult> {
    if (!username || username.trim().length === 0) {
      return { isValid: false, error: "Username cannot be empty" };
    }

    const trimmedUsername = username.trim();
    const cacheKey = `validation:github:${trimmedUsername}`;

    // Check cache first
    try {
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        return JSON.parse(cached);
      }
    } catch (error) {
      this.logger.warn(`Cache read failed for ${cacheKey}:`, error);
    }

    const startTime = Date.now();

    try {
      const response = await fetch(
        `https://api.github.com/users/${trimmedUsername}`,
        {
          headers: {
            "User-Agent": "Opsilia-Validation/1.0",
            Accept: "application/vnd.github.v3+json",
          },
        },
      );

      const responseTime = Date.now() - startTime;

      if (response.status === 404) {
        const result = {
          isValid: false,
          error: "Username not found",
          responseTime,
        };

        try {
          await this.redis.setex(cacheKey, 60, JSON.stringify(result)); // 1 minute for 404s
        } catch (error) {
          this.logger.warn(`Cache write failed for ${cacheKey}:`, error);
        }

        return result;
      }

      if (!response.ok) {
        const result = {
          isValid: false,
          error: `HTTP ${response.status}: ${response.statusText}`,
          responseTime,
        };

        try {
          await this.redis.setex(cacheKey, 60, JSON.stringify(result)); // 1 minute for errors
        } catch (error) {
          this.logger.warn(`Cache write failed for ${cacheKey}:`, error);
        }

        return result;
      }

      const userData = await response.json();
      const result = {
        isValid: true,
        username: userData.login,
        responseTime,
      };

      // Cache the result
      try {
        await this.redis.setex(
          cacheKey,
          ValidationService.CACHE_DURATION,
          JSON.stringify(result),
        );
      } catch (error) {
        this.logger.warn(`Cache write failed for ${cacheKey}:`, error);
      }

      return result;
    } catch (error: any) {
      const responseTime = Date.now() - startTime;

      let errorMessage = "Validation failed";
      if (error.name === "AbortError" || error.code === "ECONNABORTED") {
        errorMessage = "Request timeout";
      } else if (
        error.message?.includes("fetch") ||
        error.code === "ENOTFOUND"
      ) {
        errorMessage = "Network error";
      } else {
        errorMessage = error.message || "Unknown error";
      }

      const result = { isValid: false, error: errorMessage, responseTime };

      // Don't cache network errors
      if (!error.message?.includes("fetch") && error.code !== "ENOTFOUND") {
        try {
          await this.redis.setex(cacheKey, 60, JSON.stringify(result)); // 1 minute for errors
        } catch (cacheError) {
          this.logger.warn(`Cache write failed for ${cacheKey}:`, cacheError);
        }
      }

      return result;
    }
  }
}
