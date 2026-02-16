import { Test, TestingModule } from "@nestjs/testing";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { LeaderboardOptimizationService } from "../../services/leaderboard-optimization.service";
import { PrismaService } from "../../database/prisma.service";
import { RedisService } from "@repo/redis";

describe("LeaderboardOptimizationService", () => {
  let service: LeaderboardOptimizationService;
  let prismaService: any;
  let redisService: any;

  beforeEach(async () => {
    const mockPrismaService = {
      developerProfile: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
        update: vi.fn(),
        count: vi.fn(),
      },
      user: {
        findUnique: vi.fn(),
      },
      $executeRaw: vi.fn(),
    };

    // Mock pipeline for batch operations
    const mockPipeline = {
      setex: vi.fn().mockReturnThis(),
      exec: vi.fn().mockResolvedValue([]),
    };

    const mockRedisClient = {
      get: vi.fn(),
      set: vi.fn(),
      del: vi.fn(),
      zadd: vi.fn(),
      zrank: vi.fn(),
      zrevrank: vi.fn(),
      zcard: vi.fn(),
      zrange: vi.fn(),
      zrevrange: vi.fn(),
      zscore: vi.fn(),
      expire: vi.fn(),
      setex: vi.fn(),
      scan: vi.fn(),
      pipeline: vi.fn().mockReturnValue(mockPipeline),
    };

    const mockRedisService = {
      get: vi.fn((...args) => mockRedisClient.get(...args)),
      set: vi.fn((...args) => mockRedisClient.set(...args)),
      del: vi.fn((...args) => mockRedisClient.del(...args)),
      setex: vi.fn((...args) => mockRedisClient.setex(...args)),
      zadd: vi.fn((...args) => mockRedisClient.zadd(...args)),
      zrank: vi.fn((...args) => mockRedisClient.zrank(...args)),
      zrevrank: vi.fn((...args) => mockRedisClient.zrevrank(...args)),
      zcard: vi.fn((...args) => mockRedisClient.zcard(...args)),
      zrange: vi.fn((...args) => mockRedisClient.zrange(...args)),
      zrevrange: vi.fn((...args) => mockRedisClient.zrevrange(...args)),
      zscore: vi.fn((...args) => mockRedisClient.zscore(...args)),
      expire: vi.fn((...args) => mockRedisClient.expire(...args)),
      getClient: vi.fn().mockReturnValue(mockRedisClient),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LeaderboardOptimizationService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        {
          provide: RedisService,
          useValue: mockRedisService,
        },
      ],
    }).compile();

    service = module.get<LeaderboardOptimizationService>(
      LeaderboardOptimizationService,
    );
    prismaService = module.get(PrismaService);
    redisService = module.get(RedisService);
  });

  describe("getUserRank", () => {
    it("should return cached rank when available", async () => {
      const userId = "test-user-id";

      redisService.get.mockResolvedValue("42");

      const result = await service.getUserRank(userId);

      expect(result).toBe(42);
      expect(redisService.get).toHaveBeenCalledWith(
        expect.stringContaining(`rank:${userId}`),
      );
    });

    it("should compute rank from database when cache miss", async () => {
      const userId = "test-user-id";

      redisService.get.mockResolvedValue(null);
      redisService.setex.mockResolvedValue("OK");

      prismaService.developerProfile.findUnique.mockResolvedValue({
        userId,
        combinedScore: 1500,
        rank: 43,
        user: {
          username: "testuser",
        },
      });

      prismaService.developerProfile.count.mockResolvedValue(42);

      const result = await service.getUserRank(userId);

      expect(result).toBe(43);
      expect(redisService.setex).toHaveBeenCalled();
    });

    it("should return -1 when user not found", async () => {
      const userId = "non-existent-user";

      redisService.get.mockResolvedValue(null);
      prismaService.developerProfile.findUnique.mockResolvedValue(null);

      const result = await service.getUserRank(userId);

      expect(result).toBe(-1);
    });
  });

  describe("preComputeLeaderboard", () => {
    it("should pre-compute and cache leaderboard data", async () => {
      const mockUsers = [
        {
          userId: "user1",
          combinedScore: 2000,
          githubScore: 1000,
          leetcodeScore: 1000,
          user: {
            username: "user1",
            name: "User 1",
            githubUsername: null,
            leetcodeUsername: null,
            avatar: null,
          },
        },
        {
          userId: "user2",
          combinedScore: 1500,
          githubScore: 800,
          leetcodeScore: 700,
          user: {
            username: "user2",
            name: "User 2",
            githubUsername: null,
            leetcodeUsername: null,
            avatar: null,
          },
        },
        {
          userId: "user3",
          combinedScore: 1000,
          githubScore: 500,
          leetcodeScore: 500,
          user: {
            username: "user3",
            name: "User 3",
            githubUsername: null,
            leetcodeUsername: null,
            avatar: null,
          },
        },
      ];

      prismaService.developerProfile.findMany.mockResolvedValue(mockUsers);
      prismaService.developerProfile.count.mockResolvedValue(3);
      prismaService.$executeRaw.mockResolvedValue(3);
      redisService.setex.mockResolvedValue("OK");

      await service.preComputeLeaderboard();

      expect(prismaService.developerProfile.findMany).toHaveBeenCalled();
      expect(redisService.setex).toHaveBeenCalled();
    });

    it("should handle empty leaderboard gracefully", async () => {
      prismaService.developerProfile.findMany.mockResolvedValue([]);
      prismaService.developerProfile.count.mockResolvedValue(0);
      prismaService.$executeRaw.mockResolvedValue(0);
      redisService.setex.mockResolvedValue("OK");

      await service.preComputeLeaderboard();

      expect(redisService.setex).toHaveBeenCalledWith(
        expect.any(String),
        expect.any(Number),
        expect.stringContaining('"entries":[]'),
      );
    });
  });

  describe("updateUserRank", () => {
    it("should invalidate user and leaderboard caches", async () => {
      const userId = "test-user-id";
      redisService.del.mockResolvedValue(1);
      redisService
        .getClient()
        .scan.mockResolvedValue([
          "0",
          ["leaderboard:key1", "leaderboard:key2"],
        ]);

      await service.updateUserRank(userId);

      expect(redisService.del).toHaveBeenCalled();
    });
  });

  describe("getOptimizedLeaderboard", () => {
    it("should return cached leaderboard when available", async () => {
      const mockLeaderboard = {
        entries: [
          {
            userId: "user1",
            username: "user1",
            combinedScore: 2000,
            rank: 1,
            name: "User 1",
            githubScore: 1000,
            leetcodeScore: 1000,
          },
          {
            userId: "user2",
            username: "user2",
            combinedScore: 1500,
            rank: 2,
            name: "User 2",
            githubScore: 800,
            leetcodeScore: 700,
          },
        ],
        totalUsers: 2,
        lastUpdated: new Date().toISOString(),
      };

      redisService.get.mockResolvedValue(JSON.stringify(mockLeaderboard));

      const result = await service.getOptimizedLeaderboard(1, 10);

      expect(result.entries).toHaveLength(2);
      expect(result.totalUsers).toBe(2);
      expect(redisService.get).toHaveBeenCalled();
    });

    it("should compute leaderboard when cache miss", async () => {
      const mockUsers = [
        {
          userId: "user1",
          combinedScore: 2000,
          githubScore: 1000,
          leetcodeScore: 1000,
          user: {
            username: "user1",
            name: "User 1",
            githubUsername: null,
            leetcodeUsername: null,
            avatar: null,
          },
        },
      ];

      redisService.get.mockResolvedValue(null);
      redisService.setex.mockResolvedValue("OK");

      prismaService.developerProfile.findMany.mockResolvedValue(mockUsers);
      prismaService.developerProfile.count.mockResolvedValue(1);

      const result = await service.getOptimizedLeaderboard(1, 10);

      expect(result.entries).toHaveLength(1);
      expect(result.entries[0].rank).toBe(1);
      expect(redisService.setex).toHaveBeenCalled();
    });

    it("should handle pagination correctly", async () => {
      const mockUsers = Array.from({ length: 5 }, (_, i) => ({
        userId: `user${i + 11}`,
        combinedScore: 1000 - i * 100,
        githubScore: 500 - i * 50,
        leetcodeScore: 500 - i * 50,
        user: {
          username: `user${i + 11}`,
          name: `User ${i + 11}`,
          githubUsername: null,
          leetcodeUsername: null,
          avatar: null,
        },
      }));

      redisService.get.mockResolvedValue(null);
      redisService.setex.mockResolvedValue("OK");

      prismaService.developerProfile.findMany.mockResolvedValue(mockUsers);
      prismaService.developerProfile.count.mockResolvedValue(100);

      const result = await service.getOptimizedLeaderboard(2, 5);

      expect(result.entries).toHaveLength(5);
      expect(result.entries[0].rank).toBe(6); // page 2, so starts at rank 6
      expect(result.totalUsers).toBe(100);
    });
  });
});
