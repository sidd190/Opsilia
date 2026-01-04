import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
  OnModuleDestroy,
} from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import { Queue } from "bullmq";
import { PrismaService } from "../database/prisma.service";
import { RedisService } from "../redis/redis.service";
import { TypesenseService } from "../typesense/typesense.service";
import { CACHE_TTL } from "@repo/redis";
import { GitHubService } from "../github/github.service";
import { GitHubRepoDto } from "../github/dto";
import {
  CreateProjectDto,
  UpdateProjectDto,
  ImportGitHubProjectDto,
  BulkImportGitHubProjectsDto,
} from "./dto";
import { ProjectStatus } from "@prisma/client";
import { BadRequestException } from "@nestjs/common";
import {
  ProjectCreatedEvent,
  ProjectUpdatedEvent,
  ProjectDeletedEvent,
} from "./events/project.events";

@Injectable()
export class ProjectsService implements OnModuleDestroy {
  private readonly logger = new Logger(ProjectsService.name);
  private indexQueue: Queue;
  private readonly USER_SELECT = {
    id: true,
    name: true,
    email: true,
  };
  private readonly USER_SELECT_WITH_AVATAR = {
    ...this.USER_SELECT,
    avatar: true,
  };

  constructor(
    private prisma: PrismaService,
    private redisService: RedisService,
    private typesenseService: TypesenseService,
    private githubService: GitHubService,
    private eventEmitter: EventEmitter2,
  ) {
    const redisConnection = {
      host: process.env.REDIS_HOST || "localhost",
      port: parseInt(process.env.REDIS_PORT || "6379"),
      maxRetriesPerRequest: null,
    };

    // Initialize queue for project indexing
    this.indexQueue = new Queue("project-index", {
      connection: redisConnection,
    });
  }

  async onModuleDestroy() {
    if (this.indexQueue) {
      await this.indexQueue.close();
    }
  }

  async create(userId: string, dto: CreateProjectDto) {
    const project = await this.prisma.project.create({
      data: {
        userId,
        name: dto.name,
        description: dto.description,
        url: dto.url,
        repoUrl: dto.repoUrl,
        demoUrl: dto.demoUrl,
        languages: dto.languages || [],
        technologies: dto.technologies || [],
        images: dto.images || [],
        videoUrl: dto.videoUrl,
        sourceType: "manual",
        status: ProjectStatus.ACTIVE,
      },
      include: {
        user: {
          select: this.USER_SELECT,
        },
      },
    });

    // Queue indexing (non-blocking)
    this.queueProjectIndex(project.id);
    await this.invalidateUserProjectsCache(userId);

    // Emit event for search cache invalidation (non-blocking, decoupled)
    this.eventEmitter.emit(
      "project.created",
      new ProjectCreatedEvent(project.id, userId),
    );

    this.logger.log(`Project created: ${project.id} by user ${userId}`);
    return project;
  }

