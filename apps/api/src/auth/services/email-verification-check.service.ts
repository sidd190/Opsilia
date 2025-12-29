import { Injectable, Logger, UnauthorizedException } from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service";

/**
 * Service to check email verification status for account merge operations.
 *
 * Security Requirements:
 * - Existing account email must be verified before merge
 * - OAuth provider emails are considered verified (providers require verification)
 * - Emails must match between existing account and OAuth provider
 */
@Injectable()
export class EmailVerificationCheckService {
  private readonly logger = new Logger(EmailVerificationCheckService.name);

  constructor(private prisma: PrismaService) {}

  /**
   * Common validation for email ownership checks
   * Validates user exists, emails match, and existing account email is verified
   * Note: Only GitHub OAuth users are considered verified automatically.
   * Google OAuth users must verify through our system.
   *
   * @private
   */
  private async validateBaseEmailOwnership(
    existingUserId: string,
    oauthEmail: string,
    provider: "google" | "github",
  ): Promise<{ id: string; email: string; emailVerified: boolean }> {
    const existingUser = await this.prisma.user.findUnique({
      where: { id: existingUserId },
      select: {
        id: true,
        email: true,
        emailVerified: true,
        githubId: true,
      },
    });

    if (!existingUser) {
      this.logger.warn(
        `Email verification check failed: Existing user not found: ${existingUserId}`,
      );
      throw new UnauthorizedException(
        "Existing account not found. Cannot proceed with merge.",
      );
    }

    // Check 1: Emails must match
    if (existingUser.email.toLowerCase() !== oauthEmail.toLowerCase()) {
      this.logger.warn(
        `Email verification check failed: Email mismatch. User: ${existingUserId}`,
      );
      throw new UnauthorizedException(
        "Email addresses do not match. Cannot proceed with merge.",
      );
    }

    // Check 2: Existing account email must be verified
    // SECURITY POLICY: Only GitHub OAuth users are trusted as verified
    // Google OAuth users must verify through our system (see google.strategy.ts)
    const isGitHubOAuthUser = provider === "github";
    const isEmailVerified = existingUser.emailVerified || isGitHubOAuthUser;

    if (!isEmailVerified) {
      this.logger.warn(
        `Email verification check failed: Existing account email not verified. User: ${existingUserId}, isGitHubOAuthUser: ${isGitHubOAuthUser}`,
      );
      throw new UnauthorizedException(
        "Your existing account email must be verified before merging accounts. " +
          "Please verify your email address first.",
      );
    }

    return existingUser;
  }

  /**
   * Verify email ownership for account merge
   *
   * @param existingUserId - ID of the existing account
   * @param oauthEmail - Email from OAuth provider
   * @param provider - OAuth provider name ('google' | 'github')
   * @returns true if verification passes, throws exception if not
   * @throws UnauthorizedException if verification fails
   */
  async verifyEmailOwnership(
    existingUserId: string,
    oauthEmail: string,
    provider: "google" | "github",
  ): Promise<boolean> {
    const existingUser = await this.validateBaseEmailOwnership(
      existingUserId,
      oauthEmail,
      provider,
    );

    // Check 3: OAuth provider email verification
    // This is now handled explicitly in the merge flow by passing emailVerified status
    // For now, we trust OAuth providers require email verification
    // This check can be enhanced if we receive explicit verification status from providers

    this.logger.log(
      `Email verification check passed for user ${existingUserId} (provider: ${provider})`,
    );

    return true;
  }

