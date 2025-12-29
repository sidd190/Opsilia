import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from "@nestjs/common";
import { PrismaService } from "../database/prisma.service";
import { TypesenseService } from "../typesense/typesense.service";
import { CreateProfileDto } from "./dto";
import { JobSeekingStatus } from "@prisma/client";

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
            twitter: true,
            linkedin: true,
            social3: true,
            social4: true,
            pronouns: true,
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

    // Update user fields
    const userUpdateData: any = {};
    if (dto.name !== undefined) userUpdateData.name = dto.name;
    if (dto.avatar !== undefined) userUpdateData.avatar = dto.avatar;
    if (dto.bio !== undefined) userUpdateData.bio = dto.bio;
    if (dto.location !== undefined) userUpdateData.location = dto.location;
    if (dto.githubUsername !== undefined)
      userUpdateData.githubUsername = dto.githubUsername;
    if (dto.leetcodeUsername !== undefined)
      userUpdateData.leetcodeUsername = dto.leetcodeUsername;
    if (dto.twitter !== undefined) userUpdateData.twitter = dto.twitter;
    if (dto.linkedin !== undefined) userUpdateData.linkedin = dto.linkedin;
    if (dto.social3 !== undefined) userUpdateData.social3 = dto.social3;
    if (dto.social4 !== undefined) userUpdateData.social4 = dto.social4;
    if (dto.pronouns !== undefined) userUpdateData.pronouns = dto.pronouns;

    if (Object.keys(userUpdateData).length > 0) {
      await this.prisma.user.update({
        where: { id: userId },
        data: userUpdateData,
      });
    }

    if (user.developerProfile) {
      // Update existing profile
      const profileUpdateData: any = {};
      if (dto.title !== undefined) profileUpdateData.title = dto.title;
      if (dto.experience !== undefined)
        profileUpdateData.experience = dto.experience;
      if (dto.skills !== undefined) profileUpdateData.skills = dto.skills;
      if (dto.availability !== undefined)
        profileUpdateData.availability = dto.availability;
      if (dto.expectedSalary !== undefined)
        profileUpdateData.expectedSalary = dto.expectedSalary;
      if (dto.targetRoles !== undefined)
        profileUpdateData.targetRoles = dto.targetRoles;
      if (dto.portfolioUrl !== undefined)
        profileUpdateData.portfolioUrl = dto.portfolioUrl;
      if (dto.jobSeekingStatus !== undefined)
        profileUpdateData.jobSeekingStatus = dto.jobSeekingStatus;
      if (dto.resumeUrl !== undefined) profileUpdateData.resume = dto.resumeUrl;

      profile = await this.prisma.developerProfile.update({
        where: { userId },
        data: profileUpdateData,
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
              twitter: true,
              linkedin: true,
              social3: true,
              social4: true,
              pronouns: true,
            },
          },
        },
      });
      this.logger.log(`Profile updated for user ${userId}`);
    } else {
      // Create new profile (shouldn't happen with auto-creation, but safety net)
      // Explicitly type jobSeekingStatus to ensure type safety after Prisma schema change
      const jobSeekingStatus: JobSeekingStatus | undefined =
        dto.jobSeekingStatus;
      profile = await this.prisma.developerProfile.create({
        data: {
          userId,
          title: dto.title,
          experience: dto.experience,
          skills: dto.skills || [],
          availability: dto.availability,
          expectedSalary: dto.expectedSalary,
          targetRoles: dto.targetRoles || [],
          portfolioUrl: dto.portfolioUrl,
          jobSeekingStatus,
          resume: dto.resumeUrl,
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
              twitter: true,
              linkedin: true,
              social3: true,
              social4: true,
              pronouns: true,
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

  async getPublicProfileByUsername(username: string) {
    const user = await this.prisma.user.findUnique({
      where: { username: username.toLowerCase() },
      include: {
        developerProfile: true,
      },
    });

    if (!user) {
      throw new NotFoundException("User not found");
    }

    // Check if profile is public
    if (user.developerProfile && !user.developerProfile.isPublicProfile) {
      throw new NotFoundException("Profile not found"); // Don't reveal existence
    }

    // Return public data only
    return {
      id: user.id,
      username: user.username,
      name: user.name,
      avatar: user.avatar,
      bio: user.bio,
      location: user.location,
      website: user.website,
      githubUsername: user.githubUsername,
      leetcodeUsername: user.leetcodeUsername,
      twitter: user.twitter,
      linkedin: user.linkedin,
      pronouns: user.pronouns,
      developerProfile: {
        title: user.developerProfile?.title,
        experience: user.developerProfile?.experience,
        skills: user.developerProfile?.skills || [],
        availability: user.developerProfile?.availability,
        portfolioUrl: user.developerProfile?.portfolioUrl,
        resume: user.developerProfile?.showResumePublicly
          ? user.developerProfile?.resume
          : null,
        jobSeekingStatus: user.developerProfile?.showJobSeekingStatus
          ? user.developerProfile?.jobSeekingStatus
          : null,
        // Don't include: expectedSalary, targetRoles (private)
      },
    };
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