  async findAll(
    userId?: string,
    page: number = 1,
    limit: number = 20,
    status?: ProjectStatus,
  ) {
    const skip = (page - 1) * limit;
    const cacheKey = `projects:list:${userId || "all"}:${page}:${limit}:${status || "all"}`;

    const cached = await this.redisService.get(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }

    const where: any = {};
    if (userId) {
      where.userId = userId;
    }
    if (status) {
      where.status = status;
    }

    const [projects, total] = await Promise.all([
      this.prisma.project.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          user: {
            select: this.USER_SELECT,
          },
        },
      }),
      this.prisma.project.count({ where }),
    ]);

    const result = {
      data: projects,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };

    await this.redisService.set(
      cacheKey,
      JSON.stringify(result),
      CACHE_TTL.DETAILED_STATS,
    );
    return result;
  }

  async getPublicProjectByUsernameAndId(username: string, projectId: string) {
    const cacheKey = `project:public:${username.toLowerCase()}:${projectId}`;

    // Try cache first
    const cached = await this.redisService.get(cacheKey);
    if (cached) {
      this.logger.debug(`Cache hit: ${username} project ${projectId}`);
      return JSON.parse(cached);
    }

    this.logger.debug(`Cache miss: ${username} project ${projectId}`);

    // 1. Find user by username
    const user = await this.prisma.user.findUnique({
      where: { username: username.toLowerCase() },
      select: {
        id: true,
        developerProfile: {
          select: {
            isPublicProfile: true, // Check if user's profile is public
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException("User not found");
    }

    // 2. Check if user's profile is public (if not, don't show projects)
    if (!user.developerProfile?.isPublicProfile) {
      throw new NotFoundException("Profile not found"); // Don't reveal existence
    }

    // 3. Find project - must belong to user
    const project = await this.prisma.project.findFirst({
      where: {
        id: projectId,
        userId: user.id,
        status: {
          in: [ProjectStatus.ACTIVE, ProjectStatus.COMPLETED], // Exclude archived
        },
      },
      select: {
        id: true,
        name: true,
        description: true,
        url: true,
        repoUrl: true,
        demoUrl: true,
        languages: true,
        technologies: true,
        images: true,
        videoUrl: true,
        stars: true,
        forks: true,
        status: true,
        featured: true,
        sourceType: true, // Required for frontend to determine if GitHub project
        createdAt: true,
        updatedAt: true,
        lastCommit: true,
        readme: true,
      },
    });

    if (!project) {
      throw new NotFoundException("Project not found");
    }

    // Add user data manually (we already have username from URL)
    const result = {
      ...project,
      user: {
        id: user.id,
        username: username.toLowerCase(),
        name: null,
        avatar: null,
      },
    };

    // Cache for 2 minutes (120 seconds) - same as projects list
    await this.redisService.set(cacheKey, JSON.stringify(result), 120);

    return result;
  }

  async getPublicProjectsByUsername(
    username: string,
    page: number = 1,
    limit: number = 20,
  ) {
    const cacheKey = `projects:public:${username.toLowerCase()}:${page}:${limit}`;

    // Try cache first
    const cached = await this.redisService.get(cacheKey);
    if (cached) {
      this.logger.debug(`Cache hit: ${username} page ${page}`);
      return JSON.parse(cached);
    }

    this.logger.debug(`Cache miss: ${username} page ${page}`);

    // Query database
    const user = await this.prisma.user.findUnique({
      where: { username: username.toLowerCase() },
      select: {
        id: true,
        developerProfile: {
          select: {
            isPublicProfile: true,
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException("User not found");
    }

    if (!user.developerProfile?.isPublicProfile) {
      throw new NotFoundException("Profile not found"); // Don't reveal existence
    }

    const skip = (page - 1) * limit;
    const where = {
      userId: user.id,
      status: {
        in: [ProjectStatus.ACTIVE, ProjectStatus.COMPLETED],
      },
    };

    // Optimize: Use select instead of include to avoid JOIN
    const [projects, total] = await Promise.all([
      this.prisma.project.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          name: true,
          description: true,
          url: true,
          repoUrl: true,
          languages: true,
          technologies: true,
          stars: true,
          forks: true,
          status: true,
          featured: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
      this.prisma.project.count({ where }),
    ]);

    // Add user data manually (we already have username from URL)
    const result = {
      data: projects.map((project) => ({
        ...project,
        user: {
          id: user.id,
          username: username.toLowerCase(),
          name: null,
          avatar: null,
        },
      })),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };

    // Cache for 2 minutes (120 seconds)
    await this.redisService.set(cacheKey, JSON.stringify(result), 120);

    return result;
  }

  async findOne(id: string) {
    const cacheKey = `project:${id}`;
    const cached = await this.redisService.get(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }

    const project = await this.prisma.project.findUnique({
      where: { id },
      include: {
        user: {
          select: this.USER_SELECT_WITH_AVATAR,
        },
      },
    });

    if (!project) {
      throw new NotFoundException(`Project with ID ${id} not found`);
    }

    await this.redisService.set(
      cacheKey,
      JSON.stringify(project),
      CACHE_TTL.DETAILED_STATS,
    );
    return project;
  }

  async update(userId: string, id: string, dto: UpdateProjectDto) {
    await this.ensureProjectOwnership(userId, id);

    const updateData: any = {};
    if (dto.name !== undefined) updateData.name = dto.name;
    if (dto.description !== undefined) updateData.description = dto.description;
    if (dto.url !== undefined) updateData.url = dto.url;
    if (dto.repoUrl !== undefined) updateData.repoUrl = dto.repoUrl;
    if (dto.demoUrl !== undefined) updateData.demoUrl = dto.demoUrl;
    if (dto.languages !== undefined) updateData.languages = dto.languages;
    if (dto.technologies !== undefined)
      updateData.technologies = dto.technologies;
    if (dto.images !== undefined) updateData.images = dto.images;
    if (dto.videoUrl !== undefined) updateData.videoUrl = dto.videoUrl;
    if (dto.featured !== undefined) updateData.featured = dto.featured;

    const updatedProject = await this.prisma.project.update({
      where: { id },
      data: updateData,
      include: {
        user: {
          select: this.USER_SELECT,
        },
      },
    });

    // Queue indexing (non-blocking)
    this.queueProjectIndex(updatedProject.id);
    await this.invalidateProjectCache(id);
    await this.invalidateUserProjectsCache(userId);

    // Emit event for search cache invalidation (non-blocking, decoupled)
    this.eventEmitter.emit(
      "project.updated",
      new ProjectUpdatedEvent(id, userId),
    );

    this.logger.log(`Project updated: ${id} by user ${userId}`);
    return updatedProject;
  }

  async remove(userId: string, id: string) {
    const project = await this.prisma.project.findUnique({
      where: { id },
      select: { userId: true },
    });

    if (!project) {
      throw new NotFoundException(`Project with ID ${id} not found`);
    }

    if (project.userId !== userId) {
      throw new ForbiddenException("You can only delete your own projects");
    }

    await this.prisma.project.delete({
      where: { id },
    });

    await this.typesenseService.deleteProject(id);
    await this.invalidateProjectCache(id);

    // Emit event for search cache invalidation (non-blocking, decoupled)
    this.eventEmitter.emit(
      "project.deleted",
      new ProjectDeletedEvent(id, project.userId),
    );

    await this.invalidateUserProjectsCache(project.userId);

    this.logger.log(`Project deleted: ${id} by user ${userId}`);
    return { message: "Project deleted successfully" };
  }

  async importFromGitHub(userId: string, dto: ImportGitHubProjectDto) {
    const project = await this.importFromGitHubInternal(userId, dto, {
      invalidateCache: true,
    });

    this.logger.log(
      `Project imported from GitHub: ${project.id} (repo: ${dto.owner}/${dto.repositoryName})`,
    );
    return project;
  }

  async importFromGitHubBulk(userId: string, dto: BulkImportGitHubProjectsDto) {
    const { repositories } = dto;
    const imported: Array<Awaited<ReturnType<typeof this.importFromGitHub>>> =
      [];
    const failed: Array<{ repositoryId: number; error: string }> = [];

    // Pre-check for duplicates in batch to avoid unnecessary GitHub API calls
    const githubIds = repositories.map((r) => String(r.repositoryId));
    const existingProjects = await this.prisma.project.findMany({
      where: {
        githubId: { in: githubIds },
      },
      select: { githubId: true, userId: true },
    });
    const existingGithubIds = new Set(existingProjects.map((p) => p.githubId));
    const existingByUser = new Map<string, string>();
    existingProjects.forEach((p) => {
      existingByUser.set(p.githubId, p.userId);
    });

    // Filter out duplicates before processing
    const reposToImport = repositories.filter((repo) => {
      const githubId = String(repo.repositoryId);
      if (existingGithubIds.has(githubId)) {
        const existingUserId = existingByUser.get(githubId);
        if (existingUserId === userId) {
          failed.push({
            repositoryId: repo.repositoryId,
            error: "You have already imported this repository as a project",
          });
        } else {
          failed.push({
            repositoryId: repo.repositoryId,
            error: "This repository has already been imported by another user",
          });
        }
        return false;
      }
      return true;
    });

    if (reposToImport.length === 0) {
      this.logger.warn(
        `All ${repositories.length} repositories were duplicates, skipping import`,
      );
      return {
        imported: [],
        failed,
        summary: {
          total: repositories.length,
          successful: 0,
          failed: failed.length,
        },
      };
    }

    // Process imports with controlled concurrency to avoid overwhelming GitHub API
    // and database connections. Process 5 repos at a time.
    const CONCURRENCY_LIMIT = 5;
    const startTime = Date.now();

    for (let i = 0; i < reposToImport.length; i += CONCURRENCY_LIMIT) {
      const batch = reposToImport.slice(i, i + CONCURRENCY_LIMIT);
      const batchResults = await Promise.allSettled(
        batch.map((repoDto) =>
          this.importFromGitHubInternal(userId, repoDto, {
            invalidateCache: false,
            skipDuplicateCheck: true, // Already checked in batch
          }),
        ),
      );

      batchResults.forEach((result, batchIndex) => {
        const repoDto = batch[batchIndex];
        if (result.status === "fulfilled") {
          imported.push(result.value);
        } else {
          this.logger.error(
            `Failed to import repository ${repoDto.repositoryId}`,
            result.reason,
          );
          failed.push({
            repositoryId: repoDto.repositoryId,
            error: result.reason?.message || result.reason || "Unknown error",
          });
        }
      });

      // Log progress
      const processed = i + batch.length;
      this.logger.log(
        `Bulk import progress: ${processed}/${reposToImport.length} repositories processed (${repositories.length} total requested, ${failed.length} duplicates/failed)`,
      );
    }

    const duration = Date.now() - startTime;

    // Batch cache invalidation at the end (instead of per-repo)
    if (imported.length > 0) {
      await this.invalidateUserProjectsCache(userId);
    }

    this.logger.log(
      `Bulk import completed in ${duration}ms: ${imported.length} successful, ${failed.length} failed out of ${repositories.length} total`,
    );

    return {
      imported,
      failed,
      summary: {
        total: repositories.length,
        successful: imported.length,
        failed: failed.length,
      },
    };
  }

  /**
   * Internal method to import a single repository (shared logic for single and bulk imports)
   */
  private async importFromGitHubInternal(
    userId: string,
    dto: ImportGitHubProjectDto,
    options: {
      invalidateCache?: boolean;
      skipDuplicateCheck?: boolean;
    } = {},
  ) {
    const {
      repositoryId,
      repositoryName,
      owner,
      customName,
      customDescription,
      importReadme = true,
    } = dto;

    const { invalidateCache = false, skipDuplicateCheck = false } = options;

    const githubId = String(repositoryId);
    if (!skipDuplicateCheck) {
      await this.checkDuplicateImport(userId, githubId);
    }

    const repoDetails = await this.githubService.getRepoDetails(
      userId,
      owner,
      repositoryName,
    );

    if (repoDetails.id !== repositoryId) {
      throw new BadRequestException(
        "Repository ID mismatch. Please verify the repository details.",
      );
    }

    const readme = importReadme
      ? await this.githubService
          .getRepoReadme(
            userId,
            owner,
            repositoryName,
            repoDetails.defaultBranch,
          )
          .catch(() => null)
      : null;

    const languages = repoDetails.languages || [];

    const project = await this.createGitHubProject({
      userId,
      githubId,
      repoDetails,
      languages,
      customName,
      customDescription,
      readme,
    });

    // Queue indexing (non-blocking - indexing happens in background)
    this.queueProjectIndex(project.id);

    if (invalidateCache) {
      await this.invalidateUserProjectsCache(userId);
    }

    // Emit event for search cache invalidation (non-blocking, decoupled)
    // This ensures consistency with create() method and allows event listeners
    // to handle cache invalidation and other event-driven logic
    this.eventEmitter.emit(
      "project.created",
      new ProjectCreatedEvent(project.id, userId),
    );

    return project;
  }

  private async checkDuplicateImport(userId: string, githubId: string) {
    const existingProject = await this.prisma.project.findUnique({
      where: { githubId },
      select: { userId: true },
    });

    if (existingProject) {
      if (existingProject.userId === userId) {
        throw new BadRequestException(
          "You have already imported this repository as a project",
        );
      }
      throw new BadRequestException(
        "This repository has already been imported by another user",
      );
    }
  }

  private async createGitHubProject(data: {
    userId: string;
    githubId: string;
    repoDetails: GitHubRepoDto;
    languages: string[];
    customName?: string;
    customDescription?: string;
    readme: string | null;
  }) {
    const {
      userId,
      githubId,
      repoDetails,
      languages,
      customName,
      customDescription,
      readme,
    } = data;

    return this.prisma.project.create({
      data: {
        userId,
        name: customName || repoDetails.name,
        description: customDescription || repoDetails.description || null,
        readme,
        repoUrl: repoDetails.url,
        url: repoDetails.homepage || null,
        sourceType: "github",
        githubId,
        stars: repoDetails.stars,
        forks: repoDetails.forks,
        lastCommit: repoDetails.pushedAt
          ? new Date(repoDetails.pushedAt)
          : null,
        languages,
        technologies: languages,
        status: ProjectStatus.ACTIVE,
      },
      include: {
        user: {
          select: this.USER_SELECT,
        },
      },
    });
  }

  /**
   * Queue a project for indexing in Typesense (non-blocking).
   * Errors are logged but not thrown to avoid breaking the calling flow.
   */
  private queueProjectIndex(projectId: string): void {
    this.indexQueue
      .add(
        "index-project",
        { projectId },
        {
          attempts: 3,
          backoff: {
            type: "exponential",
            delay: 2000,
          },
          removeOnComplete: 10, // Keep last 10 completed jobs
          removeOnFail: 5, // Keep last 5 failed jobs
        },
      )
      .catch((error: any) => {
        this.logger.error(
          `Failed to queue project index for ${projectId}: ${error.message}`,
        );
        // Don't throw - indexing failure shouldn't break project operations
      });
  }

  private async invalidateProjectCache(projectId: string) {
    await this.redisService.del(`project:${projectId}`);
  }

  private async ensureProjectOwnership(userId: string, projectId: string) {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: { userId: true },
    });

    if (!project) {
      throw new NotFoundException(`Project with ID ${projectId} not found`);
    }

    if (project.userId !== userId) {
      throw new ForbiddenException("You can only modify your own projects");
    }
  }

  private async invalidateUserProjectsCache(userId: string) {
    const userPattern = `projects:list:${userId}:*`;
    const userKeysDeleted =
      await this.redisService.deleteByPattern(userPattern);

    const allPattern = `projects:list:all:*`;
    const allKeysDeleted = await this.redisService.deleteByPattern(allPattern);

    // Also invalidate public projects cache
    await this.invalidatePublicProjectsCache(userId);

    if (userKeysDeleted > 0 || allKeysDeleted > 0) {
      this.logger.debug(
        `Invalidated ${userKeysDeleted} user-specific and ${allKeysDeleted} all-project cache entries for user ${userId}`,
      );
    }
  }

  private async invalidatePublicProjectsCache(userId: string) {
    // Get username for cache invalidation
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { username: true },
    });

    if (user?.username) {
      const usernameLower = user.username.toLowerCase();

      // Invalidate projects list cache (all pages)
      const listPattern = `projects:public:${usernameLower}:*`;
      const listDeleted = await this.redisService.deleteByPattern(listPattern);

      // Invalidate individual project caches (all projects for this user)
      // We need to get all project IDs for this user
      const projects = await this.prisma.project.findMany({
        where: { userId },
        select: { id: true },
      });

      // Delete individual project caches
      const projectKeys = projects.map(
        (p) => `project:public:${usernameLower}:${p.id}`,
      );
      let projectDeleted = 0;
      if (projectKeys.length > 0) {
        // Delete all project keys
        for (const key of projectKeys) {
          const deleted = await this.redisService.del(key);
          if (deleted) projectDeleted++;
        }
      }

      if (listDeleted > 0 || projectDeleted > 0) {
        this.logger.debug(
          `Invalidated ${listDeleted} list and ${projectDeleted} individual public project cache entries for user ${user.username}`,
        );
      }
    }
  }
}
