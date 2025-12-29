import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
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
import { Public } from "../auth/decorators/public.decorator";
import { ProfileService } from "./profile.service";
import { CreateProfileDto, UpdateTargetRolesDto } from "./dto";

@ApiTags("profile")
@Controller("profile")
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class ProfileController {
  constructor(private readonly profileService: ProfileService) {}

  @Get("public/:username")
  @Public()
  @ApiOperation({ summary: "Get public profile by username" })
  @ApiResponse({
    status: 200,
    description: "Profile retrieved successfully",
  })
  @ApiResponse({ status: 404, description: "Profile not found" })
  async getPublicProfileByUsername(@Param("username") username: string) {
    return this.profileService.getPublicProfileByUsername(username);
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
  @ApiOperation({ summary: "Create or update profile" })
  @ApiResponse({
    status: 200,
    description: "Profile created/updated successfully",
  })
  async createOrUpdateProfile(@Request() req, @Body() dto: CreateProfileDto) {
    return this.profileService.createOrUpdateProfile(req.user.id, dto);
  }

  @Patch("target-roles")
  @ApiOperation({ summary: "Update target job roles" })
  @ApiResponse({
    status: 200,
    description: "Target roles updated successfully",
  })
  async updateTargetRoles(@Request() req, @Body() dto: UpdateTargetRolesDto) {
    return this.profileService.updateTargetRoles(req.user.id, dto.targetRoles);
  }
}
