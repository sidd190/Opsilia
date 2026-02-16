import {
  Injectable,
  Logger,
  BadRequestException,
  UnauthorizedException,
  InternalServerErrorException,
} from "@nestjs/common";
import { PrismaService } from "../database/prisma.service";
import { RedisService } from "../redis/redis.service";
import { GitHubTokenService } from "./services/github-token.service";
import { CACHE_TTL } from "@repo/redis";
import { Octokit } from "@octokit/rest";
import { GitHubRepoDto, GitHubReposResponseDto } from "./dto";

@Injectable()
export class GitHubService {
  private readonly logger = new Logger(GitHubService.name);

  constructor(
    private prisma: PrismaService,
    private redisService: RedisService,
    private githubTokenService: GitHubTokenService,
  ) {}

  /**
   * Ensure user has a valid GitHub token, throw if not
   */
  private async ensureGitHubToken(userId: string): Promise<string> {
    const token = await this.githubTokenService.getToken(userId);
    if (!token) {
      throw new BadRequestException(
        "GitHub not connected. Please connect your GitHub account.",
      );
    }
    return token;
  }

  /**
   * Create Octokit client with user's token
   */
  private getOctokitClient(token: string): Octokit {
    return new Octokit({ auth: token });
  }

  /**
   * Handle GitHub API errors consistently
   */
  private handleGitHubError(error: any, context: string): never {
    this.logger.error(`Failed to ${context}`, error);

    if (error.status === 401) {
      throw new UnauthorizedException(
        "GitHub token expired. Please reconnect your GitHub account.",
      );
    }

    if (error.status === 403) {
      throw new UnauthorizedException(
        "GitHub API rate limit exceeded. Please try again later.",
      );
    }

    if (error.status === 404) {
      throw new BadRequestException("Repository not found");
    }

    throw new InternalServerErrorException(`Failed to ${context}`);
  }

  /**
   * Get user's GitHub repositories (filtered: exclude forks, archived, private, already imported, collaborator repos)
   */
  async getUserRepos(
    userId: string,
    options?: {
      page?: number;
      per_page?: number;
      sort?: "created" | "updated" | "pushed" | "full_name";
    },
  ): Promise<GitHubReposResponseDto> {
    const token = await this.ensureGitHubToken(userId);

    const page = options?.page || 1;
    const perPage = options?.per_page || 30;
    const sort = options?.sort || "updated";

    const cacheKey = `github:repos:${userId}:${page}:${perPage}:${sort}`;
    const cached = await this.redisService.get(cacheKey);
    if (cached) {
      this.logger.debug(`Cache hit for GitHub repos: ${cacheKey}`);
      return JSON.parse(cached);
    }

    try {
      const octokit = this.getOctokitClient(token);

      // Get user's GitHub username to filter out collaborator repos
      const { data: userData } = await octokit.users.getAuthenticated();
      const userGitHubUsername = userData.login;

      // Fetch all repos for accurate client-side filtering and pagination
      const allRepos = await octokit.paginate(
        octokit.repos.listForAuthenticatedUser,
        {
          per_page: 100,
          sort: sort as "created" | "updated" | "pushed" | "full_name",
          type: "all",
        },
      );

      // Get all already imported repository IDs
      const importedRepos = await this.prisma.project.findMany({
        where: {
          githubId: { not: null },
        },
        select: {
          githubId: true,
        },
      });

      const importedRepoIds = new Set(
        importedRepos.map((p) => p.githubId).filter(Boolean),
      );

      // Filter repos and mark import status:
      // 1. Exclude private, forks, archived repos (can't be imported)
      // 2. Exclude collaborator repos (user is not the owner)
      // 3. Mark repos as imported if already in database (show but disable)
      const filteredRepos = allRepos
        .filter((repo) => {
          // Exclude private, forks, and archived repos
          if (repo.private || repo.fork || repo.archived) {
            return false;
          }

          // Filter out collaborator repos (user is not the owner)
          if (repo.owner.login !== userGitHubUsername) {
            return false;
          }

          return true;
        })
        .map((repo) => ({
          ...this.transformRepo(repo),
          isImported: importedRepoIds.has(String(repo.id)),
        }));

      const total = filteredRepos.length;
      const startIndex = (page - 1) * perPage;
      const endIndex = startIndex + perPage;
      const paginatedRepos = filteredRepos.slice(startIndex, endIndex);

      const result: GitHubReposResponseDto = {
        repos: paginatedRepos,
        pagination: {
          page,
          per_page: perPage,
          total,
          total_pages: Math.ceil(total / perPage),
        },
      };

      await this.redisService.set(
        cacheKey,
        JSON.stringify(result),
        CACHE_TTL.GITHUB_REPOS,
      );
      this.logger.debug(`Cached GitHub repos: ${cacheKey}`);

      return result;
    } catch (error: unknown) {
      this.handleGitHubError(error, "fetch GitHub repositories");
    }
  }

