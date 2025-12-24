import {
  Controller,
  Post,
  Get,
  Delete,
  Body,
  Param,
  HttpCode,
  HttpStatus,
  HttpException,
  UseGuards,
  Request,
  Res,
  Logger,
  UnauthorizedException,
} from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import { AuthService } from "./auth.service";
import { EmailVerificationService } from "./services/email-verification.service";
import {
  LoginDto,
  SignupDto,
  RefreshTokenDto,
  AuthResponseDto,
  MergeAccountDto,
  MergeStatusResponseDto,
  ChangeEmailDto,
} from "./dto";
import {
  ConnectPlatformsDto,
  OnboardingStatusDto,
} from "./dto/connect-platforms.dto";
import { Public } from "./decorators/public.decorator";
import { JwtAuthGuard } from "./guards/jwt-auth.guard";
import { GoogleAuthGuard } from "./guards/google-auth.guard";
import { GithubAuthGuard } from "./guards/github-auth.guard";
import { MergeRequiredException } from "./exceptions/merge-required.exception";
import { AuditService } from "../common/services/audit.service";
import { MergeRateLimitGuard } from "./guards/merge-rate-limit.guard";
import { EmailVerificationRateLimitGuard } from "./guards/email-verification-rate-limit.guard";
import { MergeAction } from "@prisma/client";
import { AccountMergeService } from "./services/account-merge.service";
import { MergeTokenService } from "./services/merge-token.service";
import { PrismaService } from "../database/prisma.service";
import { BadRequestException } from "@nestjs/common";
import { EmailService } from "../common/services/email.service";

@ApiTags("auth")
@Controller("auth")
export class AuthController {
  private readonly logger = new Logger(AuthController.name);
  private readonly frontendUrl: string;

  constructor(
    private readonly authService: AuthService,
    private readonly emailVerificationService: EmailVerificationService,
    private readonly auditService: AuditService,
    private readonly mergeRateLimitGuard: MergeRateLimitGuard,
    private readonly accountMergeService: AccountMergeService,
    private readonly mergeTokenService: MergeTokenService,
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
  ) {
    this.frontendUrl = process.env.FRONTEND_URL || "http://localhost:3000";
  }

  private buildSuccessUrl(
    accessToken: string,
    refreshToken: string,
    user: unknown,
  ): string {
    return `${this.frontendUrl}/auth-callback?accessToken=${accessToken}&refreshToken=${refreshToken}&user=${encodeURIComponent(JSON.stringify(user))}`;
  }

  private buildErrorUrl(
    error: string,
    message: string,
    mergeToken?: string,
  ): string {
    let url = `${this.frontendUrl}/auth-callback?error=${error}&message=${encodeURIComponent(message)}`;
    if (mergeToken) {
      url += `&mergeToken=${encodeURIComponent(mergeToken)}`;
    }
    return url;
  }

  /**
   * Extract IP address from request
   */
  private extractIpAddress(req: any): string {
    // Check for forwarded IP (from proxy/load balancer)
    const forwarded = req.headers["x-forwarded-for"];
    if (forwarded) {
      const ips = Array.isArray(forwarded) ? forwarded[0] : forwarded;
      return ips.split(",")[0].trim();
    }

    // Check for real IP header
    const realIp = req.headers["x-real-ip"];
    if (realIp && typeof realIp === "string") {
      return realIp;
    }

    // Fallback to socket remote address
    return req.ip || req.socket.remoteAddress || "unknown";
  }

  @Public()
  @Post("signup")
  @Throttle({ default: { limit: 5, ttl: 60000 } }) // 5 requests per minute
  @ApiOperation({ summary: "Register a new user" })
  @ApiResponse({
    status: 201,
    description: "User successfully registered",
    type: AuthResponseDto,
  })
  @ApiResponse({ status: 409, description: "User already exists" })
  async signup(@Body() signupDto: SignupDto): Promise<AuthResponseDto> {
    this.logger.log(`Signup attempt`);
    const result = await this.authService.signup(signupDto);
    this.logger.log(`Signup successful for user: ${result.user.id}`);
    return result;
  }

