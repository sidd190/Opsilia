import {
  Controller,
  Get,
  Query,
  UseGuards,
  Request,
  ParseIntPipe,
} from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
} from "@nestjs/swagger";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { DashboardService } from "./dashboard.service";

@ApiTags("dashboard")
@Controller("dashboard")
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get("overview")
  @ApiOperation({ summary: "Get dashboard overview with key metrics" })
  @ApiResponse({
    status: 200,
    description: "Dashboard overview retrieved successfully",
  })
  async getDashboardOverview(@Request() req) {
    return this.dashboardService.getDashboardOverview(req.user.id);
  }

  @Get("activity-summary")
  @ApiOperation({ summary: "Get detailed activity summary" })
  @ApiResponse({
    status: 200,
    description: "Activity summary retrieved successfully",
  })
  async getActivitySummary(@Request() req) {
    return this.dashboardService.getActivitySummary(req.user.id);
  }

  @Get("recent-activities")
  @ApiOperation({ summary: "Get recent activities with pagination" })
  @ApiQuery({ name: "limit", required: false, type: Number })
  @ApiQuery({ name: "offset", required: false, type: Number })
  @ApiQuery({ name: "platform", required: false, enum: ["github", "leetcode"] })
  @ApiQuery({ name: "category", required: false, type: String })
  @ApiResponse({
    status: 200,
    description: "Recent activities retrieved successfully",
  })
  async getRecentActivities(
    @Request() req,
    @Query("limit", new ParseIntPipe({ optional: true })) limit = 20,
    @Query("offset", new ParseIntPipe({ optional: true })) offset = 0,
    @Query("platform") platform?: "github" | "leetcode",
    @Query("category") category?: string,
  ) {
    return this.dashboardService.getRecentActivities(req.user.id, {
      limit,
      offset,
      platform,
      category,
    });
  }

  @Get("activity-stats")
  @ApiOperation({ summary: "Get activity statistics and charts data" })
  @ApiQuery({
    name: "period",
    required: false,
    enum: ["7d", "30d", "90d", "1y"],
  })
  @ApiResponse({
    status: 200,
    description: "Activity statistics retrieved successfully",
  })
  async getActivityStats(
    @Request() req,
    @Query("period") period: "7d" | "30d" | "90d" | "1y" = "30d",
  ) {
    return this.dashboardService.getActivityStats(req.user.id, period);
  }

  @Get("streak-data")
  @ApiOperation({ summary: "Get activity streak information" })
  @ApiResponse({
    status: 200,
    description: "Streak data retrieved successfully",
  })
  async getStreakData(@Request() req) {
    return this.dashboardService.getStreakData(req.user.id);
  }

  @Get("leaderboard-position")
  @ApiOperation({ summary: "Get user position in leaderboards" })
  @ApiResponse({
    status: 200,
    description: "Leaderboard position retrieved successfully",
  })
  async getLeaderboardPosition(@Request() req) {
    return this.dashboardService.getLeaderboardPosition(req.user.id);
  }

  @Get("leaderboard")
  @ApiOperation({ summary: "Get leaderboard data" })
  @ApiResponse({
    status: 200,
    description: "Leaderboard data retrieved successfully",
  })
  async getLeaderboard(
    @Request() req,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
    @Query("type") type?: "combined" | "github" | "leetcode",
  ) {
    return this.dashboardService.getLeaderboard(
      req.user.id,
      parseInt(page || "1"),
      parseInt(limit || "20"),
      type || "combined",
    );
  }

  @Get("skill-breakdown")
  @ApiOperation({ summary: "Get detailed skill breakdown and progress" })
  @ApiResponse({
    status: 200,
    description: "Skill breakdown retrieved successfully",
  })
  async getSkillBreakdown(@Request() req) {
    return this.dashboardService.getSkillBreakdown(req.user.id);
  }

  @Get("platform-comparison")
  @ApiOperation({ summary: "Compare performance across platforms" })
  @ApiResponse({
    status: 200,
    description: "Platform comparison retrieved successfully",
  })
  async getPlatformComparison(@Request() req) {
    return this.dashboardService.getPlatformComparison(req.user.id);
  }

  @Get("achievements")
  @ApiOperation({ summary: "Get user achievements and milestones" })
  @ApiResponse({
    status: 200,
    description: "Achievements retrieved successfully",
  })
  async getAchievements(@Request() req) {
    return this.dashboardService.getAchievements(req.user.id);
  }

  @Get("activity-heatmap")
  @ApiOperation({ summary: "Get activity heatmap data for calendar view" })
  @ApiQuery({ name: "year", required: false, type: Number })
  @ApiResponse({
    status: 200,
    description: "Activity heatmap data retrieved successfully",
  })
  async getActivityHeatmap(
    @Request() req,
    @Query("year", new ParseIntPipe({ optional: true })) year?: number,
  ) {
    return this.dashboardService.getActivityHeatmap(req.user.id, year);
  }

  @Get("performance-trends")
  @ApiOperation({ summary: "Get performance trends over time" })
  @ApiQuery({
    name: "metric",
    required: false,
    enum: ["score", "activity", "streak"],
  })
  @ApiQuery({
    name: "period",
    required: false,
    enum: ["7d", "30d", "90d", "1y"],
  })
  @ApiResponse({
    status: 200,
    description: "Performance trends retrieved successfully",
  })
  async getPerformanceTrends(
    @Request() req,
    @Query("metric") metric: "score" | "activity" | "streak" = "score",
    @Query("period") period: "7d" | "30d" | "90d" | "1y" = "30d",
  ) {
    return this.dashboardService.getPerformanceTrends(
      req.user.id,
      metric,
      period,
    );
  }
}