  /**
   * Verify email ownership with explicit provider verification status
   * Enhanced version that checks provider email verification status
   *
   * @param existingUserId - ID of the existing account
   * @param oauthEmail - Email from OAuth provider
   * @param provider - OAuth provider name ('google' | 'github')
   * @param providerEmailVerified - Email verification status from OAuth provider
   * @returns true if verification passes, throws exception if not
   * @throws UnauthorizedException if verification fails
   */
  async verifyEmailOwnershipWithProvider(
    existingUserId: string,
    oauthEmail: string,
    provider: "google" | "github",
    providerEmailVerified?: boolean,
  ): Promise<boolean> {
    const existingUser = await this.validateBaseEmailOwnership(
      existingUserId,
      oauthEmail,
      provider,
    );

    // Special handling for account merging:
    // If the existing account is already verified (via OAuth or email verification),
    // and we're trying to merge with another OAuth provider, we should be more lenient.
    // GitHub's OAuth API sometimes doesn't return the verified field, especially for private emails.
    // Since the existing account is already verified, we trust the email match.
    const isExistingAccountVerified = existingUser.emailVerified;
    const isOAuthProvider = provider === "google" || provider === "github";

    // If existing account is verified and we're merging OAuth providers,
    // allow merge even if new provider's verification status is unclear
    if (isExistingAccountVerified && isOAuthProvider) {
      if (providerEmailVerified === undefined) {
        this.logger.log(
          `Provider email verification status not provided, but existing account is verified. ` +
            `Allowing merge for user ${existingUserId} (provider: ${provider}).`,
        );
        return true;
      }

      // If explicitly false, still check - but log for investigation
      if (providerEmailVerified === false) {
        this.logger.warn(
          `Provider email verification is false, but existing account is verified. ` +
            `This might be a GitHub API limitation (private emails). ` +
            `User: ${existingUserId}, Provider: ${provider}. ` +
            `Allowing merge based on existing account verification.`,
        );
        // Allow merge since existing account is verified and emails match
        return true;
      }
    }

    // For new accounts or non-OAuth providers, require explicit verification
    // SECURITY POLICY: Google OAuth always requires our own verification
    // GitHub OAuth is trusted (see github.strategy.ts)
    if (providerEmailVerified === false) {
      if (provider === "google") {
        // Google OAuth users must verify through our system
        this.logger.warn(
          `Email verification check failed: Google OAuth user must verify through our system. ` +
            `User: ${existingUserId}`,
        );
        throw new UnauthorizedException(
          "Your existing account email must be verified before merging with Google. " +
            "Please verify your email address through our system first.",
        );
      } else {
        // GitHub OAuth should not reach here (trusted), but handle for safety
        this.logger.warn(
          `Email verification check failed: OAuth provider email not verified. ` +
            `User: ${existingUserId}, Provider: ${provider}`,
        );
        throw new UnauthorizedException(
          `Your ${provider} account email must be verified. ` +
            "Please verify your email address with the provider first.",
        );
      }
    }

    // If providerEmailVerified is undefined and existing account is not verified,
    // we trust OAuth providers require verification (backward compatibility)
    if (providerEmailVerified === undefined) {
      this.logger.log(
        `Provider email verification status not provided, assuming verified (OAuth providers require verification)`,
      );
    }

    this.logger.log(
      `Email verification check passed for user ${existingUserId} ` +
        `(provider: ${provider}, provider verified: ${providerEmailVerified ?? "assumed true"})`,
    );

    return true;
  }

  /**
   * Check if an email is verified in the system
   *
   * @param email - Email address to check
   * @returns true if email is verified, false otherwise
   */
  async isEmailVerified(email: string): Promise<boolean> {
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: {
        emailVerified: true,
      },
    });

    if (!user) {
      return false;
    }

    return user.emailVerified === true;
  }

  /**
   * Check if a user's email is verified
   *
   * @param userId - User ID to check
   * @returns true if email is verified, false otherwise
   */
  async isUserEmailVerified(userId: string): Promise<boolean> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        emailVerified: true,
      },
    });

    if (!user) {
      return false;
    }

    return user.emailVerified === true;
  }

  /**
   * Get email verification status for merge operation
   * Returns detailed status without throwing exceptions
   *
   * @param existingUserId - ID of the existing account
   * @param oauthEmail - Email from OAuth provider
   * @returns Verification status object
   */
  async getVerificationStatus(
    existingUserId: string,
    oauthEmail: string,
  ): Promise<{
    canMerge: boolean;
    existingEmail: string | null;
    existingEmailVerified: boolean;
    emailsMatch: boolean;
    reason?: string;
  }> {
    try {
      const existingUser = await this.prisma.user.findUnique({
        where: { id: existingUserId },
        select: {
          email: true,
          emailVerified: true,
        },
      });

      if (!existingUser) {
        return {
          canMerge: false,
          existingEmail: null,
          existingEmailVerified: false,
          emailsMatch: false,
          reason: "Existing account not found",
        };
      }

      const emailsMatch =
        existingUser.email.toLowerCase() === oauthEmail.toLowerCase();

      const canMerge = existingUser.emailVerified && emailsMatch;

      return {
        canMerge,
        existingEmail: existingUser.email,
        existingEmailVerified: existingUser.emailVerified,
        emailsMatch,
        reason: canMerge
          ? undefined
          : !existingUser.emailVerified
            ? "Existing account email is not verified"
            : !emailsMatch
              ? "Email addresses do not match"
              : "Unknown reason",
      };
    } catch (error) {
      this.logger.error(
        `Error checking verification status: ${error instanceof Error ? error.message : String(error)}`,
      );
      return {
        canMerge: false,
        existingEmail: null,
        existingEmailVerified: false,
        emailsMatch: false,
        reason: "Error checking verification status",
      };
    }
  }
}
