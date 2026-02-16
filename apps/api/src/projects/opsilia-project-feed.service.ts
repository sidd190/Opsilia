import {
  Injectable,
  BadRequestException,
  NotFoundException,
  Logger,
  ForbiddenException,
} from "@nestjs/common";
import { PrismaService } from "../database/prisma.service";
import {
  OpsiliaProjectFeedCache,
  RedisService,
  BloomFilterService,
  RateLimiterService,
} from "@repo/redis";
import { OpsiliaProjectFeedSearchService } from "./opsilia-project-feed-search.service";
import { VoteQueueService } from "@repo/queue";
import {
  generateUniqueSlug,
  getCurrentWeek,
  getWeekEndDate,
} from "@repo/utils";

@Injectable()
export class OpsiliaProjectFeedService {
  private readonly logger = new Logger(OpsiliaProjectFeedService.name);

  constructor(
    private prisma: PrismaService,
    private cache: OpsiliaProjectFeedCache,
    private redis: RedisService,
    private voteQueue: VoteQueueService,
    private searchService: OpsiliaProjectFeedSearchService,
    private bloomFilter: BloomFilterService,
    private rateLimiter: RateLimiterService,
  ) {}

  /**
   * Performance logging helper - tracks elapsed time between checkpoints
   */
  private createPerformanceLogger(context: string) {
    const startTime = Date.now();
    let checkpointTime = startTime;

    return {
      checkpoint: (label: string) => {
        const now = Date.now();
        const elapsed = now - checkpointTime;
        const total = now - startTime;
        this.logger.debug(
          `[${context}] ${label}: ${elapsed}ms (total: ${total}ms)`,
        );
        checkpointTime = now;
      },
      total: () => Date.now() - startTime,
    };
  }

  /**
   * Rate limit check helper with formatted error message
   */
  private async checkRateLimit(
    userId: string,
    action: "vote" | "unvote",
  ): Promise<void> {
    const rateLimit = await this.rateLimiter.checkRateLimit(
      userId,
      action,
      10, // Max 10 actions per minute
      60, // 1 minute window
    );

    if (!rateLimit.allowed) {
      const waitSeconds = Math.ceil((rateLimit.resetAt - Date.now()) / 1000);
      throw new BadRequestException(
        `Rate limit exceeded. You can ${action} again in ${waitSeconds} second${waitSeconds !== 1 ? "s" : ""}.`,
      );
    }
  }

  /**
   * Build where clause for project queries
   */
  private buildProjectWhereClause(
    year: number,
    week: number,
    techStack?: string[],
  ) {
    const where: any = {
      weekYear: year,
      weekNumber: week,
    };

    if (techStack && techStack.length > 0) {
      where.techStack = {
        hasSome: techStack,
      };
    }

    return where;
  }

  /**
   * Project select fields for feed display
   */
  private readonly feedProjectSelect = {
    id: true, // For voting
    slug: true, // For navigation link
    title: true, // Displayed
    tagline: true, // Displayed
    logoUrl: true, // Displayed
    categories: true, // Displayed (badges)
    techStack: true, // Displayed (badges)
    upvotesCount: true, // Displayed (vote count)
    weeklyRank: true, // Displayed (rank badge)
    user: {
      select: {
        username: true, // Displayed (@username)
      },
    },
  };

  /**
   * Validate project creation data
   */
  private validateProjectData(data: {
    userId: string;
    title: string;
    description: string;
    logoUrl: string;
    categories: string[];
    techStack: string[];
    imageUrls: string[];
  }): void {
    const validations = [
      { condition: !data.userId, message: "User ID is required" },
      { condition: !data.title, message: "Title is required" },
      { condition: !data.description, message: "Description is required" },
      { condition: !data.logoUrl, message: "Logo is required" },
      {
        condition: !data.categories || !Array.isArray(data.categories),
        message: "Categories must be an array",
      },
      {
        condition: !data.techStack || !Array.isArray(data.techStack),
        message: "Tech stack must be an array",
      },
      {
        condition: !data.imageUrls || !Array.isArray(data.imageUrls),
        message: "Image URLs must be an array",
      },
      {
        condition: data.categories.length > 3,
        message: "Select up to 3 categories",
      },
      {
        condition: data.techStack.length > 10,
        message: "Select up to 10 technologies",
      },
    ];

    for (const { condition, message } of validations) {
      if (condition) {
        throw new BadRequestException(message);
      }
    }
  }

