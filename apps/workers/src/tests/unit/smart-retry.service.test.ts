import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { SmartRetryService } from "../../services/smart-retry.service";
import { redis } from "../../config/redis";

vi.mock("../../config/redis");

describe("SmartRetryService", () => {
  let service: SmartRetryService;

  beforeEach(() => {
    service = new SmartRetryService();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  describe("shouldAttempt", () => {
    it("should allow first attempt for new user", async () => {
      vi.mocked(redis.get).mockResolvedValue(null);
      vi.mocked(redis.scan).mockResolvedValue(["0", []]);

      const result = await service.shouldAttempt("user1", "github");

      expect(result.shouldAttempt).toBe(true);
      expect(result.reason).toBeUndefined();
    });

    it("should block when circuit breaker is open", async () => {
      vi.mocked(redis.get)
        .mockResolvedValueOnce("5") // failure count
        .mockResolvedValueOnce(new Date().toISOString()); // breaker time

      const result = await service.shouldAttempt("user1", "github");

      expect(result.shouldAttempt).toBe(false);
      expect(result.reason).toContain("Circuit breaker open");
    });

    it("should block user who exceeded max attempts", async () => {
      vi.mocked(redis.get)
        .mockResolvedValueOnce(null) // no circuit breaker
        .mockResolvedValueOnce(JSON.stringify({ attempts: 3 })); // user retry info

      const result = await service.shouldAttempt("user1", "github");

      expect(result.shouldAttempt).toBe(false);
      expect(result.reason).toContain("Max attempts reached");
    });
  });

  describe("recordFailure", () => {
    it("should schedule retry for first failure", async () => {
      vi.mocked(redis.get).mockResolvedValue(null);
      vi.mocked(redis.setex).mockResolvedValue("OK");
      vi.mocked(redis.incr).mockResolvedValue(1);
      vi.mocked(redis.expire).mockResolvedValue(1);

      const result = await service.recordFailure(
        "user1",
        "github",
        "API Error",
      );

      expect(result.willRetry).toBe(true);
      expect(result.nextRetryAt).toBeDefined();
      expect(redis.setex).toHaveBeenCalled();
    });

    it("should mark as permanent failure after max attempts", async () => {
      vi.mocked(redis.get).mockResolvedValue(JSON.stringify({ attempts: 2 }));
      vi.mocked(redis.setex).mockResolvedValue("OK");
      vi.mocked(redis.del).mockResolvedValue(1);

      const result = await service.recordFailure(
        "user1",
        "github",
        "Final Error",
      );

      expect(result.willRetry).toBe(false);
      expect(result.nextRetryAt).toBeUndefined();
    });

    it("should use longer delay for rate limit errors", async () => {
      vi.mocked(redis.get).mockResolvedValue(null);
      vi.mocked(redis.setex).mockResolvedValue("OK");
      vi.mocked(redis.incr).mockResolvedValue(1);
      vi.mocked(redis.expire).mockResolvedValue(1);

      const result = await service.recordFailure(
        "user1",
        "github",
        "Rate limit exceeded",
        true,
      );

      expect(result.willRetry).toBe(true);
      expect(result.nextRetryAt).toBeDefined();

      const delay = result.nextRetryAt!.getTime() - Date.now();
      expect(delay).toBeGreaterThanOrEqual(3600000); // At least 1 hour for rate limits
    });
  });

  describe("recordSuccess", () => {
    it("should clear retry info and reset failure count", async () => {
      vi.mocked(redis.del).mockResolvedValue(1);

      await service.recordSuccess("user1", "github");

      expect(redis.del).toHaveBeenCalledWith("smart_retry:github:user1");
      expect(redis.del).toHaveBeenCalledWith("failure_count:github");
    });
  });

  describe("getUsersReadyForRetry", () => {
    it("should return empty array when circuit breaker is open", async () => {
      vi.mocked(redis.get).mockResolvedValue("5");
      vi.mocked(redis.scan).mockResolvedValue(["0", []]);

      const result = await service.getUsersReadyForRetry("github", 5);

      expect(result).toEqual([]);
    });

    it("should return users ready for retry", async () => {
      const pastTime = new Date(Date.now() - 60000).toISOString();

      // Mock circuit breaker check
      vi.mocked(redis.get).mockImplementation((key: string) => {
        if (key.includes("failure_count")) return Promise.resolve("0");
        if (key.includes("circuit_breaker")) return Promise.resolve(null);
        if (key === "smart_retry:github:user1") {
          return Promise.resolve(JSON.stringify({ nextRetryAt: pastTime }));
        }
        if (key === "smart_retry:github:user2") {
          return Promise.resolve(
            JSON.stringify({
              nextRetryAt: new Date(Date.now() + 60000).toISOString(),
            }),
          );
        }
        return Promise.resolve(null);
      });

      vi.mocked(redis.scan).mockResolvedValue([
        "0",
        ["smart_retry:github:user1", "smart_retry:github:user2"],
      ]);

      const result = await service.getUsersReadyForRetry("github", 5);

      expect(result).toContain("user1");
      expect(result).not.toContain("user2");
    });
  });
});
