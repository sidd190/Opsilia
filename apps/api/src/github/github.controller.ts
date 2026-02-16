import {
  Controller,
  Get,
  Delete,
  Query,
  UseGuards,
  Request,
  ParseIntPipe,
  Header,
} from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
} from "@nestjs/swagger";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { GitHubService } from "./github.service";
import { GitHubReposResponseDto } from "./dto";

@ApiTags("github")
@Controller("github")
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class GitHubController {
  constructor(private readonly githubService: GitHubService) {}

  @Get("repos")
  @Header("Cache-Control", "no-cache")
  @ApiOperation({
    summary: "Get user's GitHub repositories",
    description:
      "Returns a filtered list of user's GitHub repositories (excludes forks, archived, and private repos). Results are cached for 5 minutes.",
  })
  @ApiQuery({
    name: "page",
    required: false,
    type: Number,
    description: "Page number (default: 1)",
  })
  @ApiQuery({
    name: "per_page",
    required: false,
    type: Number,
    description: "Items per page (default: 30)",
  })
  @ApiQuery({
    name: "sort",
    required: false,
    enum: ["created", "updated", "pushed", "full_name"],
    description: "Sort order (default: updated)",
  })
  @ApiResponse({
    status: 200,
    description: "List of GitHub repositories",
    type: GitHubReposResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: "GitHub not connected",
  })
  @ApiResponse({
    status: 401,
    description: "Unauthorized or GitHub token expired",
  })
  async getRepos(
    @Request() req,
    @Query("page", new ParseIntPipe({ optional: true })) page?: number,
    @Query("per_page", new ParseIntPipe({ optional: true }))
    per_page?: number,
    @Query("sort") sort?: "created" | "updated" | "pushed" | "full_name",
  ): Promise<GitHubReposResponseDto> {
    return this.githubService.getUserRepos(req.user.id, {
      page,
      per_page,
      sort,
    });
  }

  @Delete("disconnect")
  @ApiOperation({
    summary: "Disconnect GitHub account",
    description: "Removes GitHub connection and revokes stored tokens",
  })
  @ApiResponse({
    status: 200,
    description: "GitHub account disconnected successfully",
  })
  @ApiResponse({
    status: 401,
    description: "Unauthorized",
  })
  async disconnectGitHub(@Request() req): Promise<{ message: string }> {
    await this.githubService.disconnectUser(req.user.id);
    return { message: "GitHub account disconnected successfully" };
  }
}