  /**
   * Generate unique slug for project (unique per user)
   */
  private async generateUniqueSlug(
    title: string,
    userId: string,
  ): Promise<string> {
    return generateUniqueSlug(title, async (slug) => {
      // Check if THIS USER already has a project with this slug
      const existing = await this.prisma.opsiliaProjectFeedProject.findFirst({
        where: {
          userId,
          slug,
        },
        select: { id: true },
      });
      return !!existing;
    });
  }

  async createProject(
    data: {
      userId: string;
      title: string;
      tagline?: string;
      description: string;
      categories: string[];
      techStack: string[];
      websiteUrl?: string;
      githubUrl?: string;
      logoUrl: string;
      imageUrls: string[];
    },
    projectId?: string,
  ) {
    // Validate all required fields and constraints
    this.validateProjectData(data);

    // Get current week for project assignment
    const { year, week } = getCurrentWeek();
    const votingEndsAt = getWeekEndDate(year, week);

    // Generate unique slug (unique per user)
    const slug = await this.generateUniqueSlug(data.title, data.userId);

    // Create the project
    const project = await this.prisma.opsiliaProjectFeedProject.create({
      data: {
        ...(projectId && { id: projectId }),
        user: {
          connect: { id: data.userId },
        },
        slug,
        title: data.title,
        tagline: data.tagline,
        description: data.description,
        categories: data.categories,
        techStack: data.techStack,
        websiteUrl: data.websiteUrl,
        githubUrl: data.githubUrl,
        logoUrl: data.logoUrl,
        imageUrls: data.imageUrls,
        weekYear: year,
        weekNumber: week,
        votingEndsAt,
      },
      include: {
        user: {
          select: {
            username: true,
            name: true,
          },
        },
      },
    });

    // Cache project metadata for fast voting (eliminates 1 DB query per vote)
    await this.cache.setProjectMetadata(project.id, {
      weekYear: year,
      weekNumber: week,
    });

    // Index project in search
    try {
      await this.searchService.indexProject(project);
    } catch (error) {
      this.logger.error(
        `Failed to index project ${project.id} in search:`,
        error,
      );
      // Don't fail the project creation if search indexing fails
    }

    // Note: Kafka event emission removed - using Simple Redis-First approach
    // Project creation is now synchronous with immediate database write

    return project;
  }

  async getWeeklyFeed(
    userId: string | null, // Can be null for anonymous users
    year: number,
    week: number,
    page: number = 1,
    techStack?: string[],
  ) {
    const perf = this.createPerformanceLogger("FEED PERF");
    const limit = 20;
    const skip = (page - 1) * limit;

    // Cache key for project data (shared by ALL users)
    const projectsCacheKey = `feed:projects:${year}:${week}:${page}:${techStack?.sort().join(",") || "all"}`;

    // Step 1: Get projects (from cache or database) - SHARED BY ALL USERS
    const { projects, total } = await this.getProjectsWithCache(
      projectsCacheKey,
      year,
      week,
      skip,
      limit,
      techStack,
      perf,
    );

    this.logger.log(
      `Weekly feed query returned ${projects.length} projects. IDs: ${projects.map((p) => p.id).join(", ")}`,
    );

    // Step 2: Get user's vote state (if logged in) - PER-USER DATA
    const userVotes = await this.getUserVotes(
      userId,
      projects.map((p) => p.id),
      perf,
    );

    // Step 3: Enrich projects with user vote state (< 1ms in-memory merge)
    const enrichedProjects = projects.map((p) => ({
      ...p,
      userVote: userVotes.has(p.id) ? "upvote" : null,
    }));
    perf.checkpoint("Enrich projects");

    const result = {
      projects: enrichedProjects,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    };

    this.logger.log(`Feed loaded in ${perf.total()}ms`);
    return result;
  }

