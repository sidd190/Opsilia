import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  UseGuards,
  Request,
  Logger,
  HttpException,
  HttpStatus,
} from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from "@nestjs/swagger";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { RolesGuard } from "../auth/guards/roles.guard";
import { Roles } from "../auth/decorators/roles.decorator";
import { SyncService } from "./sync.service";
import { GitHubTokenService } from "../github/services/github-token.service";
import { UserTierService } from "./services/user-tier.service";
import { PrismaService } from "../database/prisma.service";

@ApiTags("sync")
@Controller("sync")
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class SyncController {
  private readonly logger = new Logger(SyncController.name);

  constructor(
    private readonly syncService: SyncService,
    private readonly githubTokenService: GitHubTokenService,
    private readonly userTierService: UserTierService,
    private readonly prisma: PrismaService,
  ) {}

  @Post("github")
  @ApiOperation({ summary: "Sync GitHub data for current user" })
  @ApiResponse({
    status: 200,
    description: "GitHub sync job queued successfully",
  })
  async syncGitHub(
    @Request() req: any,
    @Body()
    body: { username?: string; priority?: "instant" | "normal" | "low" },
  ) {
    const userId = req.user.id;
    const githubUsername = body.username || req.user.githubUsername;

    if (!githubUsername) {
      return {
        success: false,
        message:
          "GitHub username not found. Please connect your GitHub account first.",
      };
    }

    // Get encrypted token from secure storage
    const githubToken = await this.githubTokenService.getToken(userId);

    // If no OAuth token, use public API with username-only sync
    const tokenToUse = githubToken || null; // null will trigger public API usage

    if (!githubToken) {
      this.logger.warn(
        `No GitHub OAuth token for user ${userId}, using public API for ${githubUsername}`,
      );
    }

    return await this.syncService.syncGitHub(
      userId,
      githubUsername,
      tokenToUse,
      body.priority || "normal",
    );
  }

  @Post("leetcode")
  @ApiOperation({ summary: "Sync LeetCode data for current user" })
  @ApiResponse({
    status: 200,
    description: "LeetCode sync job queued successfully",
  })
  async syncLeetCode(
    @Request() req: any,
    @Body()
    body: { username?: string; priority?: "instant" | "normal" | "low" },
  ) {
    const userId = req.user.id;
    const leetcodeUsername = body.username || req.user.leetcodeUsername;

    if (!leetcodeUsername) {
      return {
        success: false,
        message:
          "LeetCode username not found. Please add your LeetCode username first.",
      };
    }

    return await this.syncService.syncLeetCode(
      userId,
      leetcodeUsername,
      body.priority || "normal",
    );
  }

  @Post("all")
  @ApiOperation({ summary: "Sync all platforms for current user" })
  @ApiResponse({ status: 200, description: "Sync jobs queued successfully" })
  async syncAll(
    @Request() req: any,
    @Body() body: { priority?: "instant" | "normal" | "low" } = {},
  ) {
    const userId = req.user.id;

    // Get encrypted token from secure storage
    const githubToken = req.user.githubUsername
      ? await this.githubTokenService.getToken(userId)
      : undefined;

    return await this.syncService.syncUser(userId, {
      githubUsername: req.user.githubUsername,
      githubToken,
      leetcodeUsername: req.user.leetcodeUsername,
      priority: body.priority || "normal",
    });
  }

  @Post("instant")
  @ApiOperation({
    summary: "Trigger instant sync for current user (high priority)",
  })
  @ApiResponse({
    status: 200,
    description: "Instant sync triggered successfully",
  })
  async triggerInstantSync(@Request() req: any) {
    const userId = req.user.id;
    return await this.syncService.triggerInstantSync(userId);
  }

  @Post("auto-sync")
  @ApiOperation({ summary: "Auto-sync for current OAuth user" })
  @ApiResponse({ status: 200, description: "Auto-sync triggered successfully" })
  async triggerAutoSync(
    @Request() req: any,
    @Body()
    body: {
      githubUsername?: string;
      leetcodeUsername?: string;
    },
  ) {
    const userId = req.user.id;
    const { githubUsername, leetcodeUsername } = body;

    // Get encrypted token from secure storage if GitHub username is provided
    const githubToken = githubUsername
      ? await this.githubTokenService.getToken(userId)
      : undefined;

    return await this.syncService.syncUser(userId, {
      githubUsername,
      githubToken,
      leetcodeUsername,
      priority: "instant",
    });
  }

  @Post("force-sync/:platform")
  @ApiOperation({ summary: "Force sync for a specific platform (debug)" })
  @ApiResponse({
    status: 200,
    description: "Force sync triggered successfully",
  })
  async forceSync(
    @Request() req: any,
    @Param("platform") platform: "github" | "leetcode",
  ) {
    const userId = req.user.id;

    if (platform === "github") {
      const githubUsername = req.user.githubUsername;
      if (!githubUsername) {
        return {
          success: false,
          message:
            "GitHub username not found. Please connect your GitHub account first.",
        };
      }

      // Get encrypted token from secure storage
      const githubToken = await this.githubTokenService.getToken(userId);

      return await this.syncService.syncGitHub(
        userId,
        githubUsername,
        githubToken,
        "instant",
      );
    } else {
      const leetcodeUsername = req.user.leetcodeUsername;
      if (!leetcodeUsername) {
        return {
          success: false,
          message:
            "LeetCode username not found. Please add your LeetCode username first.",
        };
      }

      return await this.syncService.syncLeetCode(
        userId,
        leetcodeUsername,
        "instant",
      );
    }
  }

  @Get("status")
  @ApiOperation({ summary: "Get sync status and scores for current user" })
  @ApiResponse({
    status: 200,
    description: "User sync status retrieved successfully",
  })
  async getSyncStatus(@Request() req: any) {
    const userId = req.user.id;
    return await this.syncService.getUserSyncStatus(userId);
  }

  @Get("queue-stats")
  @UseGuards(RolesGuard)
  @Roles("ADMIN")
  @ApiOperation({ summary: "Get queue statistics (admin only)" })
  @ApiResponse({
    status: 200,
    description: "Queue statistics retrieved successfully",
  })
  async getQueueStats() {
    return await this.syncService.getQueueStats();
  }

  @Get("debug/:userId")
  @UseGuards(RolesGuard)
  @Roles("ADMIN")
  @ApiOperation({ summary: "Debug sync status for specific user (admin only)" })
  async debugSyncStatus(@Param("userId") userId: string) {
    try {
      const syncStatus = await this.syncService.getUserSyncStatus(userId);

      // Also get raw database data for comparison
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          email: true,
          githubUsername: true,
          leetcodeUsername: true,
          developerProfile: {
            select: {
              githubStats: true,
              leetcodeStats: true,
              githubScore: true,
              leetcodeScore: true,
              githubAnalyzedAt: true,
              leetcodeAnalyzedAt: true,
              githubDataSource: true,
            },
          },
        },
      });

      const hasGithubToken = await this.githubTokenService.hasToken(userId);

      return {
        syncStatus,
        rawDatabaseData: user,
        hasGithubToken,
        debug: {
          timestamp: new Date().toISOString(),
          userId,
        },
      };
    } catch (error: any) {
      return {
        error: error.message,
        userId,
        timestamp: new Date().toISOString(),
      };
    }
  }
}
