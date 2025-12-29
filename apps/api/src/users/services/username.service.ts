import {
  Injectable,
  BadRequestException,
  ConflictException,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service";
import { UsernameValidationService } from "./username-validation.service";
import { UsernameSource } from "@prisma/client";

@Injectable()
export class UsernameService {
  constructor(
    private prisma: PrismaService,
    private validationService: UsernameValidationService,
  ) {}

  async getUsernameStatus(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        username: true,
        usernameSource: true,
        usernameSetAt: true,
        githubUsername: true,
      },
    });

    if (!user) {
      throw new NotFoundException("User not found");
    }

    return {
      username: user.username,
      source: user.usernameSource,
      canSet: !user.username || !user.usernameSetAt,
      isImmutable: !!user.username && !!user.usernameSetAt,
      githubUsername: user.githubUsername,
    };
  }

  async checkAvailability(username: string) {
    const lower = username.toLowerCase();

    // Validate format
    const validation = this.validationService.validateUsername(lower);
    if (!validation.valid) {
      return {
        available: false,
        username: lower,
        error: validation.error,
      };
    }

    // Check if taken
    const exists = await this.prisma.user.findUnique({
      where: { username: lower },
    });

    if (exists) {
      const suggestions = this.validationService.generateSuggestions(lower);
      return {
        available: false,
        username: lower,
        suggestions,
      };
    }

    return {
      available: true,
      username: lower,
    };
  }

  async setUsername(
    userId: string,
    username: string | undefined,
    source: UsernameSource,
  ): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException("User not found");
    }

    // Email verification check
    if (!user.emailVerified) {
      throw new BadRequestException(
        "Please verify your email address before setting a username.",
      );
    }

    // Immutability check
    if (user.username && user.usernameSetAt) {
      throw new BadRequestException(
        "Username cannot be changed once set. This is a permanent choice.",
      );
    }

    // If source is GitHub, check if GitHub is connected
    if (source === UsernameSource.GITHUB) {
      if (!user.githubUsername || !user.githubId) {
        throw new BadRequestException(
          "GitHub account is not connected. Please connect your GitHub account first.",
        );
      }
    }

    // If source is GitHub, use GitHub username
    const finalUsername =
      source === UsernameSource.GITHUB
        ? user.githubUsername?.toLowerCase()
        : username?.toLowerCase();

    if (!finalUsername) {
      throw new BadRequestException(
        source === UsernameSource.GITHUB
          ? "GitHub username not available"
          : "Invalid username provided",
      );
    }

    // Validate
    const validation = this.validationService.validateUsername(finalUsername);
    if (!validation.valid) {
      throw new BadRequestException(validation.error);
    }

    // Check availability
    const exists = await this.prisma.user.findUnique({
      where: { username: finalUsername },
    });

    if (exists && exists.id !== userId) {
      const suggestions =
        this.validationService.generateSuggestions(finalUsername);
      throw new ConflictException({
        message: "Username already taken",
        suggestions,
      });
    }

    // Set username (immutable after this)
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        username: finalUsername,
        usernameSource: source,
        usernameSetAt: new Date(),
      },
    });
  }

  async findByUsername(username: string) {
    return this.prisma.user.findUnique({
      where: { username: username.toLowerCase() },
      include: {
        developerProfile: true, // Include for public profile data
      },
    });
  }
}
