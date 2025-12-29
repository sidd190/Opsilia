import {
  Injectable,
  Logger,
  BadRequestException,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PrismaService } from "../../database/prisma.service";
import { EmailService } from "../../common/services/email.service";
import { RedisService } from "../../redis/redis.service";
import { REDIS_KEYS } from "../constants/auth.constants";
import { randomBytes } from "crypto";

interface VerificationTokenData {
  userId: string;
  ipAddress?: string; // Optional IP binding
  createdAt: string;
  email: string; // Store email for invalidation tracking
}

@Injectable()
export class EmailVerificationService {
  private readonly logger = new Logger(EmailVerificationService.name);
  private readonly TOKEN_TTL_SECONDS = 24 * 60 * 60; // 24 hours
  private readonly ENABLE_IP_BINDING: boolean;

  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
    private readonly redisService: RedisService,
    private readonly configService: ConfigService,
  ) {
    // Enable IP binding via environment variable (default: false for backward compatibility)
    this.ENABLE_IP_BINDING =
      this.configService.get<string>(
        "EMAIL_VERIFICATION_IP_BINDING",
        "false",
      ) === "true";
  }

  private getTokenKey(token: string): string {
    return REDIS_KEYS.emailVerification(token);
  }

  /**
   * Generate a secure verification token with optional IP binding
   *
   * @param userId - User ID to generate token for
   * @param email - User email (for invalidation tracking)
   * @param ipAddress - Optional IP address for binding (if IP binding enabled)
   * @returns Secure verification token
   */
  async generateVerificationToken(
    userId: string,
    email: string,
    ipAddress?: string,
  ): Promise<string> {
    const token = randomBytes(32).toString("hex");
    const tokenKey = this.getTokenKey(token);

    // Prepare token data
    const tokenData: VerificationTokenData = {
      userId,
      email: email.toLowerCase().trim(),
      createdAt: new Date().toISOString(),
    };

    // Add IP binding if enabled
    if (this.ENABLE_IP_BINDING && ipAddress) {
      tokenData.ipAddress = ipAddress;
      this.logger.debug(
        `Generated IP-bound verification token for user ${userId} from IP ${ipAddress}`,
      );
    }

    // Store token data as JSON in Redis
    await this.redisService.setex(
      tokenKey,
      this.TOKEN_TTL_SECONDS,
      JSON.stringify(tokenData),
    );

    this.logger.log(
      `Generated verification token for user: ${userId} (IP binding: ${this.ENABLE_IP_BINDING})`,
    );
    return token;
  }

  /**
   * Send verification email to user
   *
   * @param userId - User ID
   * @param ipAddress - Optional IP address for token binding
   */
  async sendVerificationEmail(
    userId: string,
    ipAddress?: string,
  ): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, name: true, emailVerified: true },
    });

    if (!user) {
      throw new NotFoundException("User not found");
    }

    if (user.emailVerified) {
      throw new BadRequestException("Email is already verified");
    }

    const token = await this.generateVerificationToken(
      userId,
      user.email,
      ipAddress,
    );

    try {
      await this.emailService.sendVerificationEmail(
        user.email,
        user.name,
        token,
      );
      this.logger.log(
        `Verification email sent for user: ${userId} (IP: ${ipAddress || "none"})`,
      );
    } catch (error) {
      this.logger.error(`Failed to send verification email: ${error}`);
      throw error;
    }
  }

  /**
   * Verify email using token with IP validation (if enabled)
   *
   * @param token - Verification token
   * @param ipAddress - Optional IP address for validation
   * @throws BadRequestException if token invalid/expired
   * @throws UnauthorizedException if IP mismatch (when IP binding enabled)
   */
  async verifyEmail(token: string, ipAddress?: string): Promise<void> {
    const tokenKey = this.getTokenKey(token);
    const client = this.redisService.getClient();

    // Get and delete token (single-use)
    const tokenDataStr = await client.getdel(tokenKey);

    if (!tokenDataStr) {
      this.logger.warn(
        `Email verification failed: Invalid or expired token ${token.substring(0, 8)}...`,
      );
      throw new BadRequestException("Invalid or expired verification token");
    }

    // Parse token data
    let tokenData: VerificationTokenData;
    try {
      tokenData = JSON.parse(tokenDataStr);
    } catch (error) {
      this.logger.error(
        `Email verification failed: Invalid token data structure for ${token.substring(0, 8)}...`,
      );
      throw new BadRequestException("Invalid verification token data");
    }

    // Validate token structure
    if (!tokenData.userId || !tokenData.createdAt) {
      this.logger.error(
        `Email verification failed: Invalid token structure for ${token.substring(0, 8)}...`,
      );
      throw new BadRequestException("Invalid verification token structure");
    }

    // IP binding validation (if enabled)
    if (this.ENABLE_IP_BINDING && tokenData.ipAddress) {
      if (!ipAddress || tokenData.ipAddress !== ipAddress) {
        this.logger.warn(
          `Email verification failed: IP mismatch for user ${tokenData.userId}. ` +
            `Expected: ${tokenData.ipAddress}, Got: ${ipAddress || "none"}`,
        );
        throw new UnauthorizedException({
          code: "VERIFICATION_TOKEN_IP_MISMATCH",
          message:
            "Verification token can only be used from the original IP address",
        });
      }
      this.logger.debug(
        `IP validation passed for verification token: ${token.substring(0, 8)}...`,
      );
    }

    // Get user
    const user = await this.prisma.user.findUnique({
      where: { id: tokenData.userId },
      select: { id: true, email: true, emailVerified: true },
    });

    if (!user) {
      this.logger.warn(
        `Email verification failed: User not found ${tokenData.userId}`,
      );
      throw new NotFoundException("User not found");
    }

    // Verify email matches (security check)
    if (
      tokenData.email &&
      user.email.toLowerCase() !== tokenData.email.toLowerCase()
    ) {
      this.logger.warn(
        `Email verification failed: Email mismatch for user ${tokenData.userId}. ` +
          `Expected: ${tokenData.email}, Current: ${user.email}`,
      );
      throw new BadRequestException(
        "Verification token is invalid. User email has changed.",
      );
    }

    if (user.emailVerified) {
      this.logger.warn(
        `Email verification skipped: Already verified for user ${tokenData.userId}`,
      );
      throw new BadRequestException("Email is already verified");
    }

    // Update user email verification status
    await this.prisma.user.update({
      where: { id: tokenData.userId },
      data: { emailVerified: true },
    });

    this.logger.log(
      `Email verified successfully for user: ${tokenData.userId} (IP: ${ipAddress || "none"})`,
    );
  }

  /**
   * Resend verification email
   *
   * @param userId - User ID
   * @param ipAddress - Optional IP address for token binding
   */
  async resendVerificationEmail(
    userId: string,
    ipAddress?: string,
  ): Promise<void> {
    await this.sendVerificationEmail(userId, ipAddress);
  }

  /**
   * Validate a verification token without consuming it
   * Useful for checking token validity before showing UI
   *
   * @param token - Verification token to validate
   * @param ipAddress - Optional IP address for validation (if IP binding enabled)
   * @returns Object with validation result and userId if valid
   */
  async validateToken(
    token: string,
    ipAddress?: string,
  ): Promise<{
    valid: boolean;
    userId?: string;
    expired?: boolean;
    expiresIn?: number; // TTL in seconds
  }> {
    const tokenKey = this.getTokenKey(token);
    const client = this.redisService.getClient();

    try {
      // Check if token exists (without deleting it)
      const tokenDataStr = await client.get(tokenKey);

      if (!tokenDataStr) {
        // Check TTL to determine if expired or never existed
        const ttl = await client.ttl(tokenKey);
        return {
          valid: false,
          expired: ttl === -2, // -2 means key doesn't exist
        };
      }

      // Parse token data
      let tokenData: VerificationTokenData;
      try {
        tokenData = JSON.parse(tokenDataStr);
      } catch (error) {
        this.logger.error(
          `Error parsing token data during validation: ${error instanceof Error ? error.message : String(error)}`,
        );
        return {
          valid: false,
          expired: false,
        };
      }

      // Validate token structure
      if (!tokenData.userId || !tokenData.createdAt) {
        return {
          valid: false,
          expired: false,
        };
      }

      // IP binding validation (if enabled)
      if (this.ENABLE_IP_BINDING && tokenData.ipAddress) {
        if (!ipAddress || tokenData.ipAddress !== ipAddress) {
          this.logger.debug(
            `Token validation failed: IP mismatch for token ${token.substring(0, 8)}...`,
          );
          return {
            valid: false,
            expired: false,
          };
        }
      }

      // Get TTL for expiration tracking
      const ttl = await client.ttl(tokenKey);

      // Token exists and is valid
      return {
        valid: true,
        userId: tokenData.userId,
        expired: false,
        expiresIn: ttl > 0 ? ttl : 0,
      };
    } catch (error) {
      this.logger.error(
        `Error validating token: ${error instanceof Error ? error.message : String(error)}`,
      );
      return {
        valid: false,
        expired: false,
      };
    }
  }

  /**
   * Verify email verification status from OAuth provider
   *
   * @param email - Email address from OAuth provider
   * @param provider - OAuth provider name ('google' | 'github')
   * @param emailVerified - Email verification status from provider
   * @returns true if email is verified by provider, false otherwise
   */
  async verifyProviderEmail(
    email: string,
    provider: "google" | "github",
    emailVerified?: boolean,
  ): Promise<boolean> {
    // Security: Require explicit verification status
    // If emailVerified is undefined, we cannot assume verification
    if (emailVerified === undefined) {
      this.logger.warn(
        `Provider email verification status missing: ${provider} email verification status not provided. ` +
          `Treating as unverified for security. Email: ${email.substring(0, 3)}***`,
      );
      return false;
    }

    // If explicitly provided, use the value
    if (!emailVerified) {
      this.logger.warn(
        `Provider email verification failed: ${provider} email is not verified by provider. ` +
          `Email: ${email.substring(0, 3)}***`,
      );
      return false;
    }

    this.logger.log(
      `Provider email verified: ${provider} email is verified by provider. ` +
        `Email: ${email.substring(0, 3)}***`,
    );
    return true;
  }

  /**
   * Check if an email from an OAuth provider is verified
   * This is a convenience method that combines provider verification with system verification
   *
   * @param email - Email address to check
   * @param provider - OAuth provider name ('google' | 'github')
   * @param providerEmailVerified - Email verification status from provider
   * @returns true if email is verified both by provider and in system
   */
  async isProviderEmailVerified(
    email: string,
    provider: "google" | "github",
    providerEmailVerified?: boolean,
  ): Promise<boolean> {
    // First check provider verification
    const providerVerified = await this.verifyProviderEmail(
      email,
      provider,
      providerEmailVerified,
    );

    if (!providerVerified) {
      return false;
    }

    // Optionally check if email is verified in our system
    // For OAuth emails, we trust the provider verification
    return true;
  }

  /**
   * Get token expiration time remaining in seconds
   *
   * @param token - Verification token to check
   * @returns TTL in seconds, or 0 if token doesn't exist
   */
  async getTokenTTL(token: string): Promise<number> {
    const tokenKey = this.getTokenKey(token);

    try {
      const ttl = await this.redisService.ttl(tokenKey);
      return Math.max(0, ttl); // Return 0 if expired or doesn't exist
    } catch (error) {
      this.logger.error(
        `Failed to get token TTL: ${error instanceof Error ? error.message : String(error)}`,
      );
      return 0;
    }
  }

  /**
   * Invalidate a specific verification token
   *
   * @param token - Token to invalidate
   */
  async invalidateToken(token: string): Promise<void> {
    const tokenKey = this.getTokenKey(token);

    try {
      const deleted = await this.redisService.del(tokenKey);

      if (deleted > 0) {
        this.logger.debug(
          `Invalidated verification token: ${token.substring(0, 8)}...`,
        );
      } else {
        this.logger.warn(
          `Attempted to invalidate non-existent token: ${token.substring(0, 8)}...`,
        );
      }
    } catch (error) {
      this.logger.error(
        `Failed to invalidate token: ${error instanceof Error ? error.message : String(error)}`,
      );
      // Don't throw - invalidation failure is not critical
    }
  }

  /**
   * Invalidate all verification tokens for a user
   * Used when email changes or user requests token invalidation
   *
   * @param userId - User ID
   * @param email - User email (for matching tokens)
   */
  async invalidateUserTokens(userId: string, email: string): Promise<void> {
    // Note: Redis doesn't support pattern-based deletion efficiently
    // We'll use a best-effort approach by storing user token references
    // For now, tokens will expire naturally via TTL
    // In production, consider using a Redis set to track user tokens

    this.logger.log(
      `Token invalidation requested for user ${userId} (email: ${email}). ` +
        `Tokens will expire naturally via TTL.`,
    );

    // Future enhancement: Store token references in a Redis set per user
    // Then delete all tokens in the set when invalidating
    // Example: `user_tokens:${userId}` -> Set of token keys
  }
}
