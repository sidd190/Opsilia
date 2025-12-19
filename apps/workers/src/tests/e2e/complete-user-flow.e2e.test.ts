import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { prisma } from "@repo/database";
import { redis } from "../../config/redis";
import { Queue } from "bullmq";
import { LeaderboardOptimizationService } from "../../services/leaderboard-optimization.service";
import { SmartRetryService } from "../../services/smart-retry.service";

describe("Complete User Flow E2E Tests", () => {
  let githubQueue: Queue;
  let leetcodeQueue: Queue;
  let scoreQueue: Queue;
  let leaderboardService: LeaderboardOptimizationService;
  let smartRetryService: SmartRetryService;

  beforeAll(async () => {
    githubQueue = new Queue("github-sync", { connection: redis });
    leetcodeQueue = new Queue("leetcode-sync", { connection: redis });
    scoreQueue = new Queue("score-calculation", { connection: redis });
    leaderboardService = new LeaderboardOptimizationService();
    smartRetryService = new SmartRetryService();

    await redis.flushdb();
  });

  afterAll(async () => {
    await Promise.all([
      githubQueue.close(),
      leetcodeQueue.close(),
      scoreQueue.close(),
    ]);
    await redis.quit();
  });

  beforeEach(async () => {
    await prisma.userActivity.deleteMany({
      where: {
        userId: {
          startsWith: "e2e-test-",
        },
      },
    });
    await prisma.developerProfile.deleteMany({
      where: {
        userId: {
          startsWith: "e2e-test-",
        },
      },
    });
    await prisma.user.deleteMany({
      where: {
        id: {
          startsWith: "e2e-test-",
        },
      },
    });
  });

  describe("User Onboarding Flow", () => {
    it("should complete user registration and profile creation", async () => {
      const testUser = await prisma.user.create({
        data: {
          id: "e2e-test-user-1",
          email: "e2e@test.com",
          role: "DEVELOPER",
          githubUsername: "octocat",
          leetcodeUsername: "testuser",
          name: "E2E Test User",
        },
      });

      const profile = await prisma.developerProfile.create({
        data: {
          userId: testUser.id,
          title: "Full Stack Developer",
          experience: 3,
          skills: ["JavaScript", "TypeScript", "React"],
          languages: ["JavaScript", "Python"],
        },
      });

      expect(testUser.id).toBe("e2e-test-user-1");
      expect(testUser.githubUsername).toBe("octocat");
      expect(testUser.leetcodeUsername).toBe("testuser");
      expect(profile.userId).toBe(testUser.id);
      expect(profile.skills).toContain("JavaScript");
    });
  });

  describe("Job Queue Flow", () => {
    it("should add jobs to queues successfully", async () => {
      const testUser = await prisma.user.create({
        data: {
          id: "e2e-test-user-2",
          email: "e2e2@test.com",
          role: "DEVELOPER",
          githubUsername: "testuser",
          leetcodeUsername: "testuser",
          name: "E2E Test User 2",
        },
      });

      await prisma.developerProfile.create({
        data: {
          userId: testUser.id,
          title: "Software Engineer",
        },
      });

      const githubJob = await githubQueue.add("github-sync", {
        userId: testUser.id,
        githubUsername: testUser.githubUsername,
        tier: 0,
      });

      const leetcodeJob = await leetcodeQueue.add("leetcode-sync", {
        userId: testUser.id,
        leetcodeUsername: testUser.leetcodeUsername,
        tier: 0,
      });

      const scoreJob = await scoreQueue.add("score-calculation", {
        userId: testUser.id,
        type: "combined",
      });

      expect(githubJob.id).toBeDefined();
      expect(leetcodeJob.id).toBeDefined();
      expect(scoreJob.id).toBeDefined();

      expect(githubJob.data.userId).toBe(testUser.id);
      expect(leetcodeJob.data.userId).toBe(testUser.id);
      expect(scoreJob.data.userId).toBe(testUser.id);
    });
  });

  describe("Leaderboard System Flow", () => {
    it("should handle leaderboard operations correctly", async () => {
      const users = await Promise.all([
        prisma.user.create({
          data: {
            id: "e2e-test-user-3",
            email: "e2e3@test.com",
            role: "DEVELOPER",
            name: "E2E Test User 3",
          },
        }),
        prisma.user.create({
          data: {
            id: "e2e-test-user-4",
            email: "e2e4@test.com",
            role: "DEVELOPER",
            name: "E2E Test User 4",
          },
        }),
      ]);

      await Promise.all([
        prisma.developerProfile.create({
          data: {
            userId: users[0].id,
            title: "Senior Developer",
            githubScore: 2000,
            leetcodeScore: 1500,
            combinedScore: 3500,
          },
        }),
        prisma.developerProfile.create({
          data: {
            userId: users[1].id,
            title: "Junior Developer",
            githubScore: 1000,
            leetcodeScore: 800,
            combinedScore: 1800,
          },
        }),
      ]);

      await leaderboardService.preComputeLeaderboard();

      const leaderboard = await leaderboardService.getOptimizedLeaderboard(
        1,
        10,
      );

      expect(leaderboard.entries).toHaveLength(2);
      expect(leaderboard.entries[0].combinedScore).toBe(3500);
      expect(leaderboard.entries[1].combinedScore).toBe(1800);
      expect(leaderboard.totalUsers).toBe(2);

      const userRank = await leaderboardService.getUserRank(users[0].id);
      expect(userRank).toBe(1);

      const secondUserRank = await leaderboardService.getUserRank(users[1].id);
      expect(secondUserRank).toBe(2);
    });
  });

  describe("Smart Retry System Flow", () => {
    it("should handle retry logic correctly", async () => {
      const userId = "e2e-test-user-5";

      const shouldAttempt1 = await smartRetryService.shouldAttempt(
        userId,
        "github",
      );
      expect(shouldAttempt1.shouldAttempt).toBe(true);

      const failure1 = await smartRetryService.recordFailure(
        userId,
        "github",
        "Test error 1",
      );
      expect(failure1.willRetry).toBe(true);
      expect(failure1.nextRetryAt).toBeDefined();

      const shouldAttempt2 = await smartRetryService.shouldAttempt(
        userId,
        "github",
      );
      expect(shouldAttempt2.shouldAttempt).toBe(false);
      expect(shouldAttempt2.reason).toContain("backoff period");

      const failure2 = await smartRetryService.recordFailure(
        userId,
        "github",
        "Test error 2",
      );
      expect(failure2.willRetry).toBe(true);

      const failure3 = await smartRetryService.recordFailure(
        userId,
        "github",
        "Test error 3",
      );
      expect(failure3.willRetry).toBe(false);

      const shouldAttempt3 = await smartRetryService.shouldAttempt(
        userId,
        "github",
      );
      expect(shouldAttempt3.shouldAttempt).toBe(false);
      expect(shouldAttempt3.reason).toContain("Max attempts reached");
    });

    it("should handle circuit breaker correctly", async () => {
      const userIds = [
        "e2e-cb-1",
        "e2e-cb-2",
        "e2e-cb-3",
        "e2e-cb-4",
        "e2e-cb-5",
      ];

      for (const userId of userIds) {
        await smartRetryService.recordFailure(
          userId,
          "leetcode",
          "Circuit breaker test",
        );
        await smartRetryService.recordFailure(
          userId,
          "leetcode",
          "Circuit breaker test",
        );
        await smartRetryService.recordFailure(
          userId,
          "leetcode",
          "Circuit breaker test",
        );
      }

      const shouldAttempt = await smartRetryService.shouldAttempt(
        "new-user",
        "leetcode",
      );
      expect(shouldAttempt.shouldAttempt).toBe(false);
      expect(shouldAttempt.reason).toContain("Circuit breaker open");
    });
  });

  describe("Activity Tracking Flow", () => {
    it("should create and track user activities", async () => {
      const testUser = await prisma.user.create({
        data: {
          id: "e2e-test-user-6",
          email: "e2e6@test.com",
          role: "DEVELOPER",
          name: "E2E Test User 6",
        },
      });

      const activities = await Promise.all([
        prisma.userActivity.create({
          data: {
            id: "e2e-activity-1",
            userId: testUser.id,
            platform: "github",
            type: "commit",
            title: "Initial commit",
            description: "First commit to repository",
            timestamp: new Date(),
            score: 10,
            category: "commits",
            externalId: "commit-abc123", // Test external ID
          },
        }),
        prisma.userActivity.create({
          data: {
            id: "e2e-activity-2",
            userId: testUser.id,
            platform: "leetcode",
            type: "submission",
            title: "Two Sum",
            description: "Solved Two Sum problem",
            timestamp: new Date(),
            score: 5,
            category: "problem-solving",
            difficulty: "easy",
            externalId: "submission-xyz789", // Test external ID
          },
        }),
      ]);

      expect(activities).toHaveLength(2);
      expect(activities[0].platform).toBe("github");
      expect(activities[1].platform).toBe("leetcode");
      expect(activities[0].score).toBe(10);
      expect(activities[1].score).toBe(5);

      const userActivities = await prisma.userActivity.findMany({
        where: { userId: testUser.id },
        orderBy: { timestamp: "desc" },
      });

      expect(userActivities).toHaveLength(2);
      expect(userActivities[0].userId).toBe(testUser.id);
      expect(userActivities[1].userId).toBe(testUser.id);
    });
  });

  describe("System Health Check", () => {
    it("should verify all system components are operational", async () => {
      const dbHealth = await prisma.user.count();
      expect(dbHealth).toBeGreaterThanOrEqual(0);

      const redisHealth = await redis.ping();
      expect(redisHealth).toBe("PONG");

      const queueHealth = await githubQueue.getWaiting();
      expect(Array.isArray(queueHealth)).toBe(true);

      const retryStats = await smartRetryService.getRetryStats();
      expect(retryStats).toBeDefined();
      expect(retryStats.github).toBeDefined();
      expect(retryStats.leetcode).toBeDefined();

      const leaderboard = await leaderboardService.getOptimizedLeaderboard(
        1,
        5,
      );
      expect(leaderboard).toBeDefined();
      expect(Array.isArray(leaderboard.entries)).toBe(true);
    });
  });
});