  @Public()
  @Post("login")
  @Throttle({ default: { limit: 10, ttl: 60000 } }) // 10 requests per minute
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Login user" })
  @ApiResponse({
    status: 200,
    description: "User successfully logged in",
    type: AuthResponseDto,
  })
  @ApiResponse({ status: 401, description: "Invalid credentials" })
  async login(@Body() loginDto: LoginDto): Promise<AuthResponseDto> {
    this.logger.log(`Login attempt`);
    const result = await this.authService.login(loginDto);
    this.logger.log(`Login successful for user: ${result.user.id}`);
    return result;
  }

  @Public()
  @Post("refresh")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Refresh access token" })
  @ApiResponse({
    status: 200,
    description: "Token successfully refreshed",
    type: AuthResponseDto,
  })
  @ApiResponse({ status: 401, description: "Invalid refresh token" })
  async refresh(
    @Body() refreshTokenDto: RefreshTokenDto,
  ): Promise<AuthResponseDto> {
    return this.authService.refreshToken(refreshTokenDto.refreshToken);
  }

  @Post("logout")
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Logout user" })
  @ApiResponse({ status: 204, description: "User successfully logged out" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  async logout(@Request() req): Promise<void> {
    await this.authService.logout(req.user.id);
  }

  @Get("me")
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Get current user" })
  @ApiResponse({ status: 200, description: "Current user data" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  async getCurrentUser(@Request() req) {
    return this.authService.getCurrentUser(req.user.id);
  }

  @Public()
  @Get("google")
  @UseGuards(GoogleAuthGuard)
  @ApiOperation({ summary: "Initiate Google OAuth login" })
  async googleAuth() {}

  @Public()
  @Get("google/callback")
  @UseGuards(GoogleAuthGuard)
  @ApiOperation({ summary: "Google OAuth callback" })
  async googleAuthCallback(@Request() req, @Res() res) {
    try {
      const ipAddress = this.extractIpAddress(req);
      const authResponse = await this.authService.googleLogin(
        req.user,
        ipAddress,
      );
      return res.redirect(
        this.buildSuccessUrl(
          authResponse.accessToken,
          authResponse.refreshToken,
          authResponse.user,
        ),
      );
    } catch (error) {
      this.logger.error("Google OAuth callback error", error);

      // Handle email verification failure
      if (
        error instanceof HttpException &&
        error.getStatus() === HttpStatus.UNAUTHORIZED
      ) {
        const errorResponse = error.getResponse() as any;
        return res.redirect(
          this.buildErrorUrl(
            "email_verification_required",
            errorResponse.message ||
              "Email verification required before merging accounts.",
          ),
        );
      }

      // Handle merge requirement specifically
      if (error instanceof MergeRequiredException) {
        const ipAddress = this.extractIpAddress(req);
        const userAgent = req.headers["user-agent"] || "unknown";
        const email = req.user?.email || null;

        // Check rate limits before logging merge attempt
        try {
          await this.mergeRateLimitGuard.checkRateLimit(email, ipAddress);
        } catch (rateLimitError) {
          // Rate limit exceeded - redirect with rate limit error
          if (rateLimitError instanceof HttpException) {
            const errorResponse = rateLimitError.getResponse() as any;
            return res.redirect(
              this.buildErrorUrl(
                "rate_limit_exceeded",
                errorResponse.message ||
                  "Too many merge attempts. Please try again later.",
              ),
            );
          }
          throw rateLimitError;
        }

        this.logger.warn(
          `Merge required for Google OAuth: existing account ${error.existingAccountId}, ` +
            `existing providers: ${error.existingProviders.join(", ")}, IP: ${ipAddress}`,
        );

        // Log merge attempt with full details for security auditing
        await this.auditService.logAccountMerge(MergeAction.MERGE_ATTEMPT, {
          existingAccountId: error.existingAccountId,
          newProvider: error.newProvider,
          existingProviders: error.existingProviders,
          ipAddress,
          userAgent,
          mergeToken: error.mergeToken,
        });

        // Increment rate limit counters after logging
        await this.mergeRateLimitGuard.incrementRateLimit(email, ipAddress);

        return res.redirect(
          this.buildErrorUrl(
            "merge_required",
            `An account with this email already exists. It's connected to: ${error.existingProviders.join(", ")}. Account merging is required.`,
            error.mergeToken,
          ),
        );
      }

      const errorMessage =
        error instanceof Error ? error.message : "An unexpected error occurred";
      return res.redirect(this.buildErrorUrl("server_error", errorMessage));
    }
  }

  @Public()
  @Get("github")
  @UseGuards(GithubAuthGuard)
  @ApiOperation({ summary: "Initiate GitHub OAuth login" })
  async githubAuth() {}

  @Public()
  @Get("github/callback")
  @UseGuards(GithubAuthGuard)
  @ApiOperation({ summary: "GitHub OAuth callback" })
  @ApiResponse({
    status: 302,
    description: "Redirect to frontend with tokens",
  })
  @ApiResponse({
    status: 400,
    description: "Invalid OAuth code or user cancellation",
  })
  @ApiResponse({ status: 401, description: "GitHub authentication failed" })
  async githubAuthCallback(@Request() req, @Res() res) {
    try {
      const error = req.query.error;
      const errorDescription = req.query.error_description;

      if (error) {
        this.logger.warn(`GitHub OAuth error: ${error} - ${errorDescription}`);

        if (error === "access_denied") {
          return res.redirect(
            this.buildErrorUrl(
              "access_denied",
              "GitHub authentication was cancelled",
            ),
          );
        }

        return res.redirect(
          this.buildErrorUrl(
            "oauth_error",
            errorDescription || "GitHub authentication failed",
          ),
        );
      }

      if (!req.user) {
        this.logger.error("GitHub OAuth callback: No user data received");
        return res.redirect(
          this.buildErrorUrl(
            "no_user",
            "GitHub authentication failed: No user data received",
          ),
        );
      }

      const ipAddress = this.extractIpAddress(req);
      const authResponse = await this.authService.githubLogin(
        req.user,
        ipAddress,
      );
      return res.redirect(
        this.buildSuccessUrl(
          authResponse.accessToken,
          authResponse.refreshToken,
          authResponse.user,
        ),
      );
    } catch (error) {
      this.logger.error("GitHub OAuth callback error", error);

      // Handle email verification failure
      if (
        error instanceof HttpException &&
        error.getStatus() === HttpStatus.UNAUTHORIZED
      ) {
        const errorResponse = error.getResponse() as any;
        return res.redirect(
          this.buildErrorUrl(
            "email_verification_required",
            errorResponse.message ||
              "Email verification required before merging accounts.",
          ),
        );
      }

      // Handle merge requirement specifically
      if (error instanceof MergeRequiredException) {
        const ipAddress = this.extractIpAddress(req);
        const userAgent = req.headers["user-agent"] || "unknown";
        const email = req.user?.email || null;

        // Check rate limits before logging merge attempt
        try {
          await this.mergeRateLimitGuard.checkRateLimit(email, ipAddress);
        } catch (rateLimitError) {
          // Rate limit exceeded - redirect with rate limit error
          if (rateLimitError instanceof HttpException) {
            const errorResponse = rateLimitError.getResponse() as any;
            return res.redirect(
              this.buildErrorUrl(
                "rate_limit_exceeded",
                errorResponse.message ||
                  "Too many merge attempts. Please try again later.",
              ),
            );
          }
          throw rateLimitError;
        }

        this.logger.warn(
          `Merge required for GitHub OAuth: existing account ${error.existingAccountId}, ` +
            `existing providers: ${error.existingProviders.join(", ")}, IP: ${ipAddress}`,
        );

        // Log merge attempt with full details for security auditing
        await this.auditService.logAccountMerge(MergeAction.MERGE_ATTEMPT, {
          existingAccountId: error.existingAccountId,
          newProvider: error.newProvider,
          existingProviders: error.existingProviders,
          ipAddress,
          userAgent,
          mergeToken: error.mergeToken,
        });

        // Increment rate limit counters after logging
        await this.mergeRateLimitGuard.incrementRateLimit(email, ipAddress);

        return res.redirect(
          this.buildErrorUrl(
            "merge_required",
            `An account with this email already exists. It's connected to: ${error.existingProviders.join(", ")}. Account merging is required.`,
            error.mergeToken,
          ),
        );
      }

      const errorMessage =
        error instanceof Error ? error.message : "An unexpected error occurred";
      return res.redirect(this.buildErrorUrl("server_error", errorMessage));
    }
  }

  @Public()
  @UseGuards(EmailVerificationRateLimitGuard)
  @Throttle({ default: { limit: 10, ttl: 60000 } }) // 10 requests per minute (global safety net)
  @Get("verify-email/:token")
  @ApiOperation({ summary: "Verify email address with token" })
  @ApiResponse({
    status: 200,
    description: "Email successfully verified",
  })
  @ApiResponse({ status: 400, description: "Invalid or expired token" })
  @ApiResponse({
    status: 401,
    description: "IP mismatch (if IP binding enabled)",
  })
  async verifyEmail(
    @Param("token") token: string,
    @Request() request: Request,
  ) {
    const ipAddress = this.extractIpAddress(request);
    await this.emailVerificationService.verifyEmail(token, ipAddress);
    return { message: "Email verified successfully" };
  }

  @UseGuards(JwtAuthGuard)
  @UseGuards(EmailVerificationRateLimitGuard)
  @Throttle({ default: { limit: 3, ttl: 300000 } }) // 3 requests per 5 minutes (global safety net)
  @Post("resend-verification")
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Resend verification email" })
  @ApiResponse({
    status: 200,
    description: "Verification email sent",
  })
  @ApiResponse({ status: 400, description: "Email already verified" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  async resendVerificationEmail(@Request() req) {
    const ipAddress = this.extractIpAddress(req);
    await this.emailVerificationService.resendVerificationEmail(
      req.user.id,
      ipAddress,
    );
    return { message: "Verification email sent" };
  }

  @UseGuards(JwtAuthGuard)
  @Get("verification-status")
  @ApiBearerAuth()
  @ApiOperation({ summary: "Get email verification status" })
  @ApiResponse({
    status: 200,
    description: "Verification status retrieved",
    schema: {
      type: "object",
      properties: {
        emailVerified: { type: "boolean" },
        email: { type: "string" },
        canResend: { type: "boolean" },
      },
    },
  })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  async getVerificationStatus(@Request() req) {
    const user = await this.authService.getCurrentUser(req.user.id);
    return {
      emailVerified: user.emailVerified,
      email: user.email,
      canResend: !user.emailVerified, // Can resend if not verified
    };
  }

  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 2, ttl: 3600000 } }) // 2 requests per hour
  @Post("change-email")
  @ApiBearerAuth()
  @ApiOperation({ summary: "Initiate email change process" })
  @ApiResponse({
    status: 200,
    description: "Email change verification sent to new address",
    schema: {
      type: "object",
      properties: {
        token: { type: "string" },
        message: { type: "string" },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: "Invalid email or email already exists",
  })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 429, description: "Too many requests" })
  async initiateEmailChange(
    @Body() dto: ChangeEmailDto,
    @Request() req,
  ): Promise<{ token: string; message: string }> {
    const userId = req.user.id;
    const { token } = await this.emailVerificationService.initiateEmailChange(
      userId,
      dto.newEmail,
    );
    return {
      token,
      message: "Verification email sent to new address",
    };
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } }) // 5 requests per minute
  @Post("confirm-email-change/:token")
  @ApiOperation({ summary: "Confirm email change with token" })
  @ApiResponse({
    status: 200,
    description: "Email changed successfully",
    schema: {
      type: "object",
      properties: {
        message: { type: "string" },
      },
    },
  })
  @ApiResponse({ status: 400, description: "Invalid or expired token" })
  @ApiResponse({ status: 404, description: "User not found" })
  async confirmEmailChange(
    @Param("token") token: string,
  ): Promise<{ message: string }> {
    await this.emailVerificationService.confirmEmailChange(token);
    return { message: "Email changed successfully" };
  }

  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 5, ttl: 300000 } }) // 5 requests per 5 minutes
  @Post("connect-platforms")
  @ApiBearerAuth()
  @ApiOperation({
    summary: "Connect GitHub/LeetCode platforms to user account",
  })
  @ApiResponse({
    status: 200,
    description: "Platforms connected successfully",
  })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 429, description: "Too many requests" })
  async connectPlatforms(
    @Request() req,
    @Body() connectPlatformsDto: ConnectPlatformsDto,
  ) {
    const userId = req.user.id;
    return await this.authService.connectPlatforms(userId, connectPlatformsDto);
  }

  @UseGuards(JwtAuthGuard)
  @Get("onboarding-status")
  @ApiBearerAuth()
  @ApiOperation({
    summary: "Get current user's onboarding status and recommendations",
  })
  @ApiResponse({
    status: 200,
    description: "Onboarding status retrieved successfully",
    type: OnboardingStatusDto,
  })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  async getOnboardingStatus(@Request() req) {
    const userId = req.user.id;
    return await this.authService.getOnboardingStatus(userId);
  }

  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 3, ttl: 600000 } }) // 3 requests per 10 minutes
  @Post("trigger-sync")
  @ApiBearerAuth()
  @ApiOperation({
    summary: "Trigger sync for connected platforms if data is stale",
  })
  @ApiResponse({
    status: 200,
    description: "Sync triggered successfully",
  })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 429, description: "Too many requests" })
  async triggerSync(@Request() req) {
    const userId = req.user.id;
    return await this.authService.triggerUserSync(userId);
  }

  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 2, ttl: 300000 } }) // 2 requests per 5 minutes
  @Post("trigger-premium-upgrade-sync")
  @ApiBearerAuth()
  @ApiOperation({ summary: "Trigger detailed sync after premium upgrade" })
  @ApiResponse({
    status: 200,
    description: "Premium upgrade sync triggered successfully",
  })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 429, description: "Too many requests" })
  async triggerPremiumUpgradeSync(
    @Request() req,
    @Body() body: { platform: "leetcode" | "github" },
  ) {
    const userId = req.user.id;
    return await this.authService.triggerPremiumUpgradeSync(
      userId,
      body.platform,
    );
  }

  @Public()
  @Post("merge-account")
  @UseGuards(MergeRateLimitGuard)
  @Throttle({ default: { limit: 5, ttl: 3600000 } }) // 5 per hour
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Merge OAuth account with existing account" })
  @ApiResponse({
    status: 200,
    description: "Account merged successfully",
    type: AuthResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: "Merge not confirmed or invalid request",
  })
  @ApiResponse({
    status: 401,
    description: "Invalid or expired merge token, or email not verified",
  })
  @ApiResponse({
    status: 404,
    description: "Existing account not found",
  })
  @ApiResponse({
    status: 429,
    description: "Too many merge attempts",
  })
  async mergeAccount(
    @Body() dto: MergeAccountDto,
    @Request() request: Request,
  ): Promise<AuthResponseDto> {
    const ipAddress = this.extractIpAddress(request);
    const userAgent = request.headers["user-agent"] || "unknown";

    if (!dto.confirmed) {
      throw new BadRequestException("Merge must be confirmed by user");
    }

    try {
      const mergedUser = await this.accountMergeService.mergeAccounts(
        dto.mergeToken,
        dto.confirmed,
        ipAddress,
        userAgent,
      );

      // Generate new tokens for merged account
      return await this.authService.buildAuthResponse(mergedUser);
    } catch (error) {
      this.logger.error(
        `Account merge failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      throw error;
    }
  }

  @Public()
  @Get("merge-status/:token")
  @Throttle({ default: { limit: 10, ttl: 60000 } }) // 10 per minute
  @ApiOperation({ summary: "Get merge status for a merge token" })
  @ApiResponse({
    status: 200,
    description: "Merge status retrieved",
    type: MergeStatusResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: "Invalid token format",
  })
  async getMergeStatus(
    @Param("token") token: string,
    @Request() request: Request,
  ): Promise<MergeStatusResponseDto> {
    const ipAddress = this.extractIpAddress(request);

    try {
      const tokenData = await this.mergeTokenService.verifyMergeToken(
        token,
        ipAddress,
      );

      if (!tokenData) {
        return { valid: false };
      }

      const existingUser = await this.prisma.user.findUnique({
        where: { id: tokenData.existingUserId },
        select: {
          id: true,
          email: true,
          name: true,
          createdAt: true,
          googleId: true,
          githubId: true,
          password: true,
        },
      });

      if (!existingUser) {
        return { valid: false };
      }

      return {
        valid: true,
        existingAccount: {
          email: existingUser.email,
          providers: this.getLinkedProviders(existingUser),
          createdAt: existingUser.createdAt,
        },
        newProvider: tokenData.newProvider,
      };
    } catch (error) {
      // Token verification failed (invalid, expired, or IP mismatch)
      this.logger.debug(
        `Merge status check failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      return { valid: false };
    }
  }

  @Delete("unlink-provider/:provider")
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Unlink an OAuth provider from user account" })
  @ApiResponse({
    status: 200,
    description: "Provider unlinked successfully",
  })
  @ApiResponse({
    status: 400,
    description:
      "Cannot unlink: At least one authentication method must remain",
  })
  @ApiResponse({
    status: 401,
    description: "Unauthorized",
  })
  @ApiResponse({
    status: 409,
    description: "Provider is not linked to this account",
  })
  async unlinkProvider(
    @Param("provider") provider: "google" | "github",
    @Request() request: Request,
  ): Promise<{ message: string }> {
    const user = (request as any).user;
    if (!user || !user.id) {
      throw new UnauthorizedException("User not authenticated");
    }

    // Validate provider parameter
    if (provider !== "google" && provider !== "github") {
      throw new BadRequestException(
        "Invalid provider. Must be 'google' or 'github'",
      );
    }

    const ipAddress = this.extractIpAddress(request);
    const userAgent = request.headers["user-agent"] || "unknown";

    try {
      await this.authService.unlinkProvider(
        user.id,
        provider,
        ipAddress,
        userAgent,
      );

      // Send notification email (non-blocking)
      const userData = await this.prisma.user.findUnique({
        where: { id: user.id },
        select: { email: true, name: true },
      });

      if (userData) {
        this.emailService
          .sendUnlinkNotification(
            userData.email,
            userData.name || "User",
            provider,
          )
          .catch((error) => {
            this.logger.error(
              `Failed to send unlink notification email to ${userData.email}: ${error instanceof Error ? error.message : String(error)}`,
            );
          });
      }

      return {
        message: `${provider === "google" ? "Google" : "GitHub"} account unlinked successfully`,
      };
    } catch (error) {
      this.logger.error(
        `Failed to unlink provider ${provider} for user ${user.id}: ${error instanceof Error ? error.message : String(error)}`,
      );
      throw error;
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
}
