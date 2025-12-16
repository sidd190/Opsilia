import {
  Controller,
  Post,
  Get,
  Body,
  UseGuards,
  Request,
} from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from "@nestjs/swagger";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { SyncService } from "./sync.service";

@ApiTags("sync")
@Controller("sync")
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class SyncController {
  constructor(private readonly syncService: SyncService) {}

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
    const githubToken = req.user.githubToken;

    if (!githubUsername) {
      return {
        success: false,
        message:
          "GitHub username not found. Please connect your GitHub account first.",
      };
    }

    return await this.syncService.syncGitHub(
      userId,
      githubUsername,
      githubToken,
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

    return await this.syncService.syncUser(userId, {
      githubUsername: req.user.githubUsername,
      githubToken: req.user.githubToken,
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
  @ApiOperation({ summary: "Auto-sync for OAuth users (internal use)" })
  @ApiResponse({ status: 200, description: "Auto-sync triggered successfully" })
  async triggerAutoSync(
    @Body()
    body: {
      userId: string;
      githubUsername?: string;
      githubToken?: string;
      leetcodeUsername?: string;
    },
  ) {
    const { userId, githubUsername, githubToken, leetcodeUsername } = body;

    return await this.syncService.syncUser(userId, {
      githubUsername,
      githubToken,
      leetcodeUsername,
      priority: "instant",
    });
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
  @ApiOperation({ summary: "Get queue statistics (admin only)" })
  @ApiResponse({
    status: 200,
    description: "Queue statistics retrieved successfully",
  })
  async getQueueStats() {
    return await this.syncService.getQueueStats();
  }
}
