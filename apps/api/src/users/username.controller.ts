import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  UseGuards,
  Request,
  Query,
} from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from "@nestjs/swagger";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { UsernameService } from "./services/username.service";
import { SetUsernameDto, UsernameSourceDto } from "./dto/set-username.dto";
import { CheckUsernameDto } from "./dto/check-username.dto";

@ApiTags("username")
@Controller("users/username")
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class UsernameController {
  constructor(private readonly usernameService: UsernameService) {}

  @Post()
  @ApiOperation({ summary: "Set username (immutable once set)" })
  @ApiResponse({ status: 200, description: "Username set successfully" })
  @ApiResponse({ status: 400, description: "Invalid username or already set" })
  @ApiResponse({ status: 409, description: "Username already taken" })
  async setUsername(@Request() req, @Body() body: SetUsernameDto) {
    const userId = req.user.id;
    const source = body.source || UsernameSourceDto.CUSTOM;
    const username = body.username;

    // Convert DTO enum to Prisma enum (using string literals)
    // Prisma accepts string literals for enum values
    const prismaSource =
      source === UsernameSourceDto.GITHUB
        ? ("GITHUB" as "GITHUB" | "CUSTOM")
        : ("CUSTOM" as "GITHUB" | "CUSTOM");

    const savedUsername = await this.usernameService.setUsername(
      userId,
      username,
      prismaSource,
    );

    return {
      success: true,
      username: savedUsername,
      source,
      message: "Username set successfully",
    };
  }

  @Get("check")
  @ApiOperation({ summary: "Check username availability" })
  @ApiResponse({ status: 200, description: "Availability check result" })
  @ApiResponse({ status: 400, description: "Invalid username format" })
  async checkAvailability(@Query() query: CheckUsernameDto) {
    return this.usernameService.checkAvailability(query.username);
  }

  @Get("status")
  @ApiOperation({ summary: "Get current username status" })
  @ApiResponse({ status: 200, description: "Username status" })
  async getStatus(@Request() req) {
    return this.usernameService.getUsernameStatus(req.user.id);
  }
}
