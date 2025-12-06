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
} from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
} from "@nestjs/swagger";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { Public } from "../auth/decorators/public.decorator";
import { ProjectsService } from "./projects.service";
import {
  CreateProjectDto,
  UpdateProjectDto,
  ProjectResponseDto,
  ImportGitHubProjectDto,
  BulkImportGitHubProjectsDto,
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

  @Get(":id")
  @Public()
  @ApiOperation({ summary: "Get project by ID (public)" })
  @ApiResponse({
    status: 200,
    description: "Project retrieved successfully",
    type: ProjectResponseDto,
  })
  @ApiResponse({ status: 404, description: "Project not found" })
  async findOne(@Param("id") id: string) {
    return this.projectsService.findOne(id);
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
  @ApiResponse({ status: 403, description: "Forbidden - not project owner" })
  @ApiResponse({ status: 404, description: "Project not found" })
  async update(
    @Request() req,
    @Param("id") id: string,
    @Body() dto: UpdateProjectDto,
  ) {
    return this.projectsService.update(req.user.id, id, dto);
  }

  @Delete(":id")
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Delete a project" })
  @ApiResponse({
    status: 200,
    description: "Project deleted successfully",
  })
  @ApiResponse({ status: 403, description: "Forbidden - not project owner" })
  @ApiResponse({ status: 404, description: "Project not found" })
  async remove(@Request() req, @Param("id") id: string) {
    return this.projectsService.remove(req.user.id, id);
  }

  @Post("import-github")
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Import a project from GitHub" })
  @ApiResponse({
    status: 201,
    description: "Project imported successfully",
    type: ProjectResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: "Invalid input or repository already imported",
  })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  async importFromGitHub(@Request() req, @Body() dto: ImportGitHubProjectDto) {
    return this.projectsService.importFromGitHub(req.user.id, dto);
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
