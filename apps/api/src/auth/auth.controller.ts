import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  HttpCode,
  HttpStatus,
  UseGuards,
  Request,
  Res,
  Logger,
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
import { LoginDto, SignupDto, RefreshTokenDto, AuthResponseDto } from "./dto";
import {
  ConnectPlatformsDto,
  OnboardingStatusDto,
} from "./dto/connect-platforms.dto";
import { Public } from "./decorators/public.decorator";
import { JwtAuthGuard } from "./guards/jwt-auth.guard";
import { GoogleAuthGuard } from "./guards/google-auth.guard";
import { GithubAuthGuard } from "./guards/github-auth.guard";

@ApiTags("auth")
@Controller("auth")
export class AuthController {
  private readonly logger = new Logger(AuthController.name);
  private readonly frontendUrl: string;

  constructor(
    private readonly authService: AuthService,
    private readonly emailVerificationService: EmailVerificationService,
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

  private buildErrorUrl(error: string, message: string): string {
    return `${this.frontendUrl}/auth-callback?error=${error}&message=${encodeURIComponent(message)}`;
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
      const authResponse = await this.authService.googleLogin(req.user);
      return res.redirect(
        this.buildSuccessUrl(
          authResponse.accessToken,
          authResponse.refreshToken,
          authResponse.user,
        ),
      );
    } catch (error) {
      this.logger.error("Google OAuth callback error", error);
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

      const authResponse = await this.authService.githubLogin(req.user);
      return res.redirect(
        this.buildSuccessUrl(
          authResponse.accessToken,
          authResponse.refreshToken,
          authResponse.user,
        ),
      );
    } catch (error) {
      this.logger.error("GitHub OAuth callback error", error);

      const errorMessage =
        error instanceof Error ? error.message : "An unexpected error occurred";
      return res.redirect(this.buildErrorUrl("server_error", errorMessage));
    }
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } }) // 10 requests per minute
  @Get("verify-email/:token")
  @ApiOperation({ summary: "Verify email address with token" })
  @ApiResponse({
    status: 200,
    description: "Email successfully verified",
  })
  @ApiResponse({ status: 400, description: "Invalid or expired token" })
  async verifyEmail(@Param("token") token: string) {
    await this.emailVerificationService.verifyEmail(token);
    return { message: "Email verified successfully" };
  }

  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 3, ttl: 300000 } }) // 3 requests per 5 minutes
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
    await this.emailVerificationService.resendVerificationEmail(req.user.id);
    return { message: "Verification email sent" };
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
  @ApiOperation({ summary: "Trigger sync for connected platforms if data is stale" })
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
    @Body() body: { platform: "leetcode" | "github" }
  ) {
    const userId = req.user.id;
    return await this.authService.triggerPremiumUpgradeSync(userId, body.platform);
  }
}
