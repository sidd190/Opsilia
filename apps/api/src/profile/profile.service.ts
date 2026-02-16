import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
  OnModuleDestroy,
  Inject,
  forwardRef,
} from "@nestjs/common";
import { PrismaService } from "../database/prisma.service";
import { TypesenseService } from "../typesense/typesense.service";
import { RedisService } from "../redis/redis.service";
import { CreateProfileDto } from "./dto";
import { JobSeekingStatus } from "@repo/database";
import { Queue } from "bullmq";
import { SearchService } from "../search/search.service";

@Injectable()
export class ProfileService implements OnModuleDestroy {
  private readonly logger = new Logger(ProfileService.name);
  private indexQueue: Queue;
  private deleteQueue: Queue;

  constructor(
    private prisma: PrismaService,
    private typesense: TypesenseService,
    private redisService: RedisService,
    @Inject(forwardRef(() => SearchService))
    private searchService?: SearchService,
  ) {
    const redisConnection = {
      host: process.env.REDIS_HOST || "localhost",
      port: parseInt(process.env.REDIS_PORT || "6379"),
      maxRetriesPerRequest: null,
    };

    // Initialize queue for profile indexing
    this.indexQueue = new Queue("profile-index", {
      connection: redisConnection,
    });

    // Initialize queue for file deletion
    this.deleteQueue = new Queue("file-delete", {
      connection: redisConnection,
    });
  }

  async onModuleDestroy() {
    const results = await Promise.allSettled([
      this.indexQueue.close(),
      this.deleteQueue.close(),
    ]);

    results.forEach((result, index) => {
      if (result.status === "rejected") {
        const queueName = index === 0 ? "indexQueue" : "deleteQueue";
        this.logger.error(
          `Failed to close ${queueName}: ${result.reason}`,
          result.reason,
        );
      }
    });
  }

