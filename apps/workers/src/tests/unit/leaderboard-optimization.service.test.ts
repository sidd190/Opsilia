import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { LeaderboardOptimizationService } from "../../services/leaderboard-optimization.service";
import { redis } from "../../config/redis";

vi.mock("@prisma/client", () => {
  const mockPrisma = {
    developerProfile: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      count: vi.fn(),
    },
    $disconnect: vi.fn(),
  };
  return {
    PrismaClient: vi.fn().mockImplementation(() => mockPrisma),
  };
});
vi.mock("../../config/redis");

describe("LeaderboardOptimizationService", () => {
  let service: LeaderboardOptimizationService;
  let mockPrisma: any;

  beforeEach(() => {
    service = new LeaderboardOptimizationService();
    // Get the mock instance
    const { PrismaClient } = require("@prisma/client");
    mockPrisma = new PrismaClient();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  describe("getUserRank", () => {
    it("should return cached rank when available", async () => {
      const userId = "test-user-id";
      const expectedRank = 5;

      vi.mocked(redis.get).mockResolvedValue(expectedRank.toString());

      const result = await service.getUserRank(userId);

      expect(result).toBe(expectedRank);
      expect(redis.get).toHaveBeenCalledWith(`user:rank:${userId}`);
    });

    it("should calculate rank from database when cache miss", async () => {
      const userId = "test-user-id";
      const userScore = 1000;
      const expectedRank = 3;

      vi.mocked(redis.get).mockResolvedValue(null);
      vi.mocked(mockPrisma.developerProfile.findUnique).mockResolvedValue({
        combinedScore: userScore,
      } as any);
      vi.mocked(mockPrisma.developerProfile.count).mockResolvedValue(2);
      vi.mocked(redis.setex).mockResolvedValue("OK");

      const result = await service.getUserRank(userId);

      expect(result).toBe(expectedRank);
      expect(mockPrisma.developerProfile.count).toHaveBeenCalledWith({
        where: {
          combinedScore: {
            gt: userScore,
          },
        },
      });
      expect(redis.setex).toHaveBeenCalled();
    });

    it("should return -1 when user not found", async () => {
      const userId = "non-existent-user";

      vi.mocked(redis.get).mockResolvedValue(null);
      vi.mocked(mockPrisma.developerProfile.findUnique).mockResolvedValue(null);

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
          githubScore: 1200,
          leetcodeScore: 800,
          user: {
            name: "John Doe",
            githubUsername: "johndoe",
            leetcodeUsername: "john_leetcode",
            avatar: "avatar1.jpg",
          },
        },
        {
          userId: "user2",
          combinedScore: 1500,
          githubScore: 900,
          leetcodeScore: 600,
          user: {
            name: "Jane Smith",
            githubUsername: "janesmith",
            leetcodeUsername: "jane_leetcode",
            avatar: "avatar2.jpg",
          },
        },
      ];

      vi.mocked(mockPrisma.developerProfile.findMany).mockResolvedValue(
        mockUsers as any,
      );
      vi.mocked(mockPrisma.developerProfile.count).mockResolvedValue(2);
      vi.mocked(redis.setex).mockResolvedValue("OK");
      vi.mocked(redis.pipeline).mockReturnValue({
        setex: vi.fn().mockReturnThis(),
        exec: vi.fn().mockResolvedValue([]),
      } as any);

      await service.preComputeLeaderboard();

      expect(mockPrisma.developerProfile.findMany).toHaveBeenCalledWith({
        where: { combinedScore: { gt: 0 } },
        include: {
          user: {
            select: {
              name: true,
              githubUsername: true,
              leetcodeUsername: true,
              avatar: true,
            },
          },
        },
        orderBy: { combinedScore: "desc" },
        take: 100,
      });
      expect(redis.setex).toHaveBeenCalled();
    });
  });

  describe("updateUserRank", () => {
    it("should invalidate user and leaderboard caches", async () => {
      const userId = "test-user-id";

      vi.mocked(redis.del).mockResolvedValue(1);
      vi.mocked(redis.scan).mockResolvedValue([
        "0",
        ["leaderboard:global:page:1"],
      ]);

      await service.updateUserRank(userId);

      expect(redis.del).toHaveBeenCalledWith(`user:rank:${userId}`);
      expect(redis.scan).toHaveBeenCalled();
    });
  });

  describe("getOptimizedLeaderboard", () => {
    it("should return cached leaderboard when available", async () => {
      const mockLeaderboard = {
        entries: [
          {
            userId: "user1",
            name: "John Doe",
            combinedScore: 2000,
            rank: 1,
          },
        ],
        totalUsers: 1,
        lastUpdated: new Date(),
      };

      vi.mocked(redis.get).mockResolvedValue(JSON.stringify(mockLeaderboard));

      const result = await service.getOptimizedLeaderboard(1, 20);

      expect(result).toEqual(mockLeaderboard);
      expect(redis.get).toHaveBeenCalled();
    });

    it("should generate fresh leaderboard when cache miss", async () => {
      const mockUsers = [
        {
          userId: "user1",
          combinedScore: 2000,
          githubScore: 1200,
          leetcodeScore: 800,
          user: {
            name: "John Doe",
            githubUsername: "johndoe",
            leetcodeUsername: "john_leetcode",
            avatar: null,
          },
        },
      ];

      vi.mocked(redis.get).mockResolvedValue(null);
      vi.mocked(mockPrisma.developerProfile.findMany).mockResolvedValue(
        mockUsers as any,
      );
      vi.mocked(mockPrisma.developerProfile.count).mockResolvedValue(1);
      vi.mocked(redis.setex).mockResolvedValue("OK");

      const result = await service.getOptimizedLeaderboard(1, 20);

      expect(result.entries).toHaveLength(1);
      expect(result.entries[0].name).toBe("John Doe");
      expect(result.entries[0].rank).toBe(1);
      expect(result.totalUsers).toBe(1);
      expect(redis.setex).toHaveBeenCalled();
    });
  });
});
