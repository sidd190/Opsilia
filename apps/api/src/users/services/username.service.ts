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
import { UsernameSource } from "@repo/database";
import { Prisma } from "@repo/database";
import { ProfileService } from "../../profile/profile.service";
import { BloomFilterService } from "@repo/redis";
import { RedisService } from "../../redis/redis.service";

@Injectable()
export class UsernameService {
  private readonly logger = new Logger(UsernameService.name);
  private readonly BLOOM_FILTER_KEY = "bloom:usernames";

  constructor(
    private prisma: PrismaService,
    private validationService: UsernameValidationService,
    private bloomFilter: BloomFilterService,
    private redisService: RedisService,
    @Inject(forwardRef(() => ProfileService))
    private profileService: ProfileService,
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

    // Check Bloom filter (O(1) operation, no DB query)
    const mightExist = await this.mightUsernameExist(lower);

    if (mightExist) {
      // Bloom filter says "might exist" - tell user it's taken
      // No need to confirm with database - user will try another username
      this.logger.debug(
        `Bloom filter: username "${lower}" might exist, returning unavailable`,
      );
      const suggestions = this.validationService.generateSuggestions(lower);
      return {
        available: false,
        username: lower,
        suggestions,
      };
    }

    // Bloom filter says "definitely doesn't exist" - username is available!
    this.logger.debug(`Bloom filter: username "${lower}" definitely available`);
    return {
      available: true,
      username: lower,
    };
  }

  /**
   * Check if username might exist using Bloom filter
   * Returns: true = might exist (check DB), false = definitely doesn't exist
   */
  private async mightUsernameExist(username: string): Promise<boolean> {
    try {
      const positions = this.getUsernameBitPositions(username);
      const pipeline = this.bloomFilter["redis"].pipeline();

      positions.forEach((pos) => {
        pipeline.getbit(this.BLOOM_FILTER_KEY, pos);
      });

      const results = await pipeline.exec();

      if (!results) {
        return false;
      }

      // If any bit is 0, username definitely doesn't exist
      return results.every(([, bit]) => bit === 1);
    } catch (error) {
      this.logger.error(
        "Bloom filter check failed, falling back to DB:",
        error,
      );
      // On error, assume might exist to be safe
      return true;
    }
  }

  /**
   * Add username to Bloom filter
   */
  private async addUsernameToBloomFilter(username: string): Promise<void> {
    try {
      const positions = this.getUsernameBitPositions(username);
      const pipeline = this.bloomFilter["redis"].pipeline();

      positions.forEach((pos) => {
        pipeline.setbit(this.BLOOM_FILTER_KEY, pos, 1);
      });

      await pipeline.exec();
      this.logger.debug(`Added username "${username}" to Bloom filter`);
    } catch (error) {
      // Non-critical - log but don't fail
      this.logger.error("Failed to add username to Bloom filter:", error);
    }
  }

  /**
   * Get bit positions for username in Bloom filter (3 hash functions)
   */
  private getUsernameBitPositions(username: string): number[] {
    const size = 10000000; // 10 million bits (~1.2MB)
    return [
      this.hash(username, 0) % size,
      this.hash(username, 1) % size,
      this.hash(username, 2) % size,
    ];
  }

  /**
   * Hash function for bloom filter (FNV-1a)
   */
  private hash(str: string, seed: number = 0): number {
    let hash = 2166136261 ^ seed;
    for (let i = 0; i < str.length; i++) {
      hash ^= str.charCodeAt(i);
      hash +=
        (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
    }
    return hash >>> 0;
  }

  async setUsername(
    userId: string,
    username: string | undefined,
    source: UsernameSource,
  ): Promise<string> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        username: true,
        usernameSetAt: true,
        usernameSource: true,
        emailVerified: true,
        githubUsername: true,
        githubId: true,
      },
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
          select: { id: true }, // Only fetch id to check existence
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

      // Add username to Bloom filter (non-blocking, after successful DB write)
      this.addUsernameToBloomFilter(finalUsername).catch((error) => {
        this.logger.error("Failed to add username to Bloom filter:", error);
      });

      // Invalidate user cache so next /api/auth/me call gets fresh data
      const cacheKey = `user:${userId}`;
      this.redisService.del(cacheKey).catch((error) => {
        this.logger.error("Failed to invalidate user cache:", error);
      });
    } catch (error) {
      // Re-throw ConflictException from availability check
      if (error instanceof ConflictException) {
        throw error;
      }

      // Handle unique constraint violation from race condition (P2002)
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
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

    // Return the username that was actually saved
    return finalUsername;
  }

  async findByUsername(username: string) {
    return this.prisma.user.findUnique({
      where: { username: username.toLowerCase() },
      select: {
        // Public user fields
        id: true,
        username: true,
        name: true,
        avatar: true,
        bio: true,
        location: true,
        website: true,
        twitter: true,
        linkedin: true,
        githubUsername: true,
        role: true,
        createdAt: true,
        // Developer profile (only public fields)
        developerProfile: {
          select: {
            id: true,
            title: true,
            experience: true,
            skills: true,
            availability: true,
            githubScore: true,
            leetcodeScore: true,
            combinedScore: true,
            leaderboardRank: true,
            githubRank: true,
            leetcodeRank: true,
            isPublicProfile: true,
            portfolioUrl: true,
            jobSeekingStatus: true,
            // Exclude: resume, expectedSalary, devReport, dataSnapshot, etc.
          },
        },
      },
    });
  }
}