  async getMyProfile(userId: string) {
    const startTime = Date.now();
    const cacheKey = `profile:my:${userId}`;

    // Check cache
    const cached = await this.redisService.get(cacheKey);
    if (cached) {
      const duration = Date.now() - startTime;
      this.logger.log(
        `[PERF] Profile read (cache hit) completed in ${duration}ms for user ${userId}`,
      );
      return JSON.parse(cached);
    }

    this.logger.debug(`Cache miss: profile ${userId}`);

    // Fetch from database (use read replica if available)
    const dbStartTime = Date.now();
    const readClient = this.prisma.getReadReplica();
    const profile = await readClient.developerProfile.findUnique({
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

    const dbDuration = Date.now() - dbStartTime;

    if (!profile) {
      throw new NotFoundException("Profile not found");
    }

    // Cache for 5 minutes (300 seconds)
    await this.redisService.set(cacheKey, JSON.stringify(profile), 300);

    const totalDuration = Date.now() - startTime;
    this.logger.log(
      `[PERF] Profile read (cache miss) completed in ${totalDuration}ms (DB: ${dbDuration}ms) for user ${userId}`,
    );

    return profile;
  }

  async getProfile(userId: string) {
    const startTime = Date.now();
    const cacheKey = `profile:view:${userId}`;

    // Check cache
    const cached = await this.redisService.get(cacheKey);
    if (cached) {
      const duration = Date.now() - startTime;
      this.logger.log(
        `[PERF] Profile read (cache hit) completed in ${duration}ms for user ${userId}`,
      );
      return JSON.parse(cached);
    }

    this.logger.debug(`Cache miss: profile ${userId}`);

    // Fetch from database
    const dbStartTime = Date.now();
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

    const dbDuration = Date.now() - dbStartTime;

    if (!profile) {
      throw new NotFoundException("Profile not found");
    }

    // Cache for 5 minutes (300 seconds)
    await this.redisService.set(cacheKey, JSON.stringify(profile), 300);

    const totalDuration = Date.now() - startTime;
    this.logger.log(
      `[PERF] Profile read (cache miss) completed in ${totalDuration}ms (DB: ${dbDuration}ms) for user ${userId}`,
    );

    return profile;
  }

  async createOrUpdateProfile(userId: string, dto: CreateProfileDto) {
    const startTime = Date.now();

    try {
      // Fast path: Avatar-only updates don't need developer profile data
      const isAvatarOnlyUpdate =
        Object.keys(dto).length === 1 && dto.avatar !== undefined;

      // Use transaction to ensure atomicity (all or nothing)
      const result = await this.prisma.$transaction(
        async (tx) => {
          // 1. Lock user row to prevent concurrent updates (row-level locking)
          // This ensures that only one transaction can update the user at a time
          await tx.$executeRaw`
          SELECT * FROM "User" WHERE id = ${userId} FOR UPDATE
        `;

          // 2. Fetch user (optimized: skip developerProfile for avatar-only updates)
          const user = await tx.user.findUnique({
            where: { id: userId },
            select: {
              id: true,
              role: true,
              username: true,
              avatar: true,
              ...(isAvatarOnlyUpdate
                ? {}
                : {
                    developerProfile: {
                      select: {
                        id: true,
                        resume: true,
                      },
                    },
                  }),
            },
          });

          if (!user) {
            throw new NotFoundException("User not found");
          }

          if (user.role !== "DEVELOPER") {
            throw new BadRequestException("Only developers can have profiles");
          }

          // 3. Track old resume URL and avatar URL for deletion if they change
          const oldResumeUrl =
            !isAvatarOnlyUpdate && user.developerProfile
              ? user.developerProfile.resume || null
              : null;
          const newResumeUrl = dto.resumeUrl;
          const oldAvatarUrl = user.avatar || null;
          const newAvatarUrl = dto.avatar;

          // 4. Prepare update data
          const userUpdateData: any = {};
          if (dto.name !== undefined) userUpdateData.name = dto.name;
          if (dto.avatar !== undefined) userUpdateData.avatar = dto.avatar;
          if (dto.bio !== undefined) userUpdateData.bio = dto.bio;
          if (dto.location !== undefined)
            userUpdateData.location = dto.location;
          if (dto.githubUsername !== undefined)
            userUpdateData.githubUsername = dto.githubUsername;
          if (dto.leetcodeUsername !== undefined)
            userUpdateData.leetcodeUsername = dto.leetcodeUsername;
          if (dto.twitter !== undefined) userUpdateData.twitter = dto.twitter;
          if (dto.linkedin !== undefined)
            userUpdateData.linkedin = dto.linkedin;
          if (dto.social3 !== undefined) userUpdateData.social3 = dto.social3;
          if (dto.social4 !== undefined) userUpdateData.social4 = dto.social4;
          if (dto.pronouns !== undefined)
            userUpdateData.pronouns = dto.pronouns;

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
          if (dto.resumeUrl !== undefined)
            profileUpdateData.resume = dto.resumeUrl;

          // 5. Lock developer profile row if it exists and we're updating it
          // Skip for avatar-only updates
          if (!isAvatarOnlyUpdate && user.developerProfile) {
            await tx.$executeRaw`
            SELECT * FROM "DeveloperProfile" WHERE "userId" = ${userId} FOR UPDATE
          `;
          }

          // 6. Update user (if needed)
          if (Object.keys(userUpdateData).length > 0) {
            if (isAvatarOnlyUpdate) {
              // Avatar-only update: use direct update for better performance
              await tx.user.update({
                where: { id: userId },
                data: { avatar: userUpdateData.avatar },
              });
            } else {
              // Multiple fields: use standard update
              await tx.user.update({
                where: { id: userId },
                data: userUpdateData,
              });
            }
          }

          // 7. Update or create profile (if needed)
          // Skip profile operations for avatar-only updates
          let profile;
          if (isAvatarOnlyUpdate) {
            // For avatar-only, fetch minimal profile data
            profile = await tx.developerProfile.findUnique({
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
          } else if (user.developerProfile) {
            if (Object.keys(profileUpdateData).length > 0) {
              profile = await tx.developerProfile.update({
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
              // No profile updates, return existing profile with user data
              profile = await tx.developerProfile.findUnique({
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
            }
          } else {
            // Create new profile (shouldn't happen with auto-creation, but safety net)
            const jobSeekingStatus: JobSeekingStatus | undefined =
              dto.jobSeekingStatus;
            profile = await tx.developerProfile.create({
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

          // Return profile, username, and old resume URL for cache invalidation and file deletion
          return {
            profile,
            username: user.username,
            oldResumeUrl,
            oldAvatarUrl,
          };
        },
        {
          isolationLevel: "ReadCommitted", // Prevent dirty reads
          timeout: 10000, // 10 second timeout
        },
      );

      const { profile, username, oldResumeUrl, oldAvatarUrl } = result;

      const transactionDuration = Date.now() - startTime;

      // Queue deletion of old avatar if it changed and is from our storage (non-blocking, outside transaction)
      const newAvatarUrl = dto.avatar;
      if (
        oldAvatarUrl &&
        newAvatarUrl &&
        oldAvatarUrl !== newAvatarUrl &&
        (oldAvatarUrl.includes("/opsilia/avatars/") ||
          oldAvatarUrl.includes("localhost:9000") ||
          oldAvatarUrl.includes("/avatars/"))
      ) {
        this.deleteQueue
          .add(
            "delete-file",
            { url: oldAvatarUrl, userId },
            {
              attempts: 3,
              backoff: {
                type: "exponential",
                delay: 2000,
              },
              removeOnComplete: {
                age: 24 * 3600, // Keep completed jobs for 24 hours
              },
              removeOnFail: {
                age: 7 * 24 * 3600, // Keep failed jobs for 7 days for debugging
              },
            },
          )
          .catch((error) => {
            this.logger.warn(
              `Failed to queue old avatar deletion for user ${userId}: ${error.message}`,
            );
            // Don't throw - deletion failure shouldn't break profile update
          });
      }

      // Queue file deletion if resume URL changed or removed (non-blocking, outside transaction)
      // Delete if:
      // 1. Old resume exists AND new resume is different (replacement), OR
      // 2. Old resume exists AND new resume is null/empty/undefined (removal)
      const newResumeUrl = dto.resumeUrl;
      const resumeChanged =
        oldResumeUrl &&
        (newResumeUrl === undefined ||
          newResumeUrl === null ||
          newResumeUrl === "" ||
          oldResumeUrl !== newResumeUrl);

      if (resumeChanged) {
        this.deleteQueue
          .add(
            "delete-file",
            { url: oldResumeUrl },
            {
              attempts: 3,
              backoff: {
                type: "exponential",
                delay: 1000,
              },
              removeOnComplete: {
                age: 24 * 3600, // Keep completed jobs for 24 hours
              },
              removeOnFail: {
                age: 7 * 24 * 3600, // Keep failed jobs for 7 days for debugging
              },
            },
          )
          .catch((error) => {
            this.logger.error(
              `Failed to queue file deletion for ${oldResumeUrl}: ${error.message}`,
            );
            // Don't throw - deletion failure shouldn't break profile update
          });
      }

      // Queue indexing (non-blocking, outside transaction)
      // Use partial update for better performance - only update changed fields
      const changedFields: any = {};

      // Track which fields changed for Typesense partial update
      if (dto.name !== undefined) changedFields.name = dto.name || "";
      if (dto.avatar !== undefined) changedFields.avatar = dto.avatar || "";
      if (dto.bio !== undefined) changedFields.bio = dto.bio || "";
      if (dto.location !== undefined)
        changedFields.location = dto.location || "";
      if (dto.githubUsername !== undefined)
        changedFields.githubUsername = dto.githubUsername || "";
      if (dto.leetcodeUsername !== undefined)
        changedFields.leetcodeUsername = dto.leetcodeUsername || "";
      if (dto.title !== undefined) changedFields.title = dto.title || "";
      if (dto.experience !== undefined)
        changedFields.experience = dto.experience || 0;
      if (dto.skills !== undefined) changedFields.skills = dto.skills || [];
      if (dto.availability !== undefined)
        changedFields.availability = dto.availability || "";
      if (dto.targetRoles !== undefined)
        changedFields.targetRoles = dto.targetRoles || [];

      this.indexQueue
        .add(
          "index-profile",
          {
            userId,
            profileId: profile.id,
            partialUpdate: true,
            changedFields,
          },
          {
            attempts: 3,
            backoff: {
              type: "exponential",
              delay: 2000,
            },
            removeOnComplete: 10, // Keep last 10 completed jobs
            removeOnFail: 5, // Keep last 5 failed jobs
          },
        )
        .catch((error) => {
          this.logger.error(
            `Failed to queue profile index for user ${userId}: ${error.message}`,
          );
          // Don't throw - indexing failure shouldn't break profile update
        });

      // Invalidate caches (outside transaction)
      // Invalidate both profile cache keys (my and view)
      const myProfileCacheKey = `profile:my:${userId}`;
      const viewProfileCacheKey = `profile:view:${userId}`;
      this.redisService.del(myProfileCacheKey).catch((error) => {
        this.logger.error(
          `Failed to invalidate my profile cache for user ${userId}`,
          error,
        );
      });
      this.redisService.del(viewProfileCacheKey).catch((error) => {
        this.logger.error(
          `Failed to invalidate view profile cache for user ${userId}`,
          error,
        );
      });
      this.logger.debug(`Profile caches invalidated: ${userId}`);

      // Invalidate public profile cache
      if (username) {
        const publicCacheKey = `profile:public:${username.toLowerCase()}`;
        this.redisService.del(publicCacheKey).catch((error) => {
          this.logger.error(
            `Failed to invalidate public cache for user ${username}`,
            error,
          );
        });
        this.logger.debug(`Public cache invalidated: ${username}`);
      }

      // Invalidate search cache (non-blocking)
      if (this.searchService) {
        this.searchService.invalidateUserSearchCache(userId).catch((error) => {
          this.logger.error(
            `Failed to invalidate search cache for user ${userId}: ${error.message}`,
          );
        });
      }

      const totalDuration = Date.now() - startTime;
      this.logger.log(
        `[PERF] Profile update completed in ${totalDuration}ms (transaction: ${transactionDuration}ms) for user ${userId}`,
      );

      return profile;
    } catch (error: any) {
      const duration = Date.now() - startTime;
      this.logger.error(
        `[PERF] Profile update failed after ${duration}ms for user ${userId}: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  async updateTargetRoles(userId: string, targetRoles: string[]) {
    const startTime = Date.now();

    try {
      const profile = await this.prisma.developerProfile.findUnique({
        where: { userId },
      });

      if (!profile) {
        throw new NotFoundException("Profile not found");
      }

      // Get username for cache invalidation
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { username: true },
      });

      const updateStartTime = Date.now();
      const updated = await this.prisma.developerProfile.update({
        where: { userId },
        data: { targetRoles },
      });
      const updateDuration = Date.now() - updateStartTime;

      this.logger.log(`Target roles updated for user ${userId}`);

      // Queue indexing (non-blocking)
      this.indexQueue
        .add(
          "index-profile",
          { userId, profileId: updated.id },
          {
            attempts: 3,
            backoff: {
              type: "exponential",
              delay: 2000,
            },
            removeOnComplete: 10,
            removeOnFail: 5,
          },
        )
        .catch((error) => {
          this.logger.error(
            `Failed to queue profile index for user ${userId}: ${error.message}`,
          );
        });

      // Invalidate caches
      // Invalidate both profile cache keys (my and view)
      const myProfileCacheKey = `profile:my:${userId}`;
      const viewProfileCacheKey = `profile:view:${userId}`;
      this.redisService.del(myProfileCacheKey).catch((error) => {
        this.logger.error(
          `Failed to invalidate my profile cache for user ${userId}`,
          error,
        );
      });
      this.redisService.del(viewProfileCacheKey).catch((error) => {
        this.logger.error(
          `Failed to invalidate view profile cache for user ${userId}`,
          error,
        );
      });
      this.logger.debug(`Profile caches invalidated: ${userId}`);

      // Invalidate public profile cache
      if (user?.username) {
        const publicCacheKey = `profile:public:${user.username.toLowerCase()}`;
        this.redisService.del(publicCacheKey).catch((error) => {
          this.logger.error(
            `Failed to invalidate public cache for user ${user.username}`,
            error,
          );
        });
        this.logger.debug(`Public cache invalidated: ${user.username}`);
      }

      // Invalidate search cache (non-blocking)
      if (this.searchService) {
        this.searchService.invalidateUserSearchCache(userId).catch((error) => {
          this.logger.error(
            `Failed to invalidate search cache for user ${userId}: ${error.message}`,
          );
        });
      }

      const totalDuration = Date.now() - startTime;
      this.logger.log(
        `[PERF] Target roles update completed in ${totalDuration}ms (DB update: ${updateDuration}ms) for user ${userId}`,
      );

      return updated;
    } catch (error: any) {
      const duration = Date.now() - startTime;
      this.logger.error(
        `[PERF] Target roles update failed after ${duration}ms for user ${userId}: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  async getPublicProfileByUsername(username: string) {
    const cacheKey = `profile:public:${username.toLowerCase()}`;

    // Try cache first
    const cached = await this.redisService.get(cacheKey);
    if (cached) {
      this.logger.debug(`Cache hit: ${username}`);
      return JSON.parse(cached);
    }

    this.logger.debug(`Cache miss: ${username}`);

    // Query database - Optimized: Use select instead of include to reduce data transfer
    const user = await this.prisma.user.findUnique({
      where: { username: username.toLowerCase() },
      select: {
        id: true,
        username: true,
        name: true,
        avatar: true,
        bio: true,
        location: true,
        website: true,
        githubUsername: true,
        leetcodeUsername: true,
        twitter: true,
        linkedin: true,
        pronouns: true,
        developerProfile: {
          select: {
            title: true,
            experience: true,
            skills: true,
            availability: true,
            portfolioUrl: true,
            showResumePublicly: true,
            resume: true,
            showJobSeekingStatus: true,
            jobSeekingStatus: true,
            isPublicProfile: true,
            githubContributions: true, // Include contribution calendar
            githubContributionsLastSynced: true, // Include last sync time
            githubStats: true, // Include GitHub activity stats (commits, PRs, issues, reviews)
            // Leaderboard data (public, non-sensitive)
            combinedScore: true,
            githubScore: true,
            leetcodeScore: true,
            leaderboardRank: true,
            githubRank: true,
            leetcodeRank: true,
            leaderboardPercentile: true,
            githubPercentile: true,
            leetcodePercentile: true,
            // Don't select: expectedSalary, targetRoles (private fields)
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException("User not found");
    }

    // Check if profile is public
    if (user.developerProfile && !user.developerProfile.isPublicProfile) {
      throw new NotFoundException("Profile not found"); // Don't reveal existence
    }

    // Format response
    const profile = {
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
        githubContributions: user.developerProfile?.githubContributions,
        githubContributionsLastSynced:
          user.developerProfile?.githubContributionsLastSynced,
        githubStats: user.developerProfile?.githubStats, // Include GitHub activity stats
        // Leaderboard data (public, non-sensitive)
        combinedScore: user.developerProfile?.combinedScore,
        githubScore: user.developerProfile?.githubScore,
        leetcodeScore: user.developerProfile?.leetcodeScore,
        leaderboardRank: user.developerProfile?.leaderboardRank,
        githubRank: user.developerProfile?.githubRank,
        leetcodeRank: user.developerProfile?.leetcodeRank,
        leaderboardPercentile: user.developerProfile?.leaderboardPercentile,
        githubPercentile: user.developerProfile?.githubPercentile,
        leetcodePercentile: user.developerProfile?.leetcodePercentile,
        // Don't include: expectedSalary, targetRoles (private)
      },
    };

    // Cache for 5 minutes (300 seconds)
    await this.redisService.set(cacheKey, JSON.stringify(profile), 300);

    return profile;
  }

  /**
   * Queue a profile index job (public method for external services)
   */
  async queueProfileIndex(userId: string) {
    // Get profile ID first
    const profile = await this.prisma.developerProfile.findUnique({
      where: { userId },
      select: { id: true },
    });

    if (!profile) {
      this.logger.debug(
        `Skipping profile index queue for user ${userId} - no profile found`,
      );
      return;
    }

    // Queue indexing (non-blocking)
    this.indexQueue
      .add(
        "index-profile",
        { userId, profileId: profile.id },
        {
          attempts: 3,
          backoff: {
            type: "exponential",
            delay: 2000,
          },
          removeOnComplete: 10,
          removeOnFail: 5,
        },
      )
      .catch((error) => {
        this.logger.error(
          `Failed to queue profile index for user ${userId}: ${error.message}`,
        );
      });
  }

  private async indexProfile(userId: string, profile: any) {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
      });

      if (!user) return;

      // Only index users with username set (public profiles only)
      if (!user.username) {
        this.logger.debug(
          `Skipping profile index for user ${userId} - no username set`,
        );
        return;
      }

      await this.typesense.indexUser({
        id: user.id,
        name: user.name,
        username: user.username, // Opsilia username (required for public profiles)
        email: user.email,
        role: user.role,
        avatar: user.avatar || undefined,
        bio: user.bio,
        location: user.location,
        skills: profile.skills || [],
        title: profile.title,
        experience: profile.experience,
        availability: profile.availability,
        githubUsername: user.githubUsername, // Display only, NOT for search
        targetRoles: profile.targetRoles || [],
        githubScore: profile.githubScore || 0,
        leetcodeUsername: profile.leetcodeUsername,
        leetcodeScore: profile.leetcodeScore || 0,
        hireabilityScore: profile.hireabilityScore || 0,
        combinedScore: profile.combinedScore || 0,
        isPremium: profile.isPremium || false,
        createdAt: user.createdAt,
      });

      this.logger.debug(
        `Profile indexed in Typesense for user ${userId} (username: ${user.username})`,
      );
    } catch (error) {
      this.logger.error(`Failed to index profile for user ${userId}`, error);
      // Don't throw - indexing failure shouldn't break the request
    }
  }
}
