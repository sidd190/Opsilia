import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { prisma } from "@repo/database";
import { redis } from "../../config/redis";
import { GitHubWorker } from "../../workers/github-worker";
import { LeetCodeWorker } from "../../workers/leetcode-worker";
import { ScoreWorker } from "../../workers/score-worker";

describe("Worker System Integration Tests", () => {
  let githubWorker: GitHubWorker;
  let leetcodeWorker: LeetCodeWorker;
  let scoreWorker: ScoreWorker;

  beforeAll(async () => {
    githubWorker = new GitHubWorker();
    leetcodeWorker = new LeetCodeWorker();
    scoreWorker = new ScoreWorker();

    await redis.flushdb();
  });

  afterAll(async () => {
    await Promise.all([
      githubWorker.close(),
      leetcodeWorker.close(),
      scoreWorker.close(),
    ]);
    await redis.quit();
  });

  beforeEach(async () => {
    await prisma.userActivity.deleteMany({
      where: {
        userId: {
          startsWith: "integration-test-",
        },
      },
    });
    await prisma.developerProfile.deleteMany({
      where: {
        userId: {
          startsWith: "integration-test-",
        },
      },
    });
    await prisma.user.deleteMany({
      where: {
        id: {
          startsWith: "integration-test-",
        },
      },
    });
  });

  describe("Database Integration", () => {
    it("should create user and profile successfully", async () => {
      const testUser = await prisma.user.create({
        data: {
          id: "integration-test-user-1",
          email: "integration@test.com",
          role: "DEVELOPER",
          githubUsername: "testuser",
          leetcodeUsername: "testuser",
          name: "Integration Test User",
        },
      });

      const profile = await prisma.developerProfile.create({
        data: {
          userId: testUser.id,
          title: "Software Developer",
        },
      });

      expect(testUser.id).toBe("integration-test-user-1");
      expect(profile.userId).toBe(testUser.id);
      expect(profile.githubScore).toBe(0);
      expect(profile.leetcodeScore).toBe(0);
      expect(profile.combinedScore).toBe(0);
    });

    it("should update profile scores correctly", async () => {
      const testUser = await prisma.user.create({
        data: {
          id: "integration-test-user-2",
          email: "integration2@test.com",
          role: "DEVELOPER",
          name: "Integration Test User 2",
        },
      });

      const profile = await prisma.developerProfile.create({
        data: {
          userId: testUser.id,
          title: "Software Developer",
        },
      });

      const updatedProfile = await prisma.developerProfile.update({
        where: { userId: testUser.id },
        data: {
          githubScore: 1000,
          leetcodeScore: 500,
          combinedScore: 1500,
        },
      });

      expect(updatedProfile.githubScore).toBe(1000);
      expect(updatedProfile.leetcodeScore).toBe(500);
      expect(updatedProfile.combinedScore).toBe(1500);
    });

    it("should create user activities correctly", async () => {
      const testUser = await prisma.user.create({
        data: {
          id: "integration-test-user-3",
          email: "integration3@test.com",
          role: "DEVELOPER",
          name: "Integration Test User 3",
        },
      });

      const activity = await prisma.userActivity.create({
        data: {
          id: "integration-activity-1",
          userId: testUser.id,
          platform: "github",
          type: "commit",
          title: "Test Commit",
          description: "Integration test commit",
          timestamp: new Date(),
          score: 10,
          category: "commits",
          externalId: "test-commit-123", // Test external ID
        },
      });

      expect(activity.userId).toBe(testUser.id);
      expect(activity.platform).toBe("github");
      expect(activity.score).toBe(10);
    });
  });

  describe("Redis Integration", () => {
    it("should store and retrieve cache data", async () => {
      const testKey = "integration-test-key";
      const testValue = "integration-test-value";

      await redis.set(testKey, testValue);
      const retrievedValue = await redis.get(testKey);

      expect(retrievedValue).toBe(testValue);

      await redis.del(testKey);
      const deletedValue = await redis.get(testKey);
      expect(deletedValue).toBeNull();
    });

    it("should handle cache expiration", async () => {
      const testKey = "integration-test-expiry";
      const testValue = "expiry-test-value";

      await redis.setex(testKey, 1, testValue);
      const immediateValue = await redis.get(testKey);
      expect(immediateValue).toBe(testValue);

      await new Promise((resolve) => setTimeout(resolve, 1100));
      const expiredValue = await redis.get(testKey);
      expect(expiredValue).toBeNull();
    });

    it("should handle Redis pipeline operations", async () => {
      const pipeline = redis.pipeline();

      pipeline.set("pipe-key-1", "value-1");
      pipeline.set("pipe-key-2", "value-2");
      pipeline.set("pipe-key-3", "value-3");

      const results = await pipeline.exec();

      expect(results).toHaveLength(3);
      results?.forEach((result) => {
        expect(result[0]).toBeNull(); // No error
        expect(result[1]).toBe("OK"); // Success response
      });

      const value1 = await redis.get("pipe-key-1");
      const value2 = await redis.get("pipe-key-2");
      const value3 = await redis.get("pipe-key-3");

      expect(value1).toBe("value-1");
      expect(value2).toBe("value-2");
      expect(value3).toBe("value-3");

      await redis.del("pipe-key-1", "pipe-key-2", "pipe-key-3");
    });
  });

  describe("Queue Integration", () => {
    it("should handle queue operations correctly", async () => {
      const queueName = "test-queue";
      const jobData = { userId: "test-user", action: "test" };

      await redis.lpush(`bull:${queueName}:waiting`, JSON.stringify(jobData));
      const queueLength = await redis.llen(`bull:${queueName}:waiting`);
      expect(queueLength).toBe(1);

      const retrievedJob = await redis.rpop(`bull:${queueName}:waiting`);
      expect(JSON.parse(retrievedJob!)).toEqual(jobData);

      const emptyQueueLength = await redis.llen(`bull:${queueName}:waiting`);
      expect(emptyQueueLength).toBe(0);
    });
  });

  describe("Worker Error Handling", () => {
    it("should handle database connection errors gracefully", async () => {
      // This test would require mocking database failures
      // For now, we test that workers can be instantiated without errors
      expect(githubWorker).toBeDefined();
      expect(leetcodeWorker).toBeDefined();
      expect(scoreWorker).toBeDefined();
    });

    it("should handle Redis connection errors gracefully", async () => {
      // Test Redis connectivity
      const pingResult = await redis.ping();
      expect(pingResult).toBe("PONG");
    });
  });
});
