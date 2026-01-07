import {
  Injectable,
  BadRequestException,
  ConflictException,
  NotFoundException,
  Inject,
  forwardRef,
  Logger,
} from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service";
import { UsernameValidationService } from "./username-validation.service";
import { UsernameSource } from "@prisma/client";
import { PrismaClientKnownRequestError } from "@prisma/client/runtime/library";
import { ProfileService } from "../../profile/profile.service";
import { UserEmbeddingQueue } from "../../ai/queues/user-embedding.queue";

@Injectable()
export class UsernameService {
  private readonly logger = new Logger(UsernameService.name);

  constructor(
    private prisma: PrismaService,
    private validationService: UsernameValidationService,
    @Inject(forwardRef(() => ProfileService))
    private profileService: ProfileService,
    private userEmbeddingQueue: UserEmbeddingQueue,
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
  ): Promise<string> {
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

    // Use transaction to ensure atomicity and prevent race conditions
    try {
      await this.prisma.$transaction(async (tx) => {
        // Check availability within transaction
        const exists = await tx.user.findUnique({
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

        // Set username (immutable after this) - atomic within transaction
        await tx.user.update({
          where: { id: userId },
          data: {
            username: finalUsername,
            usernameSource: source,
            usernameSetAt: new Date(),
          },
        });
      });
    } catch (error) {
      // Re-throw ConflictException from availability check
      if (error instanceof ConflictException) {
        throw error;
      }

      // Handle unique constraint violation from race condition (P2002)
      if (
        error instanceof PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        // Check if it's a username constraint violation
        const meta = error.meta as { target?: string[] } | undefined;
        if (meta?.target?.includes("username")) {
          const suggestions =
            this.validationService.generateSuggestions(finalUsername);
          throw new ConflictException({
            message: "Username already taken",
            suggestions,
          });
        }
      }

      // Re-throw other errors
      throw error;
    }

    // Queue profile indexing job (non-blocking) so user becomes searchable
    this.profileService.queueProfileIndex(userId).catch((error) => {
      // Log but don't fail - indexing failure shouldn't break username setting
      this.logger.error(
        `Failed to queue profile index after username set for user ${userId}:`,
        error,
      );
    });

    // Queue embedding generation job (non-blocking) for AI-powered matching
    // Priority 1 (highest) since this is a new public profile
    this.userEmbeddingQueue.addEmbeddingJob(userId, 1).catch((error) => {
      // Log but don't fail - embedding failure shouldn't break username setting
      this.logger.error(
        `Failed to queue embedding generation after username set for user ${userId}:`,
        error,
      );
    });

    // Return the username that was actually saved
    return finalUsername;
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
