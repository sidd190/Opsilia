export interface LeetCodeValidationResult {
  isValid: boolean;
  username?: string;
  error?: string;
  responseTime?: number;
}

export class LeetCodeValidator {
  private static readonly CACHE_DURATION = 5 * 60 * 1000; // 5 minutes
  private static cache = new Map<
    string,
    { result: LeetCodeValidationResult; timestamp: number }
  >();

  static async validateUsername(
    username: string,
  ): Promise<LeetCodeValidationResult> {
    if (!username || username.trim().length === 0) {
      return { isValid: false, error: "Username cannot be empty" };
    }

    const trimmedUsername = username.trim();

    // Check cache first
    const cached = this.cache.get(trimmedUsername);
    if (cached && Date.now() - cached.timestamp < this.CACHE_DURATION) {
      return cached.result;
    }

    const startTime = Date.now();

    try {
      const apiUrl =
        process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
      const response = await fetch(
        `${apiUrl}/validation/leetcode/${encodeURIComponent(trimmedUsername)}`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
        },
      );

      const responseTime = Date.now() - startTime;

      if (!response.ok) {
        const result = {
          isValid: false,
          error: `HTTP ${response.status}: ${response.statusText}`,
          responseTime,
        };
        this.cache.set(trimmedUsername, { result, timestamp: Date.now() });
        return result;
      }

      const data = await response.json();

      // Add response time from frontend
      const result = {
        ...data,
        responseTime: data.responseTime || responseTime,
      };

      // Cache the result
      this.cache.set(trimmedUsername, { result, timestamp: Date.now() });

      return result;
    } catch (error: any) {
      const responseTime = Date.now() - startTime;

      let errorMessage = "Validation failed";
      if (error.name === "AbortError") {
        errorMessage = "Request timeout";
      } else if (
        error.message?.includes("fetch") ||
        error.message?.includes("NetworkError")
      ) {
        errorMessage = "Network error - please check your connection";
      } else {
        errorMessage = error.message || "Unknown error";
      }

      const result = { isValid: false, error: errorMessage, responseTime };

      // Don't cache network errors
      if (error.name !== "AbortError" && !error.message?.includes("fetch")) {
        this.cache.set(trimmedUsername, { result, timestamp: Date.now() });
      }

      return result;
    }
  }

  static clearCache(): void {
    this.cache.clear();
  }

  static getCacheStats(): { size: number; entries: string[] } {
    return {
      size: this.cache.size,
      entries: Array.from(this.cache.keys()),
    };
  }

  // Performance analysis
  static async performanceTest(usernames: string[]): Promise<{
    totalTime: number;
    averageTime: number;
    successRate: number;
    results: Array<{ username: string; result: LeetCodeValidationResult }>;
  }> {
    const startTime = Date.now();
    const results: Array<{
      username: string;
      result: LeetCodeValidationResult;
    }> = [];

    for (const username of usernames) {
      const result = await this.validateUsername(username);
      results.push({ username, result });
    }

    const totalTime = Date.now() - startTime;
    const successCount = results.filter((r) => r.result.isValid).length;

    return {
      totalTime,
      averageTime: totalTime / usernames.length,
      successRate: (successCount / usernames.length) * 100,
      results,
    };
  }
}
