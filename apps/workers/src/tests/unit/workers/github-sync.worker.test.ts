import { Test, TestingModule } from "@nestjs/testing";
import { GitHubSyncWorker } from "../../../workers/github-sync.worker";
import { PrismaService } from "../../../database/prisma.service";
import { GitHubSyncService } from "../../../services/github-sync.service";
import { SmartRetryService } from "../../../services/smart-retry.service";
import { getQueueToken } from "@nestjs/bullmq";
import { Job } from "bullmq";
import { vi } from "vitest";
import { Logger } from "@nestjs/common";

describe("GitHubSyncWorker", () => {
  let worker: GitHubSyncWorker;
  let prismaService: any;
  let githubService: any;
  let smartRetryService: any;
  let scoreQueue: any;

  beforeEach(async () => {
    // Suppress error logs in tests (they're expected)
    vi.spyOn(Logger.prototype, "error").mockImplementation(() => {});
    vi.spyOn(Logger.prototype, "log").mockImplementation(() => {});
    vi.spyOn(Logger.prototype, "warn").mockImplementation(() => {});
    const mockPrismaService = {
      user: {
        findUnique: vi.fn(),
      },
      developerProfile: {
        upsert: vi.fn(),
      },
    };

    const mockGitHubService = {
      fetchUserStatsEfficiently: vi.fn(),
      saveStats: vi.fn(),
    };

    const mockSmartRetryService = {
      recordSuccess: vi.fn(),
      recordFailure: vi.fn(),
    };

    const mockScoreQueue = {
      add: vi.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GitHubSyncWorker,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        {
          provide: GitHubSyncService,
          useValue: mockGitHubService,
        },
        {
          provide: SmartRetryService,
          useValue: mockSmartRetryService,
        },
        {
          provide: getQueueToken("score-calculation"),
          useValue: mockScoreQueue,
        },
      ],
    }).compile();

    worker = module.get<GitHubSyncWorker>(GitHubSyncWorker);
    prismaService = module.get(PrismaService);
    githubService = module.get(GitHubSyncService);
    smartRetryService = module.get(SmartRetryService);
    scoreQueue = module.get(getQueueToken("score-calculation"));
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe("process", () => {
    it("should successfully process a GitHub sync job", async () => {
      const mockJob = {
        data: {
          userId: "user-123",
          githubUsername: "testuser",
          githubToken: "token-123",
          tier: 0,
          forceRefresh: false,
        },
        id: "job-123",
        processedOn: Date.now(),
      } as Job;

      const mockStats = {
        publicRepos: 10,
        totalStars: 100,
        totalForks: 20,
        followers: 50,
        following: 30,
        totalCommits: 500,
        totalPRs: 50,
        totalIssues: 30,
        totalReviews: 20,
        topLanguages: [{ name: "TypeScript", percentage: 80 }],
        topRepos: [{ name: "test-repo", stars: 50, language: "TypeScript" }],
        score: 1000,
        activityLevel: "high" as const,
        primaryLanguage: "TypeScript",
        tier: "premium",
      };

      githubService.fetchUserStatsEfficiently.mockResolvedValue(mockStats);
      githubService.saveStats.mockResolvedValue(undefined);
      smartRetryService.recordSuccess.mockResolvedValue(undefined);
      scoreQueue.add.mockResolvedValue({});

      const result = await worker.process(mockJob);

      expect(result).toEqual({
        success: true,
        userId: "user-123",
        username: "testuser",
        score: 1000,
        processingTime: expect.any(Number),
        apiCallsUsed: 8,
        stats: {
          commits: 500,
          prs: 50,
          issues: 30,
          reviews: 20,
          stars: 100,
          activityLevel: "high",
          primaryLanguage: "TypeScript",
        },
      });

      expect(githubService.fetchUserStatsEfficiently).toHaveBeenCalledWith(
        "testuser",
        true,
        "user-123",
        "token-123",
        "premium",
      );

      expect(githubService.saveStats).toHaveBeenCalledWith(
        "user-123",
        "testuser",
        mockStats,
      );

      expect(scoreQueue.add).toHaveBeenCalledWith(
        "calculate-combined-score",
        {
          userId: "user-123",
          type: "github",
          data: {
            score: 1000,
            stats: mockStats,
          },
        },
        {
          priority: 1,
        },
      );

      expect(smartRetryService.recordSuccess).toHaveBeenCalledWith(
        "user-123",
        "github",
      );
    });

    it("should use essential tier when no OAuth token provided", async () => {
      const mockJob = {
        data: {
          userId: "user-456",
          githubUsername: "testuser2",
          tier: 1,
          forceRefresh: false,
        },
        id: "job-456",
        processedOn: Date.now(),
      } as Job;

      const mockStats = {
        publicRepos: 5,
        totalStars: 50,
        totalForks: 10,
        followers: 25,
        following: 15,
        totalCommits: 250,
        totalPRs: 25,
        totalIssues: 15,
        totalReviews: 10,
        topLanguages: [],
        topRepos: [],
        score: 500,
        activityLevel: "medium" as const,
        primaryLanguage: "JavaScript",
        tier: "essential",
      };

      githubService.fetchUserStatsEfficiently.mockResolvedValue(mockStats);
      githubService.saveStats.mockResolvedValue(undefined);
      smartRetryService.recordSuccess.mockResolvedValue(undefined);
      scoreQueue.add.mockResolvedValue({});

      const result = await worker.process(mockJob);

      expect(result.apiCallsUsed).toBe(4);
      expect(githubService.fetchUserStatsEfficiently).toHaveBeenCalledWith(
        "testuser2",
        true,
        "user-456",
        undefined,
        "essential",
      );
    });

    it("should handle errors and record failure", async () => {
      const mockJob = {
        data: {
          userId: "user-789",
          githubUsername: "testuser3",
          tier: 0,
          forceRefresh: false,
        },
        id: "job-789",
        processedOn: Date.now(),
      } as Job;

      const error = new Error("API rate limit exceeded");
      githubService.fetchUserStatsEfficiently.mockRejectedValue(error);

      smartRetryService.recordFailure.mockResolvedValue({
        willRetry: true,
        nextRetryAt: new Date(Date.now() + 300000),
      });

      await expect(worker.process(mockJob)).rejects.toThrow(
        "API rate limit exceeded",
      );

      expect(smartRetryService.recordFailure).toHaveBeenCalledWith(
        "user-789",
        "github",
        "API rate limit exceeded",
        true,
      );
    });

    it("should detect rate limit errors correctly", async () => {
      const mockJob = {
        data: {
          userId: "user-999",
          githubUsername: "testuser4",
          tier: 0,
          forceRefresh: false,
        },
        id: "job-999",
        processedOn: Date.now(),
      } as Job;

      const error: any = new Error("rate limit");
      error.status = 403;
      githubService.fetchUserStatsEfficiently.mockRejectedValue(error);

      smartRetryService.recordFailure.mockResolvedValue({
        willRetry: true,
        nextRetryAt: new Date(Date.now() + 3600000),
      });

      await expect(worker.process(mockJob)).rejects.toThrow("rate limit");

      expect(smartRetryService.recordFailure).toHaveBeenCalledWith(
        "user-999",
        "github",
        "rate limit",
        true,
      );
    });

    it("should use cache when forceRefresh is false", async () => {
      const mockJob = {
        data: {
          userId: "user-111",
          githubUsername: "testuser5",
          tier: 0,
          forceRefresh: false,
        },
        id: "job-111",
        processedOn: Date.now(),
      } as Job;

      const mockStats = {
        publicRepos: 10,
        totalStars: 100,
        totalForks: 20,
        followers: 50,
        following: 30,
        totalCommits: 500,
        totalPRs: 50,
        totalIssues: 30,
        totalReviews: 20,
        topLanguages: [],
        topRepos: [],
        score: 1000,
        activityLevel: "high" as const,
        primaryLanguage: "TypeScript",
        tier: "essential",
      };

      githubService.fetchUserStatsEfficiently.mockResolvedValue(mockStats);
      githubService.saveStats.mockResolvedValue(undefined);
      smartRetryService.recordSuccess.mockResolvedValue(undefined);
      scoreQueue.add.mockResolvedValue({});

      await worker.process(mockJob);

      expect(githubService.fetchUserStatsEfficiently).toHaveBeenCalledWith(
        "testuser5",
        true, // useCache = true when forceRefresh = false
        "user-111",
        undefined,
        "essential",
      );
    });

    it("should skip cache when forceRefresh is true", async () => {
      const mockJob = {
        data: {
          userId: "user-222",
          githubUsername: "testuser6",
          tier: 0,
          forceRefresh: true,
        },
        id: "job-222",
        processedOn: Date.now(),
      } as Job;

      const mockStats = {
        publicRepos: 10,
        totalStars: 100,
        totalForks: 20,
        followers: 50,
        following: 30,
        totalCommits: 500,
        totalPRs: 50,
        totalIssues: 30,
        totalReviews: 20,
        topLanguages: [],
        topRepos: [],
        score: 1000,
        activityLevel: "high" as const,
        primaryLanguage: "TypeScript",
        tier: "essential",
      };

      githubService.fetchUserStatsEfficiently.mockResolvedValue(mockStats);
      githubService.saveStats.mockResolvedValue(undefined);
      smartRetryService.recordSuccess.mockResolvedValue(undefined);
      scoreQueue.add.mockResolvedValue({});

      await worker.process(mockJob);

      expect(githubService.fetchUserStatsEfficiently).toHaveBeenCalledWith(
        "testuser6",
        false, // useCache = false when forceRefresh = true
        "user-222",
        undefined,
        "essential",
      );
    });
  });
});
