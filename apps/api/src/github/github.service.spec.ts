import { Test, TestingModule } from "@nestjs/testing";
import { BadRequestException } from "@nestjs/common";
import { GitHubService } from "./github.service";
import { PrismaService } from "../database/prisma.service";
import { RedisService } from "../redis/redis.service";
import { GitHubTokenService } from "./services/github-token.service";

const mockOctokitInstance = {
  repos: {
    listForAuthenticatedUser: jest.fn(),
    get: jest.fn(),
    getReadme: jest.fn(),
    listLanguages: jest.fn(),
  },
  paginate: jest.fn(),
};

jest.mock("@octokit/rest", () => ({
  Octokit: jest.fn().mockImplementation(() => mockOctokitInstance),
}));

describe("GitHubService", () => {
  let service: GitHubService;

  const mockPrismaService = {
    user: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  };

  const mockRedisService = {
    get: jest.fn(),
    set: jest.fn(),
    del: jest.fn(),
  };

  const mockGitHubTokenService = {
    getToken: jest.fn(),
    revokeToken: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GitHubService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        {
          provide: RedisService,
          useValue: mockRedisService,
        },
        {
          provide: GitHubTokenService,
          useValue: mockGitHubTokenService,
        },
      ],
    }).compile();

    service = module.get<GitHubService>(GitHubService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe("getUserRepos", () => {
    const userId = "user123";
    const token = "gh_token_123";

    beforeEach(() => {
      mockGitHubTokenService.getToken.mockResolvedValue(token);
    });

    it("should throw BadRequestException if GitHub not connected", async () => {
      mockGitHubTokenService.getToken.mockResolvedValue(null);

      await expect(service.getUserRepos(userId)).rejects.toThrow(
        new BadRequestException(
          "GitHub not connected. Please connect your GitHub account.",
        ),
      );
    });

    it("should return cached repos if available", async () => {
      const cachedData = {
        repos: [
          {
            id: 1,
            name: "repo1",
            fullName: "owner/repo1",
            description: "Test repo",
            url: "https://github.com/owner/repo1",
            language: "TypeScript",
            stars: 10,
            forks: 2,
          },
        ],
        pagination: {
          page: 1,
          per_page: 30,
          total: 1,
          total_pages: 1,
        },
      };

      mockRedisService.get.mockResolvedValue(JSON.stringify(cachedData));

      const result = await service.getUserRepos(userId);

      expect(result).toEqual(cachedData);
      expect(mockRedisService.get).toHaveBeenCalled();
    });

    it("should fetch and cache repos from GitHub API", async () => {
      const mockRepos = [
        {
          id: 1,
          name: "public-repo",
          full_name: "owner/public-repo",
          private: false,
          fork: false,
          archived: false,
          description: "Public repo",
          html_url: "https://github.com/owner/public-repo",
          language: "TypeScript",
          stargazers_count: 10,
          forks_count: 2,
        },
      ];

      mockRedisService.get.mockResolvedValue(null);
      mockOctokitInstance.paginate.mockResolvedValue(mockRepos);

      const result = await service.getUserRepos(userId);

      expect(result.repos).toHaveLength(1);
      expect(result.repos[0].name).toBe("public-repo");
      expect(mockRedisService.set).toHaveBeenCalled();
    });
  });

  describe("disconnectUser", () => {
    const userId = "user123";

    it("should disconnect user successfully", async () => {
      mockGitHubTokenService.revokeToken.mockResolvedValue(undefined);
      mockPrismaService.user.update.mockResolvedValue({});
      mockRedisService.del.mockResolvedValue(1);

      await service.disconnectUser(userId);

      expect(mockGitHubTokenService.revokeToken).toHaveBeenCalledWith(userId);
      expect(mockPrismaService.user.update).toHaveBeenCalledWith({
        where: { id: userId },
        data: {
          githubId: null,
          githubUsername: null,
        },
      });
    });
  });

  describe("checkRepoExists", () => {
    const userId = "user123";
    const token = "gh_token_123";
    const owner = "owner";
    const repo = "repo";

    beforeEach(() => {
      mockGitHubTokenService.getToken.mockResolvedValue(token);
    });

    it("should return false if GitHub not connected", async () => {
      mockGitHubTokenService.getToken.mockResolvedValue(null);

      const result = await service.checkRepoExists(userId, owner, repo);

      expect(result).toBe(false);
    });

    it("should return true if repo exists", async () => {
      mockOctokitInstance.repos.get.mockResolvedValue({
        data: { id: 123, name: repo },
      });

      const result = await service.checkRepoExists(userId, owner, repo);

      expect(result).toBe(true);
    });

    it("should return false if repo not found", async () => {
      mockOctokitInstance.repos.get.mockRejectedValue({
        status: 404,
      });

      const result = await service.checkRepoExists(userId, owner, repo);

      expect(result).toBe(false);
    });
  });
});
