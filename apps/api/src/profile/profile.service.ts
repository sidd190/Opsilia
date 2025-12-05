import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from "@nestjs/common";
import { PrismaService } from "../database/prisma.service";
import { TypesenseService } from "../typesense/typesense.service";
import { CreateProfileDto } from "./dto";

@Injectable()
export class ProfileService {
  private readonly logger = new Logger(ProfileService.name);

  constructor(
    private prisma: PrismaService,
    private typesense: TypesenseService,
  ) {}

  async getMyProfile(userId: string) {
    const profile = await this.prisma.developerProfile.findUnique({
      where: { userId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            avatar: true,
            bio: true,
            location: true,
            website: true,
            githubUsername: true,
            leetcodeUsername: true,
          },
        },
      },
    });

    if (!profile) {
      throw new NotFoundException("Profile not found");
    }

    return profile;
  }

  async getProfile(userId: string) {
    const profile = await this.prisma.developerProfile.findUnique({
      where: { userId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            avatar: true,
            bio: true,
            location: true,
            website: true,
            githubUsername: true,
            // Don't include email for public profiles
          },
        },
      },
    });

    if (!profile) {
      throw new NotFoundException("Profile not found");
    }

    return profile;
  }

  async createOrUpdateProfile(userId: string, dto: CreateProfileDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { developerProfile: true },
    });

    if (!user) {
      throw new NotFoundException("User not found");
    }

    if (user.role !== "DEVELOPER") {
      throw new BadRequestException("Only developers can have profiles");
    }

    let profile;

    // Update user fields (bio, location, githubUsername, leetcodeUsername)
    if (
      dto.bio !== undefined ||
      dto.location !== undefined ||
      dto.githubUsername !== undefined ||
      dto.leetcodeUsername !== undefined
    ) {
      await this.prisma.user.update({
        where: { id: userId },
        data: {
          bio: dto.bio,
          location: dto.location,
          githubUsername: dto.githubUsername,
          leetcodeUsername: dto.leetcodeUsername,
        },
      });
    }

    if (user.developerProfile) {
      // Update existing profile
      profile = await this.prisma.developerProfile.update({
        where: { userId },
        data: {
          title: dto.title,
          experience: dto.experience,
          skills: dto.skills,
          languages: dto.languages,
          availability: dto.availability,
          expectedSalary: dto.expectedSalary,
          targetRoles: dto.targetRoles,
          portfolioUrl: dto.portfolioUrl,
        },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              avatar: true,
              bio: true,
              location: true,
              website: true,
              githubUsername: true,
              leetcodeUsername: true,
            },
          },
        },
      });
      this.logger.log(`Profile updated for user ${userId}`);
    } else {
      // Create new profile (shouldn't happen with auto-creation, but safety net)
      profile = await this.prisma.developerProfile.create({
        data: {
          userId,
          title: dto.title,
          experience: dto.experience,
          skills: dto.skills || [],
          languages: dto.languages || [],
          availability: dto.availability,
          expectedSalary: dto.expectedSalary,
          targetRoles: dto.targetRoles || [],
          portfolioUrl: dto.portfolioUrl,
        },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              avatar: true,
              bio: true,
              location: true,
              website: true,
              githubUsername: true,
              leetcodeUsername: true,
            },
          },
        },
      });
      this.logger.log(`Profile created for user ${userId}`);
    }

    // Index in Typesense
    await this.indexProfile(userId, profile);

    return profile;
  }

  async updateTargetRoles(userId: string, targetRoles: string[]) {
    const profile = await this.prisma.developerProfile.findUnique({
      where: { userId },
    });

    if (!profile) {
      throw new NotFoundException("Profile not found");
    }

    const updated = await this.prisma.developerProfile.update({
      where: { userId },
      data: { targetRoles },
    });

    this.logger.log(`Target roles updated for user ${userId}`);

    // Re-index in Typesense
    await this.indexProfile(userId, updated);

    return updated;
  }

  private async indexProfile(userId: string, profile: any) {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
      });

      if (!user) return;

      await this.typesense.indexUser({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        bio: user.bio,
        location: user.location,
        skills: profile.skills || [],
        languages: profile.languages || [],
        title: profile.title,
        experience: profile.experience,
        availability: profile.availability,
        githubUsername: user.githubUsername,
        targetRoles: profile.targetRoles || [],
        githubScore: profile.githubScore || 0,
        leetcodeUsername: profile.leetcodeUsername,
        leetcodeScore: profile.leetcodeScore || 0,
        hireabilityScore: profile.hireabilityScore || 0,
        combinedScore: profile.combinedScore || 0,
        isPremium: profile.isPremium || false,
        createdAt: user.createdAt,
      });

      this.logger.debug(`Profile indexed in Typesense for user ${userId}`);
    } catch (error) {
      this.logger.error(`Failed to index profile for user ${userId}`, error);
      // Don't throw - indexing failure shouldn't break the request
    }
  }
}
