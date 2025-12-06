import { Test, TestingModule } from "@nestjs/testing";
import {
  BadRequestException,
  UnauthorizedException,
  InternalServerErrorException,
} from "@nestjs/common";
import { GitHubService } from "./github.service";
import { PrismaService } from "../database/prisma.service";
import { RedisService } from "../redis/redis.service";

const mockOctokitInstance = {
  repos: {
    listForAuthenticatedUser: jest.fn(),
    get: jest.fn(),
    getReadme: jest.fn(),
    listLanguages: jest.fn(),
  },
};

jest.mock("@octokit/rest", () => ({
  Octokit: jest.fn().mockImplementation(() => mockOctokitInstance),
}));

describe("GitHubService", () => {
  let service: GitHubService;
  let prisma: PrismaService;
  let redis: RedisService;

  const mockPrismaService = {
    user: {
      findUnique: jest.fn(),
    },
  };

  const mockRedisService = {
    get: jest.fn(),
    set: jest.fn(),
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
      ],
    }).compile();

    service = module.get<GitHubService>(GitHubService);
    prisma = module.get<PrismaService>(PrismaService);
    redis = module.get<RedisService>(RedisService);
  });

  afterEach(() => {
    jest.clearAllMocks();
    mockOctokitInstance.repos.listForAuthenticatedUser.mockClear();
    mockOctokitInstance.repos.get.mockClear();
    mockOctokitInstance.repos.getReadme.mockClear();
    mockOctokitInstance.repos.listLanguages.mockClear();
  });

  describe("getUserGitHubToken", () => {
    it("should return GitHub token if user has one", async () => {
      const userId = "user123";
      const token = "gh_token_123";

      mockPrismaService.user.findUnique.mockResolvedValue({
        githubToken: token,
      });

      const result = await service.getUserGitHubToken(userId);

      expect(result).toBe(token);
      expect(mockPrismaService.user.findUnique).toHaveBeenCalledWith({
        where: { id: userId },
        select: { githubToken: true },
      });
    });

    it("should return null if user has no GitHub token", async () => {
      const userId = "user123";

      mockPrismaService.user.findUnique.mockResolvedValue({
        githubToken: null,
      });

      const result = await service.getUserGitHubToken(userId);

      expect(result).toBeNull();
    });

    it("should return null if user not found", async () => {
      const userId = "user123";

      mockPrismaService.user.findUnique.mockResolvedValue(null);

      const result = await service.getUserGitHubToken(userId);

      expect(result).toBeNull();
    });
  });

  describe("getUserRepos", () => {
    const userId = "user123";
    const token = "gh_token_123";

    beforeEach(() => {
      mockPrismaService.user.findUnique.mockResolvedValue({
        githubToken: token,
      });
    });

    it("should throw BadRequestException if GitHub not connected", async () => {
      mockPrismaService.user.findUnique.mockResolvedValue({
        githubToken: null,
      });

      await expect(service.getUserRepos(userId)).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.getUserRepos(userId)).rejects.toThrow(
        "GitHub not connected",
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
            homepage: null,
            language: "TypeScript",
            languages: [],
            stars: 10,
            forks: 2,
            watchers: 5,
            openIssues: 1,
            createdAt: "2024-01-01T00:00:00Z",
            updatedAt: "2024-01-02T00:00:00Z",
            pushedAt: "2024-01-02T00:00:00Z",
            defaultBranch: "main",
            hasReadme: true,
            isPrivate: false,
            isFork: false,
            isArchived: false,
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
      expect(mockRedisService.set).not.toHaveBeenCalled();
    });

    it("should filter out private, forks, and archived repos", async () => {
      // Mock Octokit - we'll need to mock the actual Octokit instance
      // For now, we'll test the filtering logic separately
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
          homepage: null,
          language: "TypeScript",
          stargazers_count: 10,
          forks_count: 2,
          watchers_count: 5,
          open_issues_count: 1,
          created_at: "2024-01-01T00:00:00Z",
          updated_at: "2024-01-02T00:00:00Z",
          pushed_at: "2024-01-02T00:00:00Z",
          default_branch: "main",
        },
        {
          id: 2,
          name: "private-repo",
          full_name: "owner/private-repo",
          private: true, // Should be filtered
          fork: false,
          archived: false,
          description: "Private repo",
          html_url: "https://github.com/owner/private-repo",
          homepage: null,
          language: "JavaScript",
          stargazers_count: 5,
          forks_count: 1,
          watchers_count: 2,
          open_issues_count: 0,
          created_at: "2024-01-01T00:00:00Z",
          updated_at: "2024-01-02T00:00:00Z",
          pushed_at: "2024-01-02T00:00:00Z",
          default_branch: "main",
        },
        {
          id: 3,
          name: "forked-repo",
          full_name: "owner/forked-repo",
          private: false,
          fork: true, // Should be filtered
          archived: false,
          description: "Forked repo",
          html_url: "https://github.com/owner/forked-repo",
          homepage: null,
          language: "Python",
          stargazers_count: 3,
          forks_count: 0,
          watchers_count: 1,
          open_issues_count: 0,
          created_at: "2024-01-01T00:00:00Z",
          updated_at: "2024-01-02T00:00:00Z",
          pushed_at: "2024-01-02T00:00:00Z",
          default_branch: "main",
        },
        {
          id: 4,
          name: "archived-repo",
          full_name: "owner/archived-repo",
          private: false,
          fork: false,
          archived: true, // Should be filtered
          description: "Archived repo",
          html_url: "https://github.com/owner/archived-repo",
          homepage: null,
          language: "Go",
          stargazers_count: 8,
          forks_count: 1,
          watchers_count: 3,
          open_issues_count: 0,
          created_at: "2024-01-01T00:00:00Z",
          updated_at: "2024-01-02T00:00:00Z",
          pushed_at: "2024-01-02T00:00:00Z",
          default_branch: "main",
        },
      ];

      mockRedisService.get.mockResolvedValue(null); // No cache

      mockOctokitInstance.repos.listForAuthenticatedUser.mockResolvedValue({
        data: mockRepos,
      });

      const result = await service.getUserRepos(userId);

      // Should only return the public, non-forked, non-archived repo
      expect(result.repos).toHaveLength(1);
      expect(result.repos[0].name).toBe("public-repo");
      expect(result.repos[0].isPrivate).toBe(false);
      expect(result.repos[0].isFork).toBe(false);
      expect(result.repos[0].isArchived).toBe(false);
    });

    it("should throw UnauthorizedException on 401 error", async () => {
      mockRedisService.get.mockResolvedValue(null);

      mockOctokitInstance.repos.listForAuthenticatedUser.mockRejectedValue({
        status: 401,
        message: "Bad credentials",
      });

      await expect(service.getUserRepos(userId)).rejects.toThrow(
        UnauthorizedException,
      );
      await expect(service.getUserRepos(userId)).rejects.toThrow(
        "GitHub token expired",
      );
    });

    it("should cache results for 5 minutes", async () => {
      const mockRepos = [
        {
          id: 1,
          name: "repo1",
          full_name: "owner/repo1",
          private: false,
          fork: false,
          archived: false,
          description: "Test repo",
          html_url: "https://github.com/owner/repo1",
          homepage: null,
          language: "TypeScript",
          stargazers_count: 10,
          forks_count: 2,
          watchers_count: 5,
          open_issues_count: 1,
          created_at: "2024-01-01T00:00:00Z",
          updated_at: "2024-01-02T00:00:00Z",
          pushed_at: "2024-01-02T00:00:00Z",
          default_branch: "main",
        },
      ];

      mockRedisService.get.mockResolvedValue(null);
      mockOctokitInstance.repos.listForAuthenticatedUser.mockResolvedValue({
        data: mockRepos,
      });

      await service.getUserRepos(userId);

      expect(mockRedisService.set).toHaveBeenCalledWith(
        expect.stringContaining("github:repos:"),
        expect.any(String),
        300, // 5 minutes in seconds
      );
    });
  });

  describe("getRepoReadme", () => {
    const userId = "user123";
    const token = "gh_token_123";
    const owner = "owner";
    const repo = "repo";

    beforeEach(() => {
      mockPrismaService.user.findUnique.mockResolvedValue({
        githubToken: token,
      });
    });

    it("should return README content", async () => {
      const readmeContent = "# Test README\n\nThis is a test.";
      const base64Content = Buffer.from(readmeContent).toString("base64");

      mockOctokitInstance.repos.getReadme.mockResolvedValue({
        data: {
          content: base64Content,
          encoding: "base64",
        },
      });

      const result = await service.getRepoReadme(userId, owner, repo, "main");

      expect(result).toBe(readmeContent);
      expect(mockOctokitInstance.repos.getReadme).toHaveBeenCalledWith({
        owner,
        repo,
        ref: "main",
      });
    });

    it("should return null if README not found (404)", async () => {
      mockOctokitInstance.repos.getReadme.mockRejectedValue({
        status: 404,
        message: "Not found",
      });

      const result = await service.getRepoReadme(userId, owner, repo, "main");

      expect(result).toBeNull();
    });

    it("should throw BadRequestException if GitHub not connected", async () => {
      mockPrismaService.user.findUnique.mockResolvedValue({
        githubToken: null,
      });

      await expect(service.getRepoReadme(userId, owner, repo)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe("checkRepoExists", () => {
    const userId = "user123";
    const token = "gh_token_123";
    const owner = "owner";
    const repo = "repo";

    beforeEach(() => {
      mockPrismaService.user.findUnique.mockResolvedValue({
        githubToken: token,
      });
    });

    it("should return false if GitHub not connected", async () => {
      mockPrismaService.user.findUnique.mockResolvedValue({
        githubToken: null,
      });

      const result = await service.checkRepoExists(userId, owner, repo);

      expect(result).toBe(false);
    });

    it("should return true if repo exists", async () => {
      mockOctokitInstance.repos.get.mockResolvedValue({
        data: {
          id: 123,
          name: repo,
          owner: { login: owner },
        },
      });

      const result = await service.checkRepoExists(userId, owner, repo);

      expect(result).toBe(true);
      expect(mockOctokitInstance.repos.get).toHaveBeenCalledWith({
        owner,
        repo,
      });
    });

    it("should return false if repo not found (404)", async () => {
      mockOctokitInstance.repos.get.mockRejectedValue({
        status: 404,
        message: "Not found",
      });

      const result = await service.checkRepoExists(userId, owner, repo);

      expect(result).toBe(false);
    });
  });
});