  /**
   * Get projects with caching - extracted to reduce duplication
   */
  private async getProjectsWithCache(
    cacheKey: string,
    year: number,
    week: number,
    skip: number,
    limit: number,
    techStack: string[] | undefined,
    perf: ReturnType<typeof this.createPerformanceLogger>,
  ): Promise<{ projects: any[]; total: number }> {
    try {
      const cached = await this.redis.getClient().get(cacheKey);
      if (cached) {
        const data = JSON.parse(cached);
        this.logger.debug(`✅ [CACHE HIT] Projects loaded from cache`);
        perf.checkpoint("Cache hit (projects)");
        return data;
      }
    } catch (error) {
      this.logger.error("Cache error, falling back to database:", error);
    }

    // Cache miss or error - query database
    const where = this.buildProjectWhereClause(year, week, techStack);

    const [projects, total] = await Promise.all([
      this.prisma.opsiliaProjectFeedProject.findMany({
        where,
        select: this.feedProjectSelect,
        orderBy: { upvotesCount: "desc" },
        skip,
        take: limit,
      }),
      this.prisma.opsiliaProjectFeedProject.count({ where }),
    ]);
    perf.checkpoint("Database query (projects + count)");

    // Cache for 30 seconds (aggressive caching for high traffic)
    try {
      await this.redis
        .getClient()
        .setex(cacheKey, 30, JSON.stringify({ projects, total }));
      this.logger.debug(
        `❌ [CACHE MISS] Projects from database, now cached for 30s`,
      );
    } catch (error) {
      this.logger.warn("Failed to cache projects:", error);
    }

    return { projects, total };
  }

  /**
   * Get user votes with caching - extracted to reduce duplication
   */
  private async getUserVotes(
    userId: string | null,
    projectIds: string[],
    perf: ReturnType<typeof this.createPerformanceLogger>,
  ): Promise<Set<string>> {
    if (!userId || projectIds.length === 0) {
      return new Set();
    }

    try {
      const cachedVotes = await this.cache
        .getClient()
        .smembers(`user:${userId}:votes`);
      if (cachedVotes.length > 0) {
        perf.checkpoint("User votes from cache");
        return new Set(cachedVotes.filter((id) => projectIds.includes(id)));
      }
    } catch (error) {
      this.logger.warn(
        "Redis cache failed for user votes, falling back to database:",
        error,
      );
    }

    // Cache miss or error - query database
    const votes = await this.prisma.opsiliaProjectFeedUpvote.findMany({
      where: {
        userId,
        projectId: { in: projectIds },
      },
      select: { projectId: true },
    });
    perf.checkpoint("User votes query");

    const userVotes = new Set(votes.map((v) => v.projectId));

    // Rebuild Redis cache (fire-and-forget) - NO EXPIRY (votes are permanent)
    if (votes.length > 0) {
      this.cache
        .getClient()
        .sadd(`user:${userId}:votes`, ...votes.map((v) => v.projectId))
        .catch((err) => {
          this.logger.error("Failed to rebuild user votes cache:", err);
        });
    }

    return userVotes;
  }

  async searchProjects(query: string, filters: any = {}, page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const where: any = {};

    // Apply filters
    if (
      filters.techStack &&
      Array.isArray(filters.techStack) &&
      filters.techStack.length > 0
    ) {
      where.techStack = {
        hasSome: filters.techStack,
      };
    }

    if (filters.weekYear) {
      where.weekYear = parseInt(filters.weekYear);
    }

    if (filters.weekNumber) {
      where.weekNumber = parseInt(filters.weekNumber);
    }

    // Apply text search
    if (query && query.trim()) {
      where.OR = [
        { title: { contains: query, mode: "insensitive" } },
        { description: { contains: query, mode: "insensitive" } },
      ];
    }

    const [projects, total] = await Promise.all([
      this.prisma.opsiliaProjectFeedProject.findMany({
        where,
        include: {
          user: {
            select: {
              username: true,
              name: true,
            },
          },
        },
        orderBy: { upvotesCount: "desc" },
        skip,
        take: limit,
      }),
      this.prisma.opsiliaProjectFeedProject.count({ where }),
    ]);

    return {
      projects,
      totalCount: total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async getProjectById(projectId: string) {
    return this.prisma.opsiliaProjectFeedProject.findUnique({
      where: { id: projectId },
      include: {
        user: {
          select: {
            username: true,
            name: true,
          },
        },
      },
    });
  }

  /**
   * Get project by username and slug (with hybrid caching)
   * Uses permanent metadata cache for weekYear/weekNumber + 60s cache for display data
   */
  async getProjectBySlug(username: string, slug: string) {
    // Cache key for project display data (excludes metadata)
    const cacheKey = `project:${username}:${slug}`;

    // Try cache first
    try {
      const cached = await this.redis.getClient().get(cacheKey);
      if (cached) {
        const cachedProject = JSON.parse(cached);

        // Get week metadata from permanent cache
        const metadata = await this.cache.getProjectMetadata(cachedProject.id);

        if (metadata) {
          this.logger.debug(
            `✅ [CACHE HIT] Project detail from cache + permanent metadata: ${username}/${slug}`,
          );
          return {
            ...cachedProject,
            weekYear: metadata.weekYear,
            weekNumber: metadata.weekNumber,
          };
        }

        // Metadata cache miss (shouldn't happen) - return cached project as-is
        this.logger.debug(
          `✅ [CACHE HIT] Project detail from cache (metadata missing): ${username}/${slug}`,
        );
        return cachedProject;
      }
    } catch (error) {
      this.logger.warn("Cache read failed for project detail:", error);
    }

    // Cache miss - query database
    const project = await this.prisma.opsiliaProjectFeedProject.findFirst({
      where: {
        slug,
        user: {
          username,
        },
      },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            name: true,
            avatar: true,
          },
        },
      },
    });

