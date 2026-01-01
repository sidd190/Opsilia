import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  ParseIntPipe,
  DefaultValuePipe,
  Header,
} from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
} from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { Public } from "../auth/decorators/public.decorator";
import { ProjectsService } from "./projects.service";
import {
  CreateProjectDto,
  UpdateProjectDto,
  ProjectResponseDto,
  ImportGitHubProjectDto,
  BulkImportGitHubProjectsDto,
  UsernameAndProjectIdParamDto,
  ProjectUsernameParamDto,
  ProjectIdParamDto,
} from "./dto";
import { ProjectStatus } from "@prisma/client";

@ApiTags("projects")
@Controller("projects")
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Create a new project" })
  @ApiResponse({
    status: 201,
    description: "Project created successfully",
    type: ProjectResponseDto,
  })
  @ApiResponse({ status: 400, description: "Invalid input" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  async create(@Request() req, @Body() dto: CreateProjectDto) {
    return this.projectsService.create(req.user.id, dto);
  }

  @Get()
  @Public()
  @ApiOperation({ summary: "Get all projects (public)" })
  @ApiQuery({ name: "page", required: false, type: Number, example: 1 })
  @ApiQuery({ name: "limit", required: false, type: Number, example: 20 })
  @ApiQuery({
    name: "status",
    required: false,
    enum: ProjectStatus,
    description: "Filter by project status",
  })
  @ApiQuery({
    name: "userId",
    required: false,
    type: String,
    description: "Filter by user ID",
  })
  @ApiResponse({
    status: 200,
    description: "Projects retrieved successfully",
  })
  async findAll(
    @Query("page", new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query("limit", new DefaultValuePipe(20), ParseIntPipe) limit: number,
    @Query("status") status?: ProjectStatus,
    @Query("userId") userId?: string,
  ) {
    return this.projectsService.findAll(userId, page, limit, status);
  }

  @Get("public/:username/:id")
  @Public()
  @Throttle({ default: { limit: 60, ttl: 60000 } }) // 60 requests per minute
  @Header(
    "Cache-Control",
    "public, s-maxage=120, max-age=30, stale-while-revalidate=300",
  )
  @ApiOperation({ summary: "Get public project by username and project ID" })
  @ApiResponse({
    status: 200,
    description: "Project retrieved successfully",
    type: ProjectResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: "Invalid username or project ID format",
  })
  @ApiResponse({ status: 404, description: "Project not found" })
  async getPublicProjectByUsernameAndId(
    @Param() params: UsernameAndProjectIdParamDto,
  ) {
    return this.projectsService.getPublicProjectByUsernameAndId(
      params.username.toLowerCase(),
      params.id,
    );
  }

  @Get("public/:username")
  @Public()
  @Throttle({ default: { limit: 60, ttl: 60000 } })
  @Header(
    "Cache-Control",
    "public, s-maxage=120, max-age=30, stale-while-revalidate=300",
  )
  @ApiOperation({ summary: "Get all public projects by username" })
  @ApiQuery({ name: "page", required: false, type: Number, example: 1 })
  @ApiQuery({ name: "limit", required: false, type: Number, example: 20 })
  @ApiResponse({
    status: 200,
    description: "Projects retrieved successfully",
  })
  @ApiResponse({ status: 400, description: "Invalid username format" })
  @ApiResponse({ status: 404, description: "User not found" })
  async getPublicProjectsByUsername(
    @Param() params: ProjectUsernameParamDto,
    @Query("page", new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query("limit", new DefaultValuePipe(20), ParseIntPipe) limit: number,
  ) {
    return this.projectsService.getPublicProjectsByUsername(
      params.username.toLowerCase(),
      page,
      limit,
    );
  }

  @Get(":id")
  @Public()
  @ApiOperation({ summary: "Get project by ID (public)" })
  @ApiResponse({
    status: 200,
    description: "Project retrieved successfully",
    type: ProjectResponseDto,
  })
  @ApiResponse({ status: 400, description: "Invalid project ID format" })
  @ApiResponse({ status: 404, description: "Project not found" })
  async findOne(@Param() params: ProjectIdParamDto) {
    return this.projectsService.findOne(params.id);
  }

  @Put(":id")
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Update a project" })
  @ApiResponse({
    status: 200,
    description: "Project updated successfully",
    type: ProjectResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: "Invalid project ID format or input",
  })
  @ApiResponse({ status: 403, description: "Forbidden - not project owner" })
  @ApiResponse({ status: 404, description: "Project not found" })
  async update(
    @Request() req,
    @Param() params: ProjectIdParamDto,
    @Body() dto: UpdateProjectDto,
  ) {
    return this.projectsService.update(req.user.id, params.id, dto);
  }

  @Delete(":id")
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Delete a project" })
  @ApiResponse({
    status: 200,
    description: "Project deleted successfully",
  })
  @ApiResponse({ status: 400, description: "Invalid project ID format" })
  @ApiResponse({ status: 403, description: "Forbidden - not project owner" })
  @ApiResponse({ status: 404, description: "Project not found" })
  async remove(@Request() req, @Param() params: ProjectIdParamDto) {
    return this.projectsService.remove(req.user.id, params.id);
  }

  @Post("import-github/bulk")
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Import multiple projects from GitHub" })
  @ApiResponse({
    status: 201,
    description: "Bulk import completed",
  })
  @ApiResponse({ status: 400, description: "Invalid input" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  async importFromGitHubBulk(
    @Request() req,
    @Body() dto: BulkImportGitHubProjectsDto,
  ) {
    return this.projectsService.importFromGitHubBulk(req.user.id, dto);
  }
}
