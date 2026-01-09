import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
  Request,
  Header,
} from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { Public } from "../auth/decorators/public.decorator";
import { ProfileService } from "./profile.service";
import {
  CreateProfileDto,
  UpdateTargetRolesDto,
  UsernameParamDto,
} from "./dto";

@ApiTags("profile")
@Controller("profile")
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class ProfileController {
  constructor(private readonly profileService: ProfileService) {}

  @Get("public/:username")
  @Public()
  @Throttle({ default: { limit: 60, ttl: 60000 } }) // 60 requests per minute for public endpoint
  @Header(
    "Cache-Control",
    "public, s-maxage=300, max-age=60, stale-while-revalidate=600",
  )
  @ApiOperation({ summary: "Get public profile by username" })
  @ApiResponse({
    status: 200,
    description: "Profile retrieved successfully",
  })
  @ApiResponse({ status: 400, description: "Invalid username format" })
  @ApiResponse({ status: 404, description: "Profile not found" })
  async getPublicProfileByUsername(@Param() params: UsernameParamDto) {
    // Username is validated by DTO (length, format, etc.)
    // Privacy: Service method only returns public data (no email, respects privacy settings)
    return this.profileService.getPublicProfileByUsername(
      params.username.toLowerCase(),
    );
  }

  @Get("me")
  @ApiOperation({ summary: "Get my profile" })
  @ApiResponse({
    status: 200,
    description: "Profile retrieved successfully",
  })
  async getMyProfile(@Request() req) {
    return this.profileService.getMyProfile(req.user.id);
  }

  @Get(":userId")
  @ApiOperation({ summary: "Get user profile by ID" })
  @ApiResponse({
    status: 200,
    description: "Profile retrieved successfully",
  })
  async getProfile(@Param("userId") userId: string) {
    return this.profileService.getProfile(userId);
  }

  @Post()
  @Throttle({ default: { limit: 10, ttl: 60000 } }) // 10 requests per minute
  @ApiOperation({ summary: "Create or update profile" })
  @ApiResponse({
    status: 200,
    description: "Profile created/updated successfully",
  })
  async createOrUpdateProfile(@Request() req, @Body() dto: CreateProfileDto) {
    return this.profileService.createOrUpdateProfile(req.user.id, dto);
  }

  @Patch("target-roles")
  @Throttle({ default: { limit: 10, ttl: 60000 } }) // 10 requests per minute
  @ApiOperation({ summary: "Update target job roles" })
  @ApiResponse({
    status: 200,
    description: "Target roles updated successfully",
  })
  async updateTargetRoles(@Request() req, @Body() dto: UpdateTargetRolesDto) {
    return this.profileService.updateTargetRoles(req.user.id, dto.targetRoles);
  }
}