    if (!project) {
      throw new NotFoundException(
        `Project not found: @${username}/feed/${slug}`,
      );
    }

    // Cache permanent metadata (never expires)
    try {
      await this.cache.setProjectMetadata(project.id, {
        weekYear: project.weekYear,
        weekNumber: project.weekNumber,
      });
    } catch (error) {
      this.logger.error("Failed to cache project metadata:", error);
    }

    // Cache display data for 60 seconds (includes weekYear/weekNumber for now, will be overridden by permanent cache)
    try {
      await this.redis.getClient().setex(cacheKey, 60, JSON.stringify(project));
      this.logger.debug(
        `❌ [CACHE MISS] Project detail from database, now cached: ${username}/${slug}`,
      );
    } catch (error) {
      this.logger.warn("Cache write failed for project detail:", error);
    }

    return project;
  }

  /**
   * Get user's own projects
   */
  async getUserProjects(userId: string) {
    return this.prisma.opsiliaProjectFeedProject.findMany({
      where: {
        userId,
      },
      include: {
        user: {
          select: {
            username: true,
            name: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });
  }

  /**
   * Update project (regenerate slug if title changes)
   */
  async updateProject(
    projectId: string,
    userId: string,
    data: {
      title?: string;
      tagline?: string;
      description?: string;
      categories?: string[];
      techStack?: string[];
      websiteUrl?: string;
      githubUrl?: string;
      logoUrl?: string;
      imageUrls?: string[];
    },
  ) {
    // Check ownership
    const project = await this.prisma.opsiliaProjectFeedProject.findUnique({
      where: { id: projectId },
    });

    if (!project) {
      throw new NotFoundException("Project not found");
    }

    if (project.userId !== userId) {
      throw new ForbiddenException("You can only edit your own projects");
    }

    // Prevent title changes to preserve slug
    if (data.title && data.title !== project.title) {
      throw new BadRequestException(
        "Title cannot be changed to preserve the project URL",
      );
    }

    // Remove title from update data if present
    const { title, ...updateData } = data;

    const updatedProject = await this.prisma.opsiliaProjectFeedProject.update({
      where: { id: projectId },
      data: updateData,
      include: {
        user: {
          select: {
            username: true,
            name: true,
          },
        },
      },
    });

    // Update search index
    try {
      await this.searchService.indexProject(updatedProject);
    } catch (error) {
      this.logger.error(
        `Failed to update search index for project ${projectId}:`,
        error,
      );
    }

    // Invalidate caches
    await Promise.all([
      this.invalidateFeedCache(project.weekYear, project.weekNumber),
      this.invalidateProjectCache(
        updatedProject.user.username,
        updatedProject.slug,
      ),
    ]);

    return updatedProject;
  }

  /**
   * Delete project
   */
  async deleteProject(projectId: string, userId: string) {
    // Check ownership
    const project = await this.prisma.opsiliaProjectFeedProject.findUnique({
      where: { id: projectId },
    });

    if (!project) {
      throw new NotFoundException("Project not found");
    }

    if (project.userId !== userId) {
      throw new ForbiddenException("You can only delete your own projects");
    }

    await this.prisma.opsiliaProjectFeedProject.delete({
      where: { id: projectId },
    });

    // Remove from search index
    try {
      await this.searchService.deleteProject(projectId);
    } catch (error) {
      this.logger.error(
        `Failed to remove project ${projectId} from search index:`,
        error,
      );
    }

    // Invalidate feed cache
    await this.invalidateFeedCache(project.weekYear, project.weekNumber);

    return { success: true };
  }

  async getVoteStatus(userId: string, projectId: string) {
    // Check Redis cache first (fastest path - 1-2ms)
    try {
      const hasVoted = await this.cache.hasUserVoted(userId, projectId);
      return {
        hasVoted,
        votedAt: hasVoted ? new Date() : undefined, // Approximate timestamp from cache
      };
    } catch (error) {
      this.logger.warn(
        "Failed to check Redis for vote status, falling back to database:",
        error,
      );
    }

    // Fallback to database only on Redis failure
    const vote = await this.prisma.opsiliaProjectFeedUpvote.findUnique({
      where: {
        userId_projectId: {
          userId,
          projectId,
        },
      },
    });

    return {
      hasVoted: !!vote,
      votedAt: vote?.createdAt,
    };
  }

  async getWeekVotingStatus(year: number, week: number) {
    const weekEndDate = getWeekEndDate(year, week);
    const isVotingEnded = new Date() > weekEndDate;
    const currentWeek = getCurrentWeek();
    const isCurrentWeek =
      currentWeek.year === year && currentWeek.week === week;

    return {
      year,
      week,
      isVotingEnded,
      isCurrentWeek,
      votingEndsAt: weekEndDate.toISOString(),
      timeRemaining: isVotingEnded ? 0 : weekEndDate.getTime() - Date.now(),
    };
  }

  async castVote(userId: string, projectId: string) {
    const perf = this.createPerformanceLogger("PERF");

    // Step 0: Rate limit check (1-2ms)
    await this.checkRateLimit(userId, "vote");
    perf.checkpoint("Rate limit check");

    // Step 1: Check bloom filter (ultra-fast, 1-2ms)
    const mightHaveVoted = await this.bloomFilter.mightHaveVoted(
      projectId,
      userId,
    );
    perf.checkpoint("Bloom filter check");

    if (mightHaveVoted) {
      // Bloom filter says "MAYBE" - check Redis cache instead of database (5-10ms)
      const hasVoted = await this.cache.hasUserVoted(userId, projectId);
      perf.checkpoint("Redis cache duplicate check");

      if (hasVoted) {
        throw new BadRequestException("You have already voted on this project");
      }

      // False positive from bloom filter - proceed with vote
      this.logger.debug(
        `[BLOOM] False positive detected for user ${userId} on project ${projectId}`,
      );
    } else {
      // Bloom filter says "NO" - definitely hasn't voted, skip all checks
      this.logger.debug(`[BLOOM] Negative result - skipping duplicate checks`);
    }

    // Step 2 & 3: Get project metadata from cache and create vote
    const metadata = await this.getProjectMetadataWithFallback(projectId, perf);

    // Create vote with cached metadata (single DB query instead of transaction)
    await this.prisma.opsiliaProjectFeedUpvote.create({
      data: {
        userId,
        projectId,
        weekYear: metadata.weekYear,
        weekNumber: metadata.weekNumber,
      },
    });
    perf.checkpoint("Database vote creation");

    // Step 4: Batch Redis operations using pipeline (Phase 3.1)
    const { voteCount } = await this.cache.batchVoteOperations(
      userId,
      projectId,
      "vote",
      {
        projectId,
        userId,
        action: "vote",
        timestamp: Date.now(),
        weekYear: metadata.weekYear,
        weekNumber: metadata.weekNumber,
      },
    );
    perf.checkpoint("Redis batch operations");

    // Step 5: Fire-and-forget bloom filter and queue operations
    Promise.all([
      this.bloomFilter.addVote(projectId, userId),
      this.voteQueue.queueVoteCountSync(projectId),
      this.invalidateFeedCache(metadata.weekYear, metadata.weekNumber),
    ]).catch((err) => {
      this.logger.error(
        `Background vote operations failed for ${projectId}:`,
        err,
      );
    });

    this.logger.log(`Vote completed in ${perf.total()}ms`);

    return {
      success: true,
      newCount: voteCount,
      weeklyRank: null, // Will be updated asynchronously
    };
  }

  /**
   * Get project metadata with database fallback - extracted to reduce duplication
   */
  private async getProjectMetadataWithFallback(
    projectId: string,
    perf: ReturnType<typeof this.createPerformanceLogger>,
  ): Promise<{ weekYear: number; weekNumber: number }> {
    let metadata = await this.cache.getProjectMetadata(projectId);
    perf.checkpoint("Get project metadata from cache");

    if (!metadata) {
      // Cache miss - fallback to database
      const project = await this.prisma.opsiliaProjectFeedProject.findUnique({
        where: { id: projectId },
        select: {
          weekYear: true,
          weekNumber: true,
        },
      });
      perf.checkpoint("Database fallback for metadata");

      if (!project) {
        throw new NotFoundException("Project not found");
      }

      // Cache for future operations
      await this.cache.setProjectMetadata(projectId, {
        weekYear: project.weekYear,
        weekNumber: project.weekNumber,
      });

      metadata = {
        weekYear: project.weekYear,
        weekNumber: project.weekNumber,
      };
    }

    return metadata;
  }

  /**
   * Update weekly rankings for all projects in a given week
   * Should be called periodically by a cron job (e.g., every 5 minutes)
   * Only updates rankings if the voting period is still active (week hasn't ended)
   */
  async updateWeeklyRankings(year: number, week: number) {
    try {
      // Check if voting period has ended - if so, rankings are locked
      const weekEndDate = getWeekEndDate(year, week);
      if (new Date() > weekEndDate) {
        this.logger.debug(
          `Skipping ranking update for ${year}-W${week} - voting period ended, rankings are locked`,
        );
        return;
      }

      // Get all projects for this week ordered by upvotes
      const projects = await this.prisma.opsiliaProjectFeedProject.findMany({
        where: {
          weekYear: year,
          weekNumber: week,
        },
        orderBy: { upvotesCount: "desc" },
        select: { id: true },
      });

      // Update rankings in a single transaction
      const updates = projects.map((project, index) =>
        this.prisma.opsiliaProjectFeedProject.update({
          where: { id: project.id },
          data: { weeklyRank: index + 1 },
        }),
      );

      await this.prisma.$transaction(updates);

      this.logger.debug(
        `Updated rankings for ${projects.length} projects in week ${year}-W${week}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to update weekly rankings for ${year}-W${week}:`,
        error,
      );
    }
  }

  async removeVote(userId: string, projectId: string) {
    const perf = this.createPerformanceLogger("PERF");

    // Step 0: Rate limit check (1-2ms)
    await this.checkRateLimit(userId, "unvote");
    perf.checkpoint("Rate limit check");

    // Step 1: Check Redis if user has voted (5-10ms)
    let hasVoted = await this.cache.hasUserVoted(userId, projectId);
    perf.checkpoint("Redis vote check");

    if (!hasVoted) {
      // Redis cache miss - fallback to database (authoritative source)
      const voteInDb = await this.prisma.opsiliaProjectFeedUpvote.findUnique({
        where: {
          userId_projectId: { userId, projectId },
        },
      });
      perf.checkpoint("Database fallback check");

      if (!voteInDb) {
        throw new BadRequestException("You have not voted on this project");
      }

      // Vote exists in DB but not in Redis - rebuild cache asynchronously
      this.rebuildVoteCacheAsync(userId, projectId);
      hasVoted = true;
    }

    // Step 2: Get project metadata from cache (1ms)
    const metadata = await this.getProjectMetadataWithFallback(projectId, perf);

    // Step 3: Delete vote from database (single query, no transaction)
    await this.prisma.opsiliaProjectFeedUpvote.delete({
      where: {
        userId_projectId: { userId, projectId },
      },
    });
    perf.checkpoint("Database vote deletion");

    // Step 4: Batch Redis operations using pipeline
    const { voteCount } = await this.cache.batchVoteOperations(
      userId,
      projectId,
      "unvote",
      {
        projectId,
        userId,
        action: "unvote",
        timestamp: Date.now(),
        weekYear: metadata.weekYear,
        weekNumber: metadata.weekNumber,
      },
    );
    perf.checkpoint("Redis batch operations");

    // Step 5: Fire-and-forget queue operation
    Promise.all([
      this.voteQueue.queueVoteCountSync(projectId),
      this.invalidateFeedCache(metadata.weekYear, metadata.weekNumber),
    ]).catch((err) => {
      this.logger.error(
        `Background unvote operations failed for ${projectId}:`,
        err,
      );
    });

    this.logger.log(`Unvote completed in ${perf.total()}ms`);

    return {
      success: true,
      newCount: voteCount,
    };
  }

  // Analytics methods
  async getTotalProjectCount(): Promise<number> {
    return await this.prisma.opsiliaProjectFeedProject.count();
  }

  async getTotalUpvoteCount(): Promise<number> {
    const result = await this.prisma.opsiliaProjectFeedUpvote.groupBy({
      by: ["projectId"],
      _count: true,
    });
    return result.reduce((sum, item) => sum + item._count, 0);
  }

  async getWeeklyProjectCount(year: number, week: number): Promise<number> {
    return await this.prisma.opsiliaProjectFeedProject.count({
      where: {
        weekYear: year,
        weekNumber: week,
      },
    });
  }

  async getTechStackDistribution(): Promise<Record<string, number>> {
    const result = await this.prisma.opsiliaProjectFeedProject.groupBy({
      by: ["techStack"],
      _count: true,
    });

    const distribution: Record<string, number> = {};
    result.forEach((item) => {
      item.techStack.forEach((tech) => {
        distribution[tech] = (distribution[tech] || 0) + item._count;
      });
    });

    return distribution;
  }

  async getCategoryDistribution(): Promise<Record<string, number>> {
    const result = await this.prisma.opsiliaProjectFeedProject.groupBy({
      by: ["categories"],
      _count: true,
    });

    const distribution: Record<string, number> = {};
    result.forEach((item) => {
      item.categories.forEach((category) => {
        distribution[category] = (distribution[category] || 0) + item._count;
      });
    });

    return distribution;
  }

  // Vote polling methods for real-time updates
  async getVoteCountFromCache(projectId: string): Promise<number> {
    try {
      // Try cache first
      const cachedCount = await this.cache.getVoteCount(projectId);
      if (cachedCount > 0) {
        return cachedCount;
      }

      // Fallback to database
      const project = await this.prisma.opsiliaProjectFeedProject.findUnique({
        where: { id: projectId },
        select: { upvotesCount: true },
      });

      return project?.upvotesCount || 0;
    } catch (error) {
      console.error(
        `Failed to get vote count for project ${projectId}:`,
        error,
      );
      return 0;
    }
  }

  // Voting helper methods
  async getProjectWithVotes(projectId: string) {
    return await this.prisma.opsiliaProjectFeedProject.findUnique({
      where: { id: projectId },
      include: {
        upvotes: {
          select: {
            id: true,
            userId: true,
            projectId: true,
            createdAt: true,
          },
        },
      },
    });
  }

  // Helper method to invalidate feed cache
  private async invalidateFeedCache(
    weekYear: number,
    weekNumber: number,
  ): Promise<void> {
    try {
      // Delete all feed cache keys for this week
      const feedPattern = `feed:projects:${weekYear}:${weekNumber}:*`;
      const feedKeys = await this.redis.findKeysByPattern(feedPattern);

      // Delete all navigation cache keys for this week
      const navPattern = `navigation:${weekYear}:${weekNumber}:*`;
      const navKeys = await this.redis.findKeysByPattern(navPattern);

      const allKeys = [...feedKeys, ...navKeys];

      if (allKeys.length > 0) {
        await this.redis.getClient().del(...allKeys);
        this.logger.debug(
          `Invalidated ${feedKeys.length} feed + ${navKeys.length} navigation cache keys for week ${weekYear}-W${weekNumber}`,
        );
      }
    } catch (error) {
      this.logger.error("Failed to invalidate feed cache:", error);
    }
  }

  // Helper method to invalidate project detail cache
  private async invalidateProjectCache(
    username: string,
    slug: string,
  ): Promise<void> {
    try {
      const cacheKey = `project:${username}:${slug}`;
      await this.redis.getClient().del(cacheKey);
      this.logger.debug(`Invalidated project cache: ${username}/${slug}`);
    } catch (error) {
      this.logger.error("Failed to invalidate project cache:", error);
    }
  }

  // Async cache rebuild - doesn't block the request
  private rebuildVoteCacheAsync(userId: string, projectId: string): void {
    // Fire-and-forget - runs in background
    Promise.resolve()
      .then(async () => {
        await this.cache.addUserVote(userId, projectId);
        this.logger.log(
          `[CACHE] Rebuilt vote cache for user ${userId} on project ${projectId}`,
        );
      })
      .catch((error) => {
        this.logger.error(
          `[CACHE] Failed to rebuild vote cache for user ${userId}:`,
          error,
        );
      });
  }

  /**
   * Get navigation data for a project (prev/next projects in the same week)
   * Uses feed cache first, then navigation cache, finally database as fallback
   */
  async getProjectNavigation(
    weekYear: number,
    weekNumber: number,
    currentRank: number,
  ): Promise<{
    prev: { username: string; slug: string } | null;
    next: { username: string; slug: string } | null;
  }> {
    try {
      // Step 1: Try to get navigation from feed cache (fastest, no additional cache needed)
      const feedCacheKey = `feed:projects:${weekYear}:${weekNumber}:1:all`;

      const feedCached = await this.redis.getClient().get(feedCacheKey);
      if (feedCached) {
        const { projects } = JSON.parse(feedCached);

        // Find current project index by rank
        const currentIndex = projects.findIndex(
          (p: any) => p.weeklyRank === currentRank,
        );

        if (currentIndex !== -1) {
          // Get prev and next from the cached array
          const prevProject =
            currentIndex > 0 ? projects[currentIndex - 1] : null;
          const nextProject =
            currentIndex < projects.length - 1
              ? projects[currentIndex + 1]
              : null;

          this.logger.debug(
            `✅ [CACHE HIT] Navigation from feed cache: ${weekYear}-W${weekNumber} rank ${currentRank}`,
          );

          return {
            prev: prevProject
              ? { username: prevProject.user.username, slug: prevProject.slug }
              : null,
            next: nextProject
              ? { username: nextProject.user.username, slug: nextProject.slug }
              : null,
          };
        }
      }

      // Step 2: Feed cache miss - try dedicated navigation cache
      const navCacheKey = `navigation:${weekYear}:${weekNumber}:${currentRank}`;

      const navCached = await this.redis.getClient().get(navCacheKey);
      if (navCached) {
        this.logger.debug(
          `✅ [CACHE HIT] Navigation from navigation cache: ${weekYear}-W${weekNumber} rank ${currentRank}`,
        );
        return JSON.parse(navCached);
      }

      // Step 3: Both caches miss - query database
      this.logger.debug(
        `❌ [CACHE MISS] Navigation querying database: ${weekYear}-W${weekNumber} rank ${currentRank}`,
      );

      // Use single query with IN clause for better performance
      const ranks = [currentRank - 1, currentRank + 1].filter((r) => r > 0);

      if (ranks.length === 0) {
        return { prev: null, next: null };
      }

      const projects = await this.prisma.opsiliaProjectFeedProject.findMany({
        where: {
          weekYear,
          weekNumber,
          weeklyRank: { in: ranks },
        },
        select: {
          weeklyRank: true,
          slug: true,
          user: {
            select: {
              username: true,
            },
          },
        },
      });

      // Separate prev and next from results
      const prevProject = projects.find(
        (p) => p.weeklyRank === currentRank - 1,
      );
      const nextProject = projects.find(
        (p) => p.weeklyRank === currentRank + 1,
      );

      const result = {
        prev: prevProject
          ? { username: prevProject.user.username, slug: prevProject.slug }
          : null,
        next: nextProject
          ? { username: nextProject.user.username, slug: nextProject.slug }
          : null,
      };

      // Cache the result for 60 seconds
      try {
        await this.redis
          .getClient()
          .setex(navCacheKey, 60, JSON.stringify(result));
        this.logger.debug(
          `Cached navigation for ${weekYear}-W${weekNumber} rank ${currentRank}`,
        );
      } catch (error) {
        this.logger.warn("Failed to cache navigation:", error);
      }

      return result;
    } catch (error) {
      this.logger.error("Failed to get project navigation:", error);
      return { prev: null, next: null };
    }
  }
}
