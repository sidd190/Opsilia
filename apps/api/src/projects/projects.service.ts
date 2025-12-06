import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
} from "@nestjs/common";
import { PrismaService } from "../database/prisma.service";
import { RedisService } from "../redis/redis.service";
import { TypesenseService } from "../typesense/typesense.service";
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

@Injectable()
export class ProjectsService {
  private readonly logger = new Logger(ProjectsService.name);
  private readonly CACHE_TTL_SECONDS = 5 * 60;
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
  ) {}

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

    await this.indexProject(project);
    await this.invalidateUserProjectsCache(userId);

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
      this.CACHE_TTL_SECONDS,
    );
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
      this.CACHE_TTL_SECONDS,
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

    await this.indexProject(updatedProject);
    await this.invalidateProjectCache(id);
    await this.invalidateUserProjectsCache(userId);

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
    await this.invalidateUserProjectsCache(project.userId);

    this.logger.log(`Project deleted: ${id} by user ${userId}`);
    return { message: "Project deleted successfully" };
  }

  async importFromGitHub(userId: string, dto: ImportGitHubProjectDto) {
    const {
      repositoryId,
      repositoryName,
      owner,
      customName,
      customDescription,
      importReadme = true,
    } = dto;

    const githubId = String(repositoryId);
    await this.checkDuplicateImport(userId, githubId);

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
      ? await this.githubService.getRepoReadme(
          userId,
          owner,
          repositoryName,
          repoDetails.defaultBranch,
        )
      : null;

    const languages = await this.githubService.getRepoLanguages(
      userId,
      owner,
      repositoryName,
    );

    const project = await this.createGitHubProject({
      userId,
      githubId,
      repoDetails,
      languages,
      customName,
      customDescription,
      readme,
    });

    await this.indexProject(project);
    await this.invalidateUserProjectsCache(userId);

    this.logger.log(
      `Project imported from GitHub: ${project.id} (repo: ${owner}/${repositoryName})`,
    );
    return project;
  }

  async importFromGitHubBulk(userId: string, dto: BulkImportGitHubProjectsDto) {
    const { repositories } = dto;
    const imported: Array<Awaited<ReturnType<typeof this.importFromGitHub>>> =
      [];
    const failed: Array<{ repositoryId: number; error: string }> = [];

    for (const repoDto of repositories) {
      try {
        const project = await this.importFromGitHub(userId, repoDto);
        imported.push(project);
      } catch (error: any) {
        this.logger.error(
          `Failed to import repository ${repoDto.repositoryId}`,
          error,
        );
        failed.push({
          repositoryId: repoDto.repositoryId,
          error: error.message || "Unknown error",
        });
      }
    }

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

  private async indexProject(project: any) {
    try {
      const user =
        project.user ||
        (await this.prisma.user.findUnique({
          where: { id: project.userId },
          select: { name: true },
        }));

      await this.typesenseService.indexProject({
        id: project.id,
        name: project.name,
        description: project.description || undefined,
        userId: project.userId,
        userName: user?.name || undefined,
        url: project.url || undefined,
        repoUrl: project.repoUrl || undefined,
        languages: project.languages || [],
        technologies: project.technologies || [],
        stars: project.stars || 0,
        forks: project.forks || 0,
        sourceType: project.sourceType,
        complexityScore: project.complexityScore || undefined,
        qualityScore: project.qualityScore || undefined,
        status: project.status,
        featured: project.featured,
        createdAt: project.createdAt,
      });
    } catch (error) {
      this.logger.error(`Failed to index project ${project.id}`, error);
    }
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
    const commonPages = [1, 2, 3, 4, 5];
    const commonLimits = [10, 20, 50];
    const statuses = [null, "ACTIVE", "COMPLETED", "ARCHIVED"];

    const keysToDelete: string[] = [];
    for (const page of commonPages) {
      for (const limit of commonLimits) {
        for (const status of statuses) {
          keysToDelete.push(
            `projects:list:${userId}:${page}:${limit}:${status || "all"}`,
          );
        }
      }
    }

    await Promise.all(keysToDelete.map((key) => this.redisService.del(key)));
  }
}