  /**
   * Get repository details
   */
  async getRepoDetails(
    userId: string,
    owner: string,
    repo: string,
  ): Promise<GitHubRepoDto> {
    const token = await this.ensureGitHubToken(userId);

    try {
      const octokit = this.getOctokitClient(token);
      const response = await octokit.repos.get({ owner, repo });

      const languages = await this.getRepoLanguages(userId, owner, repo);

      return {
        id: response.data.id,
        name: response.data.name,
        fullName: response.data.full_name,
        description: response.data.description,
        url: response.data.html_url,
        homepage: response.data.homepage,
        language: response.data.language,
        languages,
        stars: response.data.stargazers_count,
        forks: response.data.forks_count,
        watchers: response.data.watchers_count,
        openIssues: response.data.open_issues_count,
        createdAt: response.data.created_at,
        updatedAt: response.data.updated_at,
        pushedAt: response.data.pushed_at,
        defaultBranch: response.data.default_branch,
        hasReadme: true,
        isPrivate: response.data.private,
        isFork: response.data.fork,
        isArchived: response.data.archived,
        isImported: false, // Not used in this context
      };
    } catch (error: unknown) {
      this.handleGitHubError(
        error,
        `fetch repository details for ${owner}/${repo}`,
      );
    }
  }

  /**
   * Get repository README content
   */
  async getRepoReadme(
    userId: string,
    owner: string,
    repo: string,
    branch?: string,
  ): Promise<string | null> {
    const token = await this.ensureGitHubToken(userId);

    try {
      const octokit = this.getOctokitClient(token);
      const response = await octokit.repos.getReadme({
        owner,
        repo,
        ref: branch,
      });

      const content = Buffer.from(response.data.content, "base64").toString(
        "utf-8",
      );
      return content;
    } catch (error: unknown) {
      if ((error as { status?: number }).status === 404) {
        return null;
      }

      this.handleGitHubError(error, `fetch README for ${owner}/${repo}`);
    }
  }

  /**
   * Get repository languages
   */
  async getRepoLanguages(
    userId: string,
    owner: string,
    repo: string,
  ): Promise<string[]> {
    const token = await this.ensureGitHubToken(userId);

    try {
      const octokit = this.getOctokitClient(token);
      const response = await octokit.repos.listLanguages({ owner, repo });
      return Object.keys(response.data);
    } catch (error: unknown) {
      this.logger.error(
        `Failed to fetch languages for ${owner}/${repo}`,
        error,
      );
      return [];
    }
  }

  /**
   * Check if repository exists
   */
  async checkRepoExists(
    userId: string,
    owner: string,
    repo: string,
  ): Promise<boolean> {
    const token = await this.githubTokenService.getToken(userId);
    if (!token) {
      return false;
    }

    try {
      const octokit = this.getOctokitClient(token);
      await octokit.repos.get({ owner, repo });
      return true;
    } catch (error: unknown) {
      if ((error as { status?: number }).status === 404) {
        return false;
      }
      this.logger.error(
        `Error checking repo existence: ${owner}/${repo}`,
        error,
      );
      throw error;
    }
  }

  /**
   * Transform GitHub API response to DTO
   */
  private transformRepo(repo: any): GitHubRepoDto {
    return {
      id: repo.id,
      name: repo.name,
      fullName: repo.full_name,
      description: repo.description,
      url: repo.html_url,
      homepage: repo.homepage,
      language: repo.language,
      languages: [],
      stars: repo.stargazers_count,
      forks: repo.forks_count,
      watchers: repo.watchers_count,
      openIssues: repo.open_issues_count,
      createdAt: repo.created_at,
      updatedAt: repo.updated_at,
      pushedAt: repo.pushed_at,
      defaultBranch: repo.default_branch,
      hasReadme: true,
      isPrivate: repo.private,
      isFork: repo.fork,
      isArchived: repo.archived,
      isImported: false, // Will be overridden by caller if needed
    };
  }

  /**
   * Disconnect user's GitHub account
   */
  async disconnectUser(userId: string): Promise<void> {
    try {
      // Remove GitHub data from user record
      await this.prisma.user.update({
        where: { id: userId },
        data: {
          githubId: null,
          githubUsername: null,
        },
      });

      // Revoke the stored token
      await this.githubTokenService.revokeToken(userId);

      // Clear any cached GitHub data for this user
      const cacheKey = `github:repos:${userId}`;
      await this.redisService.del(cacheKey);

      this.logger.log(`GitHub account disconnected for user: ${userId}`);
    } catch (error) {
      this.logger.error(
        `Failed to disconnect GitHub for user ${userId}:`,
        error,
      );
      throw new InternalServerErrorException(
        "Failed to disconnect GitHub account",
      );
    }
  }
}
