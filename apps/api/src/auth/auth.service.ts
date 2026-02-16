import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  NotFoundException,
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
  USER_SELECT_MINIMAL,
  USER_SELECT_PUBLIC,
  USER_SELECT_FULL,
  DEFAULT_DEVELOPER_PROFILE_DATA,
} from "./constants/auth.constants";
import { MergeRequiredException } from "./exceptions/merge-required.exception";
import { AuditService } from "../common/services/audit.service";
import { EmailVerificationCheckService } from "./services/email-verification-check.service";
import { MergeTokenService } from "./services/merge-token.service";
import { MergeAction } from "@repo/database";

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private passwordService: PasswordService,
    private accountLockoutService: AccountLockoutService,
    private emailVerificationService: EmailVerificationService,
    private emailVerificationCheckService: EmailVerificationCheckService,
    private githubTokenService: GitHubTokenService,
    private syncService: SyncService,
    private auditService: AuditService,
    private mergeTokenService: MergeTokenService,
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

    // Use public select for signup - user is creating their own account
    // Sensitive fields will be available via getCurrentUser after authentication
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
      select: USER_SELECT_PUBLIC,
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

    // Smart sync: only trigger if data is stale
    await this.triggerSmartLoginSync(user.id);

    return this.buildAuthResponse(user);
  }

  async refreshToken(refreshToken: string): Promise<AuthResponseDto> {
    const payload = await this.jwtService.validateRefreshToken(refreshToken);

    // Use public select for token refresh - buildAuthResponse doesn't use developerProfile
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: USER_SELECT_PUBLIC,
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
    // Use FULL select for authenticated user's own profile
    // This includes sensitive fields like resume, expectedSalary, scores
    // Authorization: User can only access their own data (enforced by JWT guard)
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        ...USER_SELECT_FULL,
        password: true, // Include password to check if it exists (we won't return the actual value)
      },
    });

    if (!user) {
      throw new UnauthorizedException("User not found");
    }

    // Return user with hasPassword flag (without exposing actual password)
    const { password, ...userWithoutPassword } = user;
    const result = {
      ...userWithoutPassword,
      hasPassword: !!password,
    };

    return result;
  }

  async googleLogin(
    googleUser: GoogleUser,
    ipAddress?: string,
  ): Promise<AuthResponseDto> {
    const { email, name, googleId, picture, emailVerified } = googleUser;

    const result = await this.findOrCreateOAuthUser(
      email,
      name,
      { googleId, avatar: picture }, // Map picture to avatar field
      "google",
      ipAddress || "unknown",
      emailVerified, // Pass email verification status
    );

    // Check if merge is required
    if (result.requiresMerge) {
      throw new MergeRequiredException(
        result.existingAccount!.id,
        result.existingAccount!.providers,
        result.existingAccount!.newProvider,
        result.mergeToken,
      );
    }

    const user = result.user!;
    await this.ensureDeveloperProfile(user.id, user.role, "none");

    // Smart sync: only trigger if data is stale
    await this.triggerSmartLoginSync(user.id);

    return this.buildAuthResponse(user);
  }

  async githubLogin(
    githubUser: GithubUser,
    ipAddress?: string,
  ): Promise<AuthResponseDto> {
    const {
      email,
      name,
      githubId,
      githubUsername,
      avatar,
      githubToken,
      emailVerified,
    } = githubUser;

    const result = await this.findOrCreateOAuthUser(
      email,
      name,
      { githubId, githubUsername, avatar },
      "github",
      ipAddress || "unknown",
      emailVerified, // Pass email verification status
    );

    // Check if merge is required
    if (result.requiresMerge) {
      throw new MergeRequiredException(
        result.existingAccount!.id,
        result.existingAccount!.providers,
        result.existingAccount!.newProvider,
        result.mergeToken,
      );
    }

    const user = result.user!;
    await this.ensureDeveloperProfile(user.id, user.role, "oauth");
    await this.githubTokenService.storeToken(user.id, githubToken);

    this.logger.log(
      `GitHub OAuth completed for user ${user.id}: username=${githubUsername}, hasToken=true`,
    );

    // GitHub OAuth upgrade: always trigger detailed sync for new OAuth data
    if (githubUsername) {
      this.triggerAutoSync(user.id, githubUsername).catch((error) => {
        this.logger.error(
          `OAuth upgrade sync failed for user ${user.id}:`,
          error.message,
        );
      });
    }

    // Also trigger smart sync for other platforms
    await this.triggerSmartLoginSync(user.id);

    return this.buildAuthResponse(user);
  }

  private async triggerAutoSync(
    userId: string,
    githubUsername: string,
  ): Promise<void> {
    try {
      // Update username - token is already stored encrypted via githubTokenService
      await this.prisma.user.update({
        where: { id: userId },
        data: {
          githubUsername,
        },
      });

      // Set a flag that this user needs immediate sync
      await this.prisma.developerProfile.update({
        where: { userId },
        data: {
          githubDataSource: "oauth",
        },
      });

      // Check if GitHub data is stale or never synced
      const profile = await this.prisma.developerProfile.findUnique({
        where: { userId },
        select: { githubAnalyzedAt: true },
      });

      const shouldSync = this.shouldTriggerSync(profile?.githubAnalyzedAt);

      if (shouldSync) {
        const githubToken = await this.githubTokenService.getToken(userId);
        if (githubToken) {
          // Trigger detailed GitHub sync for OAuth upgrade
          await this.triggerPlatformSync(
            "github",
            userId,
            githubUsername,
            githubToken,
          );
          this.logger.log(
            `OAuth upgrade sync triggered for GitHub user: ${userId} (${githubUsername})`,
          );
        }
      } else {
        this.logger.log(
          `GitHub data is fresh for user ${userId}, skipping OAuth upgrade sync`,
        );
      }
    } catch (error) {
      this.logger.error(
        `Failed to trigger auto-sync for user ${userId}:`,
        error,
      );
    }
  }

  /**
   * Helper method to get list of linked authentication providers for a user
   */
  private getLinkedProviders(user: {
    googleId?: string | null;
    githubId?: string | null;
    password?: string | null;
  }): string[] {
    const providers: string[] = [];
    if (user.googleId) providers.push("google");
    if (user.githubId) providers.push("github");
    if (user.password) providers.push("email");
    return providers;
  }

  private async findOrCreateOAuthUser(
    email: string,
    name: string,
    oauthData: Record<string, string | undefined>,
    provider: "google" | "github",
    ipAddress: string,
    providerEmailVerified?: boolean,
  ): Promise<{
    user: {
      id: string;
      email: string;
      name: string | null;
      role: string;
    } | null;
    requiresMerge?: boolean;
    mergeToken?: string;
    existingAccount?: {
      id: string;
      email: string;
      providers: string[];
      createdAt: Date;
      newProvider: "google" | "github";
    };
  }> {
    // Use public select for OAuth user lookup - we don't need sensitive fields yet
    // Sensitive fields will be available after successful authentication via getCurrentUser
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: {
        ...USER_SELECT_PUBLIC,
        googleId: true,
        githubId: true,
        password: true,
        createdAt: true,
      },
    });

    if (!user) {
      // New user - create account
      // Security: Only set emailVerified to true if explicitly verified by provider
      // Default to false if verification status is missing/undefined (defense in depth)
      const emailVerified = providerEmailVerified === true;

      // Use public select for OAuth user creation - sensitive fields available via getCurrentUser
      const createdUser = await this.prisma.user.create({
        data: {
          email,
          name,
          password: "",
          role: "DEVELOPER",
          emailVerified, // Set email as verified for OAuth users
          ...oauthData,
          developerProfile: {
            create: {
              ...DEFAULT_DEVELOPER_PROFILE_DATA,
              githubDataSource: provider === "github" ? "oauth" : "none",
            },
          },
        },
        select: USER_SELECT_PUBLIC,
      });
      this.logger.log(
        `${provider} OAuth user created with profile: ${createdUser.id}, emailVerified: ${emailVerified}`,
      );

      // Send verification email if user is not verified (non-blocking)
      // This ensures users can verify their email even if OAuth provider didn't confirm verification
      if (!emailVerified) {
        this.logger.log(
          `${provider} OAuth: Requiring our own email verification for ${email.substring(0, 3)}***. ` +
            `Verification email will be sent.`,
        );
        this.emailVerificationService
          .sendVerificationEmail(createdUser.id, ipAddress)
          .catch((error) => {
            this.logger.error(
              `Failed to send verification email to new ${provider} OAuth user ${createdUser.id}: ${error.message}`,
            );
          });
      } else {
        this.logger.debug(
          `${provider} OAuth: Email already verified by provider for ${email.substring(0, 3)}***`,
        );
      }

      return { user: createdUser };
    }

    // Check if OAuth provider is already linked
    const providerId = provider === "google" ? "googleId" : "githubId";
    const isProviderLinked = !!user[providerId];

    if (isProviderLinked) {
      const oldAvatar = user.avatar;
      const newAvatar = oauthData.avatar;

      const isUserUploadedAvatar =
        oldAvatar &&
        (oldAvatar.includes("/opsilia/avatars/") ||
          oldAvatar.includes("localhost:9000") ||
          oldAvatar.includes("/avatars/"));

      const isOAuthAvatar =
        oldAvatar &&
        !isUserUploadedAvatar &&
        (oldAvatar.includes("googleusercontent.com") ||
          oldAvatar.includes("github.com") ||
          oldAvatar.includes("githubusercontent.com") ||
          oldAvatar.startsWith("https://") ||
          oldAvatar.startsWith("http://"));

      if (newAvatar && !oldAvatar) {
        await this.prisma.user.update({
          where: { id: user.id },
          data: { avatar: newAvatar },
        });

        this.logger.debug(
          `Set initial avatar for user ${user.id} from ${provider} OAuth: ${newAvatar}`,
        );
      } else if (isUserUploadedAvatar && newAvatar) {
        this.logger.debug(
          `Preserving user-uploaded avatar for user ${user.id} (OAuth avatar ignored)`,
        );
      } else if (isOAuthAvatar && newAvatar) {
        this.logger.debug(
          `Preserving existing OAuth avatar for user ${user.id} (${provider} avatar ignored for consistency)`,
        );
      }

      // Use public select - sensitive fields available via getCurrentUser
      const freshUser = await this.prisma.user.findUnique({
        where: { id: user.id },
        select: USER_SELECT_PUBLIC,
      });
      return { user: freshUser! };
    }

    // Provider not linked - merge required
    const existingProviders = this.getLinkedProviders(user);

    // SECURITY: Verify email ownership before allowing merge
    // This ensures the existing account email is verified AND provider email is verified
    try {
      await this.emailVerificationCheckService.verifyEmailOwnershipWithProvider(
        user.id,
        email,
        provider,
        providerEmailVerified,
      );
    } catch (error) {
      // If email verification fails, log and re-throw
      // This prevents merge attempts with unverified emails
      this.logger.warn(
        `Email verification failed for merge attempt: User ${user.id}, ` +
          `Email: ${email}, Provider: ${provider}, Provider Verified: ${providerEmailVerified ?? "unknown"}, Error: ${error instanceof Error ? error.message : String(error)}`,
      );
      throw error; // Re-throw UnauthorizedException from verification service
    }

    // Generate merge token
    const providerData = {
      id: oauthData[providerId] || "",
      email,
      name,
      emailVerified: providerEmailVerified, // Include email verification status
    };

    const mergeToken = await this.mergeTokenService.generateMergeToken(
      user.id,
      provider,
      providerData,
      ipAddress,
    );

    // Log merge attempt (audit logging)
    // Note: IP and user agent are passed from controller, but we log here for service-level tracking
    await this.auditService.logAccountMerge(MergeAction.MERGE_ATTEMPT, {
      existingAccountId: user.id,
      newProvider: provider,
      existingProviders,
      ipAddress,
      mergeToken,
    });

    this.logger.warn(
      `Merge required: Account ${user.id} exists with email ${email} but ${provider} not linked. ` +
        `Existing providers: ${existingProviders.join(", ")}. Merge token generated.`,
    );

    return {
      user: null, // Will be set after merge
      requiresMerge: true,
      mergeToken,
      existingAccount: {
        id: user.id,
        email: user.email,
        providers: existingProviders,
        createdAt: user.createdAt,
        newProvider: provider,
      },
    };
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
        if (githubUsername.length > 39) {
          throw new ConflictException("GitHub username too long");
        }
        updateData.githubUsername = githubUsername.trim().toLowerCase();
      }
      if (leetcodeUsername) {
        if (leetcodeUsername.length > 50) {
          throw new ConflictException("LeetCode username too long");
        }
        updateData.leetcodeUsername = leetcodeUsername.trim();
      }

      // Get current sync status before updating
      const currentProfile = await this.prisma.developerProfile.findUnique({
        where: { userId },
        select: {
          githubAnalyzedAt: true,
          leetcodeAnalyzedAt: true,
        },
      });

      // Use transaction to ensure data consistency
      await this.prisma.$transaction(async (tx) => {
        const user = await tx.user.update({
          where: { id: userId },
          data: updateData,
        });

        // Update developer profile data source
        if (githubUsername) {
          await tx.developerProfile.update({
            where: { userId },
            data: {
              githubDataSource: "username",
            },
          });
        }

        return user;
      });

      this.logger.log(
        `Platforms connected for user ${userId}: GitHub=${!!githubUsername}, LeetCode=${!!leetcodeUsername}`,
      );

      // Smart sync: only trigger if requested and data is stale
      let syncResult = null;
      if (triggerSync) {
        const syncPromises = [];

        // Check if GitHub sync is needed
        if (
          githubUsername &&
          this.shouldTriggerSync(currentProfile?.githubAnalyzedAt)
        ) {
          const githubToken = await this.githubTokenService.getToken(userId);
          syncPromises.push(
            this.triggerPlatformSync(
              "github",
              userId,
              githubUsername,
              githubToken,
            ),
          );
        }

        // Check if LeetCode sync is needed
        if (
          leetcodeUsername &&
          this.shouldTriggerSync(currentProfile?.leetcodeAnalyzedAt)
        ) {
          syncPromises.push(
            this.triggerPlatformSync("leetcode", userId, leetcodeUsername),
          );
        }

        if (syncPromises.length > 0) {
          const results = await Promise.allSettled(syncPromises);
          const successful = results.filter(
            (r) => r.status === "fulfilled",
          ).length;

          syncResult = {
            triggered: successful,
            total: syncPromises.length,
            message: `${successful}/${syncPromises.length} platforms synced`,
          };
        } else {
          syncResult = {
            triggered: 0,
            total: 0,
            message: "All platform data is up to date",
          };
        }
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
          developerProfile: {
            select: {
              githubAnalyzedAt: true,
              leetcodeAnalyzedAt: true,
            },
          },
        },
      });

      if (!user) {
        throw new Error("User not found");
      }

      const syncPromises = [];

      // Trigger GitHub sync only if stale or never synced
      if (user.githubUsername) {
        const shouldSyncGitHub = this.shouldTriggerSync(
          user.developerProfile?.githubAnalyzedAt,
        );

        if (shouldSyncGitHub) {
          const githubToken = await this.githubTokenService.getToken(userId);
          syncPromises.push(
            this.triggerPlatformSync(
              "github",
              userId,
              user.githubUsername,
              githubToken,
            ),
          );
        } else {
          this.logger.log(
            `GitHub data is fresh for user ${userId}, skipping sync`,
          );
        }
      }

      // Trigger LeetCode sync only if stale or never synced
      if (user.leetcodeUsername) {
        const shouldSyncLeetCode = this.shouldTriggerSync(
          user.developerProfile?.leetcodeAnalyzedAt,
        );

        if (shouldSyncLeetCode) {
          syncPromises.push(
            this.triggerPlatformSync("leetcode", userId, user.leetcodeUsername),
          );
        } else {
          this.logger.log(
            `LeetCode data is fresh for user ${userId}, skipping sync`,
          );
        }
      }

      if (syncPromises.length === 0) {
        return {
          success: true,
          message: "All platform data is up to date",
        };
      }

      const results = await Promise.allSettled(syncPromises);
      const successful = results.filter((r) => r.status === "fulfilled").length;

      return {
        success: successful > 0,
        message: `Sync triggered for ${successful}/${results.length} stale platforms`,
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

  async triggerPremiumUpgradeSync(
    userId: string,
    platform: "leetcode" | "github",
  ) {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          githubUsername: true,
          leetcodeUsername: true,
        },
      });

      if (!user) {
        throw new Error("User not found");
      }

      let result;
      if (platform === "github" && user.githubUsername) {
        // Trigger detailed GitHub sync for OAuth upgrade
        const githubToken = await this.githubTokenService.getToken(userId);
        result = await this.triggerPlatformSync(
          "github",
          userId,
          user.githubUsername,
          githubToken,
        );

        this.logger.log(
          `GitHub premium upgrade sync triggered for user ${userId}`,
        );
      } else if (platform === "leetcode" && user.leetcodeUsername) {
        // Trigger detailed LeetCode sync for premium upgrade
        result = await this.triggerPlatformSync(
          "leetcode",
          userId,
          user.leetcodeUsername,
        );

        this.logger.log(
          `LeetCode premium upgrade sync triggered for user ${userId}`,
        );
      } else {
        return {
          success: false,
          message: `${platform} not connected for this user`,
        };
      }

      return {
        success: true,
        message: `${platform} premium upgrade sync triggered successfully`,
        jobId: result?.jobId,
      };
    } catch (error: any) {
      this.logger.error(
        `Failed to trigger premium upgrade sync for user ${userId}:`,
        error,
      );
      throw error;
    }
  }

  private async triggerSmartLoginSync(userId: string): Promise<void> {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          githubUsername: true,
          leetcodeUsername: true,
          developerProfile: {
            select: {
              githubAnalyzedAt: true,
              leetcodeAnalyzedAt: true,
            },
          },
        },
      });

      if (!user) return;

      const syncPromises = [];

      // Check GitHub sync need - only if data is stale AND user has username
      if (
        user.githubUsername &&
        this.shouldTriggerSync(user.developerProfile?.githubAnalyzedAt)
      ) {
        const githubToken = await this.githubTokenService.getToken(userId);
        syncPromises.push(
          this.triggerPlatformSync(
            "github",
            userId,
            user.githubUsername,
            githubToken,
          ),
        );
        this.logger.log(
          `Login sync triggered for GitHub user ${userId} (stale data)`,
        );
      } else if (user.githubUsername) {
        this.logger.log(
          `GitHub data is fresh for user ${userId}, skipping login sync`,
        );
      }

      // Check LeetCode sync need - only if data is stale AND user has username
      if (
        user.leetcodeUsername &&
        this.shouldTriggerSync(user.developerProfile?.leetcodeAnalyzedAt)
      ) {
        syncPromises.push(
          this.triggerPlatformSync("leetcode", userId, user.leetcodeUsername),
        );
        this.logger.log(
          `Login sync triggered for LeetCode user ${userId} (stale data)`,
        );
      } else if (user.leetcodeUsername) {
        this.logger.log(
          `LeetCode data is fresh for user ${userId}, skipping login sync`,
        );
      }

      if (syncPromises.length > 0) {
        await Promise.allSettled(syncPromises);
        this.logger.log(
          `Login sync completed for user ${userId}: ${syncPromises.length} platforms synced`,
        );
      } else {
        this.logger.log(
          `No login sync needed for user ${userId}: all data is fresh or no platforms connected`,
        );
      }
    } catch (error) {
      this.logger.error(`Smart login sync failed for user ${userId}:`, error);
    }
  }

  private shouldTriggerSync(lastSynced: Date | null): boolean {
    if (!lastSynced) {
      // Never synced - let auto-sync scheduler handle new users
      // Don't trigger on every login for users who just added usernames
      return false;
    }

    const sixHoursAgo = new Date(Date.now() - 6 * 60 * 60 * 1000);
    return lastSynced < sixHoursAgo; // Only sync if truly stale (>6 hours)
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
          "normal", // Use normal priority to respect cache
        );
      } else if (platform === "leetcode") {
        result = await this.syncService.syncLeetCode(
          userId,
          username,
          "normal", // Use normal priority to respect cache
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

  async buildAuthResponse(user: any): Promise<AuthResponseDto> {
    const tokens = await this.jwtService.generateTokenPair(
      user.id,
      user.email,
      user.role,
    );

    // Check if password exists (without exposing the actual password)
    const hasPassword = !!user.password;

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
        googleId: user.googleId,
        hasPassword, // Include boolean flag for password existence
        emailVerified: user.emailVerified,
        isActive: user.isActive,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
    };
  }

  /**
   * Unlink an OAuth provider from user account
   * Prevents unlinking if it's the only authentication method
   */
  async unlinkProvider(
    userId: string,
    provider: "google" | "github",
    ipAddress: string,
    userAgent: string,
  ): Promise<void> {
    // Get user with all auth methods
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        googleId: true,
        githubId: true,
        password: true,
        githubToken: true,
        githubUsername: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException("User not found");
    }

    // Check if provider is actually linked
    const providerIdField = provider === "google" ? "googleId" : "githubId";
    if (!user[providerIdField]) {
      throw new ConflictException(`${provider} is not linked to this account`);
    }

    // Count available auth methods
    const authMethods = this.getLinkedProviders(user);
    if (authMethods.length <= 1) {
      throw new ConflictException(
        "Cannot unlink provider: At least one authentication method must remain linked",
      );
    }

    // Perform unlink in transaction (with increased timeout for reliability)
    await this.prisma.$transaction(
      async (tx) => {
        // Unlink provider
        const updateData: any = {
          [providerIdField]: null,
        };

        // If unlinking GitHub, also clear GitHub-specific fields
        if (provider === "github") {
          updateData.githubUsername = null;
          updateData.githubToken = null;
          updateData.githubSyncedAt = null;
        }

        await tx.user.update({
          where: { id: userId },
          data: updateData,
        });
      },
      {
        timeout: 10000, // Increase timeout to 10 seconds
      },
    );

    // Log audit event AFTER transaction completes (non-blocking)
    // This prevents transaction timeouts and doesn't affect data consistency
    this.auditService
      .logAccountMerge(MergeAction.MERGE_CANCELLED, {
        existingAccountId: userId,
        newProvider: provider,
        existingProviders: authMethods.filter((p) => p !== provider),
        ipAddress,
        userAgent,
        errorMessage: `Provider ${provider} unlinked by user`,
        errorCode: "PROVIDER_UNLINKED",
        metadata: {
          action: "unlink",
          unlinkedProvider: provider,
          remainingProviders: authMethods.filter((p) => p !== provider),
        },
      })
      .catch((error) => {
        // Don't fail the unlink operation if audit logging fails
        this.logger.error(
          `Failed to log provider unlink audit for user ${userId}: ${error instanceof Error ? error.message : String(error)}`,
        );
      });

    this.logger.log(
      `Provider ${provider} unlinked from user ${userId}. Remaining methods: ${authMethods.filter((p) => p !== provider).join(", ")}`,
    );
  }
}
