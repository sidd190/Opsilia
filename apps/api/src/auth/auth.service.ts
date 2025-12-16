import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  Logger,
} from "@nestjs/common";
import { PrismaService } from "../database/prisma.service";
import { LoginDto, SignupDto, AuthResponseDto } from "./dto";
import { GoogleUser, GithubUser } from "./interfaces/oauth-user.interface";
import { JwtService } from "./services/jwt.service";
import { PasswordService } from "./services/password.service";
import { AccountLockoutService } from "./services/account-lockout.service";
import { EmailVerificationService } from "./services/email-verification.service";
import { GitHubTokenService } from "../github/services/github-token.service";
import { SyncService } from "../sync/sync.service";
import {
  DEFAULT_USER_SELECT,
  DEFAULT_DEVELOPER_PROFILE_DATA,
} from "./constants/auth.constants";

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private passwordService: PasswordService,
    private accountLockoutService: AccountLockoutService,
    private emailVerificationService: EmailVerificationService,
    private githubTokenService: GitHubTokenService,
    private syncService: SyncService,
  ) {}

  async signup(signupDto: SignupDto): Promise<AuthResponseDto> {
    const { email, password, name, role } = signupDto;

    const existingUser = await this.prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw new ConflictException("User with this email already exists");
    }

    const hashedPassword = await this.passwordService.hashPassword(password);

    const user = await this.prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        name,
        role,
        // Auto-create profile based on role
        ...(role === "DEVELOPER" && {
          developerProfile: {
            create: {
              ...DEFAULT_DEVELOPER_PROFILE_DATA,
              githubDataSource: "none",
            },
          },
        }),
        ...(role === "EMPLOYER" && {
          employerProfile: {
            create: {
              company: {
                create: {
                  name: "My Company", // Placeholder
                  slug: `company-${Date.now()}`,
                },
              },
            },
          },
        }),
      },
      select: DEFAULT_USER_SELECT,
    });

    this.logger.log(`User created with ${role} profile: ${user.id}`);

    // Send verification email (non-blocking)
    this.emailVerificationService
      .sendVerificationEmail(user.id)
      .catch((error) => {
        this.logger.error(
          `Failed to send verification email: ${error.message}`,
        );
      });

    return this.buildAuthResponse(user);
  }

  async login(loginDto: LoginDto): Promise<AuthResponseDto> {
    const { email, password } = loginDto;

    // Check if account is locked
    await this.accountLockoutService.checkAccountLock(email);

    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      this.logger.warn(`Login failed: User not found`);
      await this.accountLockoutService.recordFailedAttempt(email);
      throw new UnauthorizedException("Invalid credentials");
    }

    const isPasswordValid = await this.passwordService.comparePassword(
      password,
      user.password || "",
    );

    if (!isPasswordValid) {
      this.logger.warn(`Login failed: Invalid password for user ${user.id}`);
      await this.accountLockoutService.recordFailedAttempt(email);
      throw new UnauthorizedException("Invalid credentials");
    }

    // Reset failed attempts on successful login
    await this.accountLockoutService.resetFailedAttempts(email);

    return this.buildAuthResponse(user);
  }

  async refreshToken(refreshToken: string): Promise<AuthResponseDto> {
    const payload = await this.jwtService.validateRefreshToken(refreshToken);

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: DEFAULT_USER_SELECT,
    });

    if (!user) {
      throw new UnauthorizedException("User not found");
    }

    // Revoke old refresh token and generate new pair (token rotation)
    await this.jwtService.revokeRefreshToken(user.id);
    return this.buildAuthResponse(user);
  }

  async logout(userId: string): Promise<void> {
    await this.jwtService.revokeRefreshToken(userId);
  }

  async getCurrentUser(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: DEFAULT_USER_SELECT,
    });

    if (!user) {
      throw new UnauthorizedException("User not found");
    }

    return user;
  }

  async googleLogin(googleUser: GoogleUser): Promise<AuthResponseDto> {
    const { email, name, googleId, picture } = googleUser;

    const user = await this.findOrCreateOAuthUser(
      email,
      name,
      { googleId, picture },
      "google",
    );

    await this.ensureDeveloperProfile(user.id, user.role, "none");

    return this.buildAuthResponse(user);
  }

  async githubLogin(githubUser: GithubUser): Promise<AuthResponseDto> {
    const { email, name, githubId, githubUsername, avatar, githubToken } =
      githubUser;

    const user = await this.findOrCreateOAuthUser(
      email,
      name,
      { githubId, githubUsername, avatar },
      "github",
    );

    await this.ensureDeveloperProfile(user.id, user.role, "oauth");
    await this.githubTokenService.storeToken(user.id, githubToken);

    // Store sync trigger data in Redis for the sync service to pick up
    if (githubUsername) {
      this.triggerAutoSync(user.id, githubUsername, githubToken).catch(
        (error) => {
          this.logger.error(
            `Auto-sync setup failed for user ${user.id}:`,
            error.message,
          );
        },
      );
    }

    return this.buildAuthResponse(user);
  }

  private async triggerAutoSync(
    userId: string,
    githubUsername: string,
    githubToken: string,
  ): Promise<void> {
    try {
      // Store auto-sync flag in user record for the sync service to pick up
      await this.prisma.user.update({
        where: { id: userId },
        data: {
          // Use a JSON field or create a separate table for this
          // For now, we'll use a simple approach
          githubUsername,
          githubToken,
        },
      });

      // Set a flag that this user needs immediate sync
      await this.prisma.developerProfile.update({
        where: { userId },
        data: {
          githubDataSource: "oauth",
          // We can add a needsSync flag to the schema later
        },
      });

      this.logger.log(
        `Auto-sync prepared for GitHub user: ${userId} (${githubUsername})`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to prepare auto-sync for user ${userId}:`,
        error,
      );
      // Don't throw - this is a background operation
    }
  }

  private async findOrCreateOAuthUser(
    email: string,
    name: string,
    oauthData: Record<string, string | undefined>,
    provider: "google" | "github",
  ): Promise<{ id: string; email: string; name: string | null; role: string }> {
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { ...DEFAULT_USER_SELECT, googleId: true, githubId: true },
    });

    if (!user) {
      const createdUser = await this.prisma.user.create({
        data: {
          email,
          name,
          password: "",
          role: "DEVELOPER",
          ...oauthData,
          developerProfile: {
            create: {
              ...DEFAULT_DEVELOPER_PROFILE_DATA,
              githubDataSource: provider === "github" ? "oauth" : "none",
            },
          },
        },
        select: DEFAULT_USER_SELECT,
      });
      this.logger.log(
        `${provider} OAuth user created with profile: ${createdUser.id}`,
      );
      return createdUser;
    }

    const needsOAuthUpdate =
      (provider === "google" && !user.googleId) ||
      (provider === "github" && !user.githubId);

    if (needsOAuthUpdate) {
      const updatedUser = await this.prisma.user.update({
        where: { id: user.id },
        data: oauthData,
        select: DEFAULT_USER_SELECT,
      });
      return updatedUser;
    }

    // Return the user with fresh data including GitHub fields
    const freshUser = await this.prisma.user.findUnique({
      where: { id: user.id },
      select: DEFAULT_USER_SELECT,
    });

    return freshUser!;
  }

  private async ensureDeveloperProfile(
    userId: string,
    role: string,
    githubDataSource: "oauth" | "none",
  ): Promise<void> {
    if (role !== "DEVELOPER") {
      return;
    }

    await this.prisma.developerProfile.upsert({
      where: { userId },
      create: {
        userId,
        ...DEFAULT_DEVELOPER_PROFILE_DATA,
        githubDataSource,
      },
      update: githubDataSource === "oauth" ? { githubDataSource: "oauth" } : {},
    });
  }

  async connectPlatforms(userId: string, connectPlatformsDto: any) {
    const {
      githubUsername,
      leetcodeUsername,
      triggerSync = true,
    } = connectPlatformsDto;

    // Validate that at least one platform is being connected
    if (!githubUsername && !leetcodeUsername) {
      throw new ConflictException(
        "At least one platform username must be provided",
      );
    }

    try {
      // Sanitize and validate usernames
      const updateData: any = {};
      if (githubUsername) {
        // Additional GitHub username validation
        if (githubUsername.length > 39) {
          throw new ConflictException("GitHub username too long");
        }
        updateData.githubUsername = githubUsername.trim().toLowerCase();
      }
      if (leetcodeUsername) {
        // Additional LeetCode username validation
        if (leetcodeUsername.length > 50) {
          throw new ConflictException("LeetCode username too long");
        }
        updateData.leetcodeUsername = leetcodeUsername.trim();
      }

      // Use transaction to ensure data consistency
      const result = await this.prisma.$transaction(async (tx) => {
        const user = await tx.user.update({
          where: { id: userId },
          data: updateData,
        });

        // Update developer profile data source
        if (githubUsername) {
          await tx.developerProfile.update({
            where: { userId },
            data: {
              githubDataSource: "username", // User provided username manually
            },
          });
        }

        return user;
      });

      this.logger.log(
        `Platforms connected for user ${userId}: GitHub=${!!githubUsername}, LeetCode=${!!leetcodeUsername}`,
      );

      // Trigger sync if requested
      let syncResult = null;
      if (triggerSync) {
        syncResult = await this.triggerUserSync(userId);
      }

      return {
        success: true,
        message: "Platforms connected successfully",
        connectedPlatforms: {
          github: !!githubUsername,
          leetcode: !!leetcodeUsername,
        },
        syncTriggered: triggerSync,
        syncResult,
      };
    } catch (error: any) {
      this.logger.error(
        `Failed to connect platforms for user ${userId}:`,
        error,
      );
      throw error;
    }
  }

  async getOnboardingStatus(userId: string) {
    try {
      // Use single query with include to avoid N+1 query
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          githubUsername: true,
          leetcodeUsername: true,
          githubId: true,
          createdAt: true,
          developerProfile: {
            select: {
              githubScore: true,
              leetcodeScore: true,
              combinedScore: true,
              githubAnalyzedAt: true,
              leetcodeAnalyzedAt: true,
            },
          },
        },
      });

      if (!user) {
        throw new UnauthorizedException("User not found");
      }

      const profile = user.developerProfile;

      if (!profile) {
        throw new Error("Developer profile not found");
      }

      // Determine onboarding step
      let step: "registration" | "platforms" | "sync" | "complete" =
        "registration";
      let progress = 25; // Base progress for registration

      const hasGitHub = !!user.githubUsername || !!user.githubId;
      const hasLeetCode = !!user.leetcodeUsername;
      const hasAnyPlatform = hasGitHub || hasLeetCode;

      if (hasAnyPlatform) {
        step = "platforms";
        progress = 50;

        const githubSynced = !!profile.githubAnalyzedAt;
        const leetcodeSynced = !!profile.leetcodeAnalyzedAt;
        const hasAnySyncedData = githubSynced || leetcodeSynced;

        if (hasAnySyncedData) {
          step = "sync";
          progress = 75;

          // Consider complete if user has meaningful data
          const meaningfulScore =
            (profile.githubScore || 0) + (profile.leetcodeScore || 0) > 50;
          if (meaningfulScore) {
            step = "complete";
            progress = 100;
          }
        }
      }

      // Generate recommendations
      const recommendations = await this.generateRecommendations(user, profile);

      return {
        step,
        progress,
        connectedPlatforms: {
          github: hasGitHub,
          leetcode: hasLeetCode,
        },
        syncStatus: {
          ...(hasGitHub && {
            github: {
              synced: !!profile.githubAnalyzedAt,
              score: profile.githubScore || 0,
              lastSynced: profile.githubAnalyzedAt,
            },
          }),
          ...(hasLeetCode && {
            leetcode: {
              synced: !!profile.leetcodeAnalyzedAt,
              score: profile.leetcodeScore || 0,
              lastSynced: profile.leetcodeAnalyzedAt,
            },
          }),
        },
        recommendations,
      };
    } catch (error: any) {
      this.logger.error(
        `Failed to get onboarding status for user ${userId}:`,
        error,
      );
      throw error;
    }
  }

  async triggerUserSync(userId: string) {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          githubUsername: true,
          githubToken: true,
          leetcodeUsername: true,
        },
      });

      if (!user) {
        throw new Error("User not found");
      }

      const syncPromises = [];

      // Trigger GitHub sync if connected
      if (user.githubUsername) {
        syncPromises.push(
          this.triggerPlatformSync(
            "github",
            userId,
            user.githubUsername,
            user.githubToken,
          ),
        );
      }

      // Trigger LeetCode sync if connected
      if (user.leetcodeUsername) {
        syncPromises.push(
          this.triggerPlatformSync("leetcode", userId, user.leetcodeUsername),
        );
      }

      if (syncPromises.length === 0) {
        return {
          success: false,
          message: "No platforms connected to sync",
        };
      }

      const results = await Promise.allSettled(syncPromises);
      const successful = results.filter((r) => r.status === "fulfilled").length;

      return {
        success: successful > 0,
        message: `Sync triggered for ${successful}/${results.length} platforms`,
        platforms: {
          github: user.githubUsername ? "triggered" : "not_connected",
          leetcode: user.leetcodeUsername ? "triggered" : "not_connected",
        },
      };
    } catch (error: any) {
      this.logger.error(`Failed to trigger sync for user ${userId}:`, error);
      throw error;
    }
  }

  private async generateRecommendations(user: any, profile: any) {
    const recommendations = [];

    // Recommend GitHub connection
    if (!user.githubUsername && !user.githubId) {
      recommendations.push({
        type: "connect-github",
        title: "Connect your GitHub account",
        description:
          "Show your coding activity and boost your developer score significantly",
        estimatedGain: 500,
        priority: "high",
      });
    }

    // Recommend LeetCode connection
    if (!user.leetcodeUsername) {
      recommendations.push({
        type: "connect-leetcode",
        title: "Add your LeetCode username",
        description:
          "Showcase your problem-solving skills and algorithmic thinking",
        estimatedGain: 200,
        priority: "medium",
      });
    }

    // Recommend sync if platforms connected but not synced
    const hasGitHub = !!user.githubUsername || !!user.githubId;
    const hasLeetCode = !!user.leetcodeUsername;
    const githubSynced = !!profile.githubAnalyzedAt;
    const leetcodeSynced = !!profile.leetcodeAnalyzedAt;

    if ((hasGitHub && !githubSynced) || (hasLeetCode && !leetcodeSynced)) {
      recommendations.push({
        type: "sync-data",
        title: "Sync your platform data",
        description: "Update your profile with the latest activity and scores",
        estimatedGain: 100,
        priority: "high",
      });
    }

    return recommendations;
  }

  private async triggerPlatformSync(
    platform: string,
    userId: string,
    username: string,
    token?: string,
  ) {
    try {
      let result;
      if (platform === "github") {
        result = await this.syncService.syncGitHub(
          userId,
          username,
          token,
          "instant",
        );
      } else if (platform === "leetcode") {
        result = await this.syncService.syncLeetCode(
          userId,
          username,
          "instant",
        );
      }

      this.logger.log(
        `Sync triggered for ${platform}: user=${userId}, username=${username}, jobId=${result?.jobId}`,
      );
      return { platform, status: "triggered", jobId: result?.jobId };
    } catch (error: any) {
      this.logger.error(
        `Failed to trigger ${platform} sync for user ${userId}:`,
        error,
      );
      return { platform, status: "failed", error: error.message };
    }
  }

  private async buildAuthResponse(user: any): Promise<AuthResponseDto> {
    const tokens = await this.jwtService.generateTokenPair(
      user.id,
      user.email,
      user.role,
    );

    return {
      ...tokens,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        avatar: user.avatar,
        bio: user.bio,
        location: user.location,
        website: user.website,
        githubId: user.githubId,
        githubUsername: user.githubUsername,
        emailVerified: user.emailVerified,
        isActive: user.isActive,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
    };
  }
}
