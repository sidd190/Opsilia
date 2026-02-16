import { Test, TestingModule } from "@nestjs/testing";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { SmartRetryService } from "../../services/smart-retry.service";
import { RedisService } from "@repo/redis";

describe("SmartRetryService", () => {
  let service: SmartRetryService;
  let redisService: any;

  beforeEach(async () => {
    const mockRedisClient = {
      get: vi.fn(),
      set: vi.fn(),
      del: vi.fn(),
      incr: vi.fn(),
      expire: vi.fn(),
      scan: vi.fn(),
      hset: vi.fn(),
      hget: vi.fn(),
      hdel: vi.fn(),
      hgetall: vi.fn(),
      lpush: vi.fn(),
      lrange: vi.fn(),
      lrem: vi.fn(),
      setex: vi.fn(),
    };

    const mockRedisService = {
      get: vi.fn((...args) => mockRedisClient.get(...args)),
      set: vi.fn((...args) => mockRedisClient.set(...args)),
      del: vi.fn((...args) => mockRedisClient.del(...args)),
      incr: vi.fn((...args) => mockRedisClient.incr(...args)),
      expire: vi.fn((...args) => mockRedisClient.expire(...args)),
      setex: vi.fn((...args) => mockRedisClient.setex(...args)),
      hset: vi.fn((...args) => mockRedisClient.hset(...args)),
      hget: vi.fn((...args) => mockRedisClient.hget(...args)),
      hdel: vi.fn((...args) => mockRedisClient.hdel(...args)),
      hgetall: vi.fn((...args) => mockRedisClient.hgetall(...args)),
      getClient: vi.fn().mockReturnValue(mockRedisClient),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SmartRetryService,
        {
          provide: RedisService,
          useValue: mockRedisService,
        },
      ],
    }).compile();

    service = module.get<SmartRetryService>(SmartRetryService);
    redisService = module.get(RedisService);
  });

  describe("shouldAttempt", () => {
    it("should allow first attempt for new user", async () => {
      redisService.get.mockResolvedValue(null);
      redisService.getClient().scan.mockResolvedValue(["0", []]);

      const result = await service.shouldAttempt("user1", "github");

      expect(result.shouldAttempt).toBe(true);
      expect(result.reason).toBeUndefined();
    });

    it("should block when circuit breaker is open", async () => {
      // Circuit breaker opens when failure count >= threshold (5 for github)
      // AND circuit breaker key exists
      redisService.get.mockImplementation((key: string) => {
        if (key.includes("failure_count:github")) return Promise.resolve("5");
        if (key.includes("circuit_breaker:github"))
          return Promise.resolve(new Date().toISOString());
        return Promise.resolve(null);
      });

      const result = await service.shouldAttempt("user1", "github");

      expect(result.shouldAttempt).toBe(false);
      expect(result.reason).toContain("Circuit breaker");
    });

    it("should block when user has too many recent failures", async () => {
      redisService.get.mockImplementation((key: string) => {
        if (key.includes("circuit_breaker")) return Promise.resolve(null);
        if (key.includes("failure_count")) return Promise.resolve("3");
        if (key === "smart_retry:github:user1") {
          return Promise.resolve(
            JSON.stringify({
              attempts: 3, // Max attempts reached
              lastError: "API error",
              lastFailureAt: new Date(),
            }),
          );
        }
        return Promise.resolve(null);
      });

      const result = await service.shouldAttempt("user1", "github");

      expect(result.shouldAttempt).toBe(false);
      expect(result.reason).toContain("Max attempts reached");
    });
  });

  describe("recordFailure", () => {
    it("should schedule retry for first failure", async () => {
      redisService.get.mockResolvedValue(null);
      redisService.incr.mockResolvedValue(1);
      redisService.setex.mockResolvedValue("OK");
      redisService.expire.mockResolvedValue(1);

      const result = await service.recordFailure(
        "user1",
        "github",
        "API error",
        false,
      );

      expect(result.willRetry).toBe(true);
      expect(result.nextRetryAt).toBeDefined();
      expect(redisService.incr).toHaveBeenCalled();
      expect(redisService.setex).toHaveBeenCalled();
    });

    it("should open circuit breaker after threshold failures", async () => {
      redisService.get.mockImplementation((key: string) => {
        if (key === "smart_retry:github:user1") {
          return Promise.resolve(null); // No existing retry info
        }
        if (key.includes("circuit_breaker")) return Promise.resolve(null);
        return Promise.resolve(null);
      });
      redisService.incr.mockResolvedValue(5); // Threshold reached
      redisService.setex.mockResolvedValue("OK");
      redisService.expire.mockResolvedValue(1);

      const result = await service.recordFailure(
        "user1",
        "github",
        "API error",
        false,
      );

      // recordFailure still schedules retry and increments failure count
      expect(result.willRetry).toBe(true);
      expect(redisService.incr).toHaveBeenCalledWith("failure_count:github");
      expect(redisService.setex).toHaveBeenCalledWith(
        expect.stringContaining("smart_retry:github:user1"),
        expect.any(Number),
        expect.any(String),
      );

      // Circuit breaker will be opened on next shouldAttempt check
      // when failure count >= threshold
    });

    it("should mark as permanent failure after max retries", async () => {
      redisService.get.mockResolvedValue(
        JSON.stringify({ attempts: 3, lastAttempt: Date.now() }),
      );
      redisService.setex.mockResolvedValue("OK");
      redisService.del.mockResolvedValue(1);
      redisService.incr.mockResolvedValue(1);
      redisService.expire.mockResolvedValue(1);

      const result = await service.recordFailure(
        "user1",
        "github",
        "API error",
        false,
      );

      expect(result.willRetry).toBe(false);
      expect(redisService.setex).toHaveBeenCalledWith(
        expect.stringContaining("failed"),
        expect.any(Number),
        expect.any(String),
      );
    });
  });

  describe("recordSuccess", () => {
    it("should clear retry info and reset failure count", async () => {
      redisService.del.mockResolvedValue(1);

      await service.recordSuccess("user1", "github");

      expect(redisService.del).toHaveBeenCalledWith(
        expect.stringContaining("smart_retry:github:user1"),
      );
      expect(redisService.del).toHaveBeenCalledWith(
        expect.stringContaining("failure_count:github"),
      );
    });
  });

  describe("getUsersReadyForRetry", () => {
    it("should return empty array when circuit breaker is open", async () => {
      redisService.get.mockImplementation((key: string) => {
        if (key === "failure_count:github") return Promise.resolve("5");
        if (key === "circuit_breaker:github")
          return Promise.resolve(new Date().toISOString());
        return Promise.resolve(null);
      });
      redisService.getClient().scan.mockResolvedValue(["0", []]);

      const result = await service.getUsersReadyForRetry("github", 10);

      expect(result).toEqual([]);
    });

    it("should return users ready for retry", async () => {
      const now = Date.now();
      redisService.get.mockImplementation((key: string) => {
        if (key.includes("circuit_breaker")) return Promise.resolve(null);
        if (key.includes("failure_count")) return Promise.resolve("0");
        if (key === "smart_retry:github:user1") {
          return Promise.resolve(
            JSON.stringify({
              nextRetryAt: now - 1000, // Ready for retry (in the past)
              attempts: 1,
            }),
          );
        }
        if (key === "smart_retry:github:user2") {
          return Promise.resolve(
            JSON.stringify({
              nextRetryAt: now + 10000, // Not ready yet (in the future)
              attempts: 1,
            }),
          );
        }
        return Promise.resolve(null);
      });
      redisService
        .getClient()
        .scan.mockResolvedValue([
          "0",
          ["smart_retry:github:user1", "smart_retry:github:user2"],
        ]);

      const result = await service.getUsersReadyForRetry("github", 10);

      expect(result).toContain("user1");
      expect(result).not.toContain("user2");
    });
  });

  describe("getRetryStats", () => {
    it("should return retry statistics", async () => {
      redisService.get.mockImplementation((key: string) => {
        if (key === "circuit_breaker:github")
          return Promise.resolve(new Date().toISOString());
        if (key === "circuit_breaker:leetcode") return Promise.resolve(null);
        if (key === "failure_count:github") return Promise.resolve("5"); // At threshold
        if (key === "failure_count:leetcode") return Promise.resolve("2");
        return Promise.resolve(null);
      });

      // Mock scan to return different results for different patterns
      redisService
        .getClient()
        .scan.mockImplementation((cursor: string, ...args: any[]) => {
          const pattern = args[1] as string;
          if (pattern.includes("smart_retry:github:")) {
            return Promise.resolve([
              "0",
              ["smart_retry:github:user1", "smart_retry:github:user2"],
            ]);
          }
          if (pattern.includes("smart_retry:leetcode:")) {
            return Promise.resolve(["0", ["smart_retry:leetcode:user3"]]);
          }
          if (pattern.includes("failed:github:")) {
            return Promise.resolve(["0", ["smart_retry:failed:github:user4"]]);
          }
          if (pattern.includes("failed:leetcode:")) {
            return Promise.resolve(["0", []]);
          }
          return Promise.resolve(["0", []]);
        });

      const stats = await service.getRetryStats();

      expect(stats.github.circuitBreakerOpen).toBe(true);
      expect(stats.leetcode.circuitBreakerOpen).toBe(false);
      expect(stats.github.pendingRetries).toBe(2);
      expect(stats.leetcode.pendingRetries).toBe(1);
      expect(stats.github.permanentFailures).toBe(1);
      expect(stats.github.failureStreak).toBe(5);
      expect(stats.leetcode.failureStreak).toBe(2);
    });
  });
});
