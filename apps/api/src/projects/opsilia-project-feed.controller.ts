import {
  Controller,
  Post,
  Get,
  Delete,
  Body,
  Param,
  Query,
  Req,
  BadRequestException,
  NotFoundException,
  UseGuards,
  UploadedFiles,
  UseInterceptors,
  ValidationPipe,
} from "@nestjs/common";
import { FileFieldsInterceptor } from "@nestjs/platform-express";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
} from "@nestjs/swagger";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { Public } from "../auth/decorators/public.decorator";
import { CreateProjectFeedDto } from "./dto/create-project-feed.dto";
import { ListProjectsQueryDto } from "./dto/list-projects-query.dto";
import { FileValidationService } from "./file-validation.service";
import { OpsiliaProjectFeedService } from "./opsilia-project-feed.service";
import { ProjectQueueService } from "@repo/queue";
import { getCurrentWeek, getWeekEndDate } from "@repo/utils";

@ApiTags("Opsilia Project Feed")
@Controller("opsilia-project-feed")
export class OpsiliaProjectFeedController {
  constructor(
    private readonly projectFeedService: OpsiliaProjectFeedService,
    private readonly fileValidationService: FileValidationService,
    private readonly projectQueueService: ProjectQueueService,
  ) {}

  @Post("projects")
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: "logo", maxCount: 1 },
        { name: "screenshots", maxCount: 3 },
      ],
      {
        limits: {
          fileSize: 5 * 1024 * 1024, // 5MB per file
        },
      },
    ),
  )
  @ApiOperation({ summary: "Create a new project in the feed (asynchronous)" })
  @ApiResponse({
    status: 202,
    description: "Project submission queued successfully",
    schema: {
      type: "object",
      properties: {
        status: { type: "string", example: "queued" },
        jobId: { type: "string", example: "123" },
        message: {
          type: "string",
          example: "Project submission queued for processing",
        },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: "Invalid input data or missing files",
  })
  @ApiResponse({
    status: 409,
    description: "User already has a project this week",
  })
  async createProject(
    @Body(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: false, // Allow file fields
        transform: true,
        transformOptions: {
          enableImplicitConversion: true,
        },
      }),
    )
    data: CreateProjectFeedDto,
    @UploadedFiles()
    files: {
      logo?: Express.Multer.File[];
      screenshots?: Express.Multer.File[];
    },
    @Req() req,
  ) {
    try {
      // Validate files are present
      if (!files || !files.logo || files.logo.length === 0) {
        throw new BadRequestException("Logo is required");
      }
      if (!files.screenshots || files.screenshots.length === 0) {
        throw new BadRequestException("At least one screenshot is required");
      }

      const logoFile = files.logo[0];
      const screenshotFiles = files.screenshots;

      // Basic file validation (detailed validation happens in worker)
      if (!logoFile.mimetype.startsWith("image/")) {
        throw new BadRequestException("Logo must be an image file");
      }
      for (const screenshot of screenshotFiles) {
        if (!screenshot.mimetype.startsWith("image/")) {
          throw new BadRequestException("Screenshots must be image files");
        }
      }

      // Queue the project submission
      const result = await this.projectQueueService.queueProjectSubmission({
        userId: req.user.id,
        title: data.title,
        tagline: data.tagline,
        description: data.description,
        categories: data.categories || [],
        techStack: data.techStack || [],
        websiteUrl: data.websiteUrl,
        githubUrl: data.githubUrl,
        logoFile: {
          buffer: logoFile.buffer,
          originalname: logoFile.originalname,
          mimetype: logoFile.mimetype,
          size: logoFile.size,
        },
        imageFiles: screenshotFiles.map((img) => ({
          buffer: img.buffer,
          originalname: img.originalname,
          mimetype: img.mimetype,
          size: img.size,
        })),
      });

      return {
        status: "queued",
        jobId: result.jobId,
        message: "Project submission queued for processing",
      };
    } catch (error) {
      throw error;
    }
  }

  @Get("submission-status/:jobId")
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: "Get project submission status" })
  @ApiParam({ name: "jobId", description: "Submission job ID" })
  @ApiResponse({
    status: 200,
    description: "Submission status retrieved successfully",
    schema: {
      type: "object",
      properties: {
        id: { type: "string" },
        state: {
          type: "string",
          enum: ["waiting", "active", "completed", "failed"],
        },
        progress: { type: "number", example: 50 },
        result: {
          type: "object",
          properties: {
            success: { type: "boolean" },
            project: {
              type: "object",
              properties: {
                id: { type: "string" },
                slug: { type: "string" },
                title: { type: "string" },
                username: { type: "string" },
              },
            },
          },
        },
        failedReason: { type: "string" },
      },
    },
  })
  @ApiResponse({ status: 404, description: "Submission job not found" })
  async getSubmissionStatus(@Param("jobId") jobId: string) {
    const status = await this.projectQueueService.getJobStatus(jobId);

    if (!status) {
      throw new NotFoundException("Submission job not found");
    }

    return status;
  }

  @Get("projects")
  @Public()
  @ApiOperation({ summary: "List projects with filtering" })
  @ApiResponse({ status: 200, description: "Projects retrieved successfully" })
  async listProjects(@Query() query: ListProjectsQueryDto, @Req() req) {
    const userId = req.user?.id || null; // Extract userId if logged in
    return await this.projectFeedService.getWeeklyFeed(
      userId,
      query.weekYear || new Date().getFullYear(),
      query.weekNumber || getCurrentWeek().week,
      query.page,
      query.techStack,
    );
  }

  @Get("feed/:year/week/:week")
  @Public()
  @ApiOperation({ summary: "Get weekly project feed" })
  @ApiParam({ name: "year", description: "Week year (e.g., 2026)" })
  @ApiParam({ name: "week", description: "Week number (1-52)" })
  @ApiQuery({ name: "page", required: false, description: "Page number" })
  @ApiQuery({
    name: "techStack",
    required: false,
    isArray: true,
    description: "Filter by tech stack",
  })
  @ApiResponse({
    status: 200,
    description: "Weekly feed retrieved successfully",
  })
  async getWeeklyFeed(
    @Param("year") year: string,
    @Param("week") week: string,
    @Query() query: ListProjectsQueryDto,
    @Req() req,
  ) {
    try {
      // Extract userId from JWT if present (optional auth)
      let userId: string | null = null;
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith("Bearer ")) {
        try {
          const token = authHeader.substring(7);
          const decoded = this.decodeJwt(token);
          userId = decoded?.sub || null;
        } catch (error) {
          // Invalid token - treat as anonymous user
          console.warn("Invalid JWT token in feed request:", error.message);
        }
      }

      const result = await this.projectFeedService.getWeeklyFeed(
        userId,
        parseInt(year),
        parseInt(week),
        query.page || 1,
        query.techStack || [],
      );

      // Check if voting period has ended for UI indicators
      const weekEndDate = this.getWeekEndDate(parseInt(year), parseInt(week));
      const isVotingEnded = new Date() > weekEndDate;

      return {
        projects: result.projects,
        pagination: result.pagination,
        isVotingEnded,
      };
    } catch (error) {
      console.error("Error fetching weekly feed:", error);
      throw error;
    }
  }

  @Get("feed/current")
  @Public()
  @ApiOperation({ summary: "Get current week feed" })
  @ApiQuery({ name: "page", required: false, description: "Page number" })
  @ApiQuery({
    name: "techStack",
    required: false,
    isArray: true,
    description: "Filter by tech stack",
  })
  async getCurrentWeekFeed(@Query() query: ListProjectsQueryDto, @Req() req) {
    const { year, week } = getCurrentWeek();
    return this.getWeeklyFeed(year.toString(), week.toString(), query, req);
  }

  @Get("search")
  @Public()
  @ApiOperation({ summary: "Search projects in the feed" })
  @ApiQuery({ name: "q", required: false, description: "Search query" })
  @ApiQuery({
    name: "techStack",
    required: false,
    isArray: true,
    description: "Filter by tech stack",
  })
  @ApiQuery({
    name: "weekYear",
    required: false,
    description: "Filter by year",
  })
  @ApiQuery({
    name: "weekNumber",
    required: false,
    description: "Filter by week number",
  })
  @ApiQuery({ name: "page", required: false, description: "Page number" })
  @ApiQuery({ name: "limit", required: false, description: "Items per page" })
  @ApiResponse({
    status: 200,
    description: "Search results retrieved successfully",
  })
  async searchProjects(@Query() query: any) {
    try {
      const {
        q = "",
        techStack,
        weekYear,
        weekNumber,
        page = 1,
        limit = 20,
      } = query;

      const filters = {
        techStack,
        weekYear,
        weekNumber,
      };

      return await this.projectFeedService.searchProjects(
        q,
        filters,
        parseInt(page),
        parseInt(limit),
      );
    } catch (error) {
      throw error;
    }
  }

  @Get("projects/:id")
  @Public()
  @ApiOperation({ summary: "Get project details" })
  @ApiParam({ name: "id", description: "Project ID" })
  @ApiResponse({
    status: 200,
    description: "Project details retrieved successfully",
  })
  @ApiResponse({ status: 404, description: "Project not found" })
  async getProject(@Param("id") projectId: string) {
    try {
      // For now, use a simple service method or direct prisma access
      // In production, this would be implemented in the service
      const project = await this.projectFeedService.getProjectById(projectId);

      if (!project) {
        throw new NotFoundException("Project not found");
      }

      return project;
    } catch (error) {
      throw error;
    }
  }

  @Get("users/:username/feed/:slug")
  @Public()
  @ApiOperation({ summary: "Get feed project by username and slug" })
  @ApiParam({ name: "username", description: "Username" })
  @ApiParam({ name: "slug", description: "Project slug" })
  @ApiResponse({ status: 200, description: "Project retrieved successfully" })
  @ApiResponse({ status: 404, description: "Project not found" })
  async getProjectBySlug(
    @Param("username") username: string,
    @Param("slug") slug: string,
    @Req() req: any,
  ) {
    // Extract userId from JWT if present (optional auth)
    let userId: string | null = null;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith("Bearer ")) {
      try {
        const token = authHeader.substring(7);
        const decoded = this.decodeJwt(token);
        userId = decoded?.sub || null;
      } catch (error) {
        console.warn("Invalid JWT token in detail request:", error.message);
      }
    }

    // Get project first (required for all other operations)
    const project = await this.projectFeedService.getProjectBySlug(
      username,
      slug,
    );

    // Now fetch everything else in parallel
    const [voteCount, userVote, navigation] = await Promise.all([
      this.projectFeedService.getVoteCountFromCache(project.id),
      userId
        ? this.projectFeedService.getVoteStatus(userId, project.id)
        : Promise.resolve({ hasVoted: false }),
      this.projectFeedService.getProjectNavigation(
        project.weekYear,
        project.weekNumber,
        project.weeklyRank,
      ),
    ]);

    return {
      ...project,
      upvotesCount: voteCount,
      userVote: userVote.hasVoted ? "upvote" : null,
      prevProject: navigation.prev,
      nextProject: navigation.next,
    };
  }

  @Get("my-projects")
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: "Get authenticated user's feed projects" })
  @ApiResponse({ status: 200, description: "Projects retrieved successfully" })
  async getMyProjects(@Req() req: any) {
    return this.projectFeedService.getUserProjects(req.user.id);
  }

  @Post("projects/:id/update")
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: "Update feed project" })
  @ApiParam({ name: "id", description: "Project ID" })
  @ApiResponse({ status: 200, description: "Project updated successfully" })
  @ApiResponse({ status: 403, description: "Not authorized" })
  @ApiResponse({ status: 404, description: "Project not found" })
  async updateProject(
    @Param("id") projectId: string,
    @Body() updateData: any,
    @Req() req: any,
  ) {
    return this.projectFeedService.updateProject(
      projectId,
      req.user.id,
      updateData,
    );
  }

  @Delete("projects/:id")
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: "Delete feed project" })
  @ApiParam({ name: "id", description: "Project ID" })
  @ApiResponse({ status: 200, description: "Project deleted successfully" })
  @ApiResponse({ status: 403, description: "Not authorized" })
  @ApiResponse({ status: 404, description: "Project not found" })
  async deleteProject(@Param("id") projectId: string, @Req() req: any) {
    return this.projectFeedService.deleteProject(projectId, req.user.id);
  }

  @Get("projects/:id/vote-status")
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: "Get vote status for a project" })
  @ApiParam({ name: "id", description: "Project ID" })
  @ApiResponse({
    status: 200,
    description: "Vote status retrieved successfully",
  })
  async getVoteStatus(@Param("id") projectId: string, @Req() req: any) {
    try {
      const userId = req.user.id;
      return await this.projectFeedService.getVoteStatus(userId, projectId);
    } catch (error) {
      throw error;
    }
  }

  @Get("feed/:year/week/:week/status")
  @Public()
  @ApiOperation({ summary: "Get voting status for a specific week" })
  @ApiParam({ name: "year", description: "Week year (e.g., 2026)" })
  @ApiParam({ name: "week", description: "Week number (1-52)" })
  @ApiResponse({
    status: 200,
    description: "Voting status retrieved successfully",
  })
  async getWeekVotingStatus(
    @Param("year") year: string,
    @Param("week") week: string,
  ) {
    return this.projectFeedService.getWeekVotingStatus(
      parseInt(year),
      parseInt(week),
    );
  }

  @Post("projects/:id/vote")
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: "Vote on a project" })
  @ApiParam({ name: "id", description: "Project ID" })
  @ApiResponse({ status: 200, description: "Vote cast successfully" })
  @ApiResponse({ status: 400, description: "Already voted or voting ended" })
  async voteOnProject(@Param("id") projectId: string, @Req() req) {
    try {
      // Call service directly
      const result = await this.projectFeedService.castVote(
        req.user.id,
        projectId,
      );

      return {
        success: true,
        newVoteCount: result.newCount,
        message: "Vote cast successfully",
      };
    } catch (error) {
      // Re-throw NestJS exceptions as-is
      throw error;
    }
  }

  @Delete("projects/:id/vote")
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: "Remove vote from a project" })
  @ApiParam({ name: "id", description: "Project ID" })
  @ApiResponse({ status: 200, description: "Vote removed successfully" })
  @ApiResponse({ status: 400, description: "Not voted yet" })
  async removeVoteFromProject(@Param("id") projectId: string, @Req() req) {
    try {
      const result = await this.projectFeedService.removeVote(
        req.user.id,
        projectId,
      );

      return {
        success: true,
        newVoteCount: result.newCount,
        message: "Vote removed successfully",
      };
    } catch (error) {
      // Re-throw NestJS exceptions as-is
      throw error;
    }
  }

  private getWeekEndDate(year: number, week: number): Date {
    return getWeekEndDate(year, week);
  }

  private decodeJwt(token: string): any {
    try {
      // Simple JWT decode (payload only, no verification since we're just reading userId)
      const parts = token.split(".");
      if (parts.length !== 3) return null;
      const payload = Buffer.from(parts[1], "base64").toString("utf8");
      return JSON.parse(payload);
    } catch (error) {
      return null;
    }
  }
}
