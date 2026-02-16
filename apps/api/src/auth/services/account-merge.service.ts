import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service";
import { MergeTokenService } from "./merge-token.service";
import { EmailVerificationCheckService } from "./email-verification-check.service";
import { EmailVerificationService } from "./email-verification.service";
import { AuditService } from "../../common/services/audit.service";
import { EmailService } from "../../common/services/email.service";
import { MergeAction } from "@repo/database";
import { USER_SELECT_PUBLIC } from "../constants/auth.constants";
import { maskIpAddress, maskUserId } from "../../common/utils/ip-mask";

/**
 * Service for merging OAuth accounts with existing accounts.
 *
 * Security Features:
 * - Token verification with IP binding
 * - Email verification checks
 * - User consent confirmation
 * - Audit logging
 * - Single-use tokens
 * - Transaction-based merging
 */
@Injectable()
export class AccountMergeService {
  private readonly logger = new Logger(AccountMergeService.name);

  constructor(
    private prisma: PrismaService,
    private mergeTokenService: MergeTokenService,
    private emailVerificationCheckService: EmailVerificationCheckService,
    private emailVerificationService: EmailVerificationService,
    private auditService: AuditService,
    private emailService: EmailService,
  ) {}

  /**
   * Merge OAuth account with existing account
   *
   * @param mergeToken - Secure merge token from OAuth flow
   * @param confirmed - User consent confirmation
   * @param ipAddress - IP address of the request (for token verification)
   * @param userAgent - User agent string (for audit logging)
   * @returns Merged user object
   * @throws UnauthorizedException if token invalid or email not verified
   * @throws BadRequestException if merge not confirmed
   */
  async mergeAccounts(
    mergeToken: string,
    confirmed: boolean,
    ipAddress: string,
    userAgent: string,
  ) {
    // 1. Verify merge token
    let tokenData;
    try {
      tokenData = await this.mergeTokenService.verifyMergeToken(
        mergeToken,
        ipAddress,
      );
    } catch (error) {
      this.logger.warn(
        `Merge token verification failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      throw new UnauthorizedException("Invalid or expired merge token");
    }

    if (!tokenData) {
      throw new UnauthorizedException("Invalid or expired merge token");
    }

    // 2. Verify user consent
    if (!confirmed) {
      // Privacy: User ID masked in application logs (PII under GDPR/CCPA)
      this.logger.warn(
        `Merge attempt without confirmation for user ${maskUserId(tokenData.existingUserId)}`,
      );
      throw new BadRequestException("Merge not confirmed by user");
    }

    // 3. Get existing user for verification checks
    const existingUser = await this.prisma.user.findUnique({
      where: { id: tokenData.existingUserId },
      select: {
        id: true,
        email: true,
        emailVerified: true,
        googleId: true,
        githubId: true,
        password: true,
      },
    });

    if (!existingUser) {
      // Privacy: User ID masked in application logs (PII under GDPR/CCPA)
      this.logger.warn(
        `Merge failed: Existing account not found: ${maskUserId(tokenData.existingUserId)}`,
      );
      throw new NotFoundException("Existing account not found");
    }

    // 4. Explicit verification checks before merge
    // Check 1: Existing account email must be verified
    if (!existingUser.emailVerified) {
      // Privacy: User ID masked in application logs (PII under GDPR/CCPA)
      this.logger.warn(
        `Merge blocked: Existing account email not verified. User: ${maskUserId(existingUser.id)}`,
      );
      await this.auditService.logAccountMerge(MergeAction.MERGE_FAILED, {
        existingAccountId: existingUser.id,
        newProvider: tokenData.newProvider,
        existingProviders: this.getLinkedProviders(existingUser),
        ipAddress,
        userAgent,
        mergeToken,
        errorMessage: "Existing account email must be verified before merging",
        errorCode: "EMAIL_NOT_VERIFIED",
      });
      throw new UnauthorizedException(
        "Your existing account email must be verified before merging accounts. " +
          "Please verify your email address first. You can do this from your account settings.",
      );
    }

    // Check 2: Emails must match
    if (
      existingUser.email.toLowerCase() !==
      tokenData.providerData.email.toLowerCase()
    ) {
      // Privacy: User ID masked in application logs (PII under GDPR/CCPA)
      this.logger.warn(
        `Merge blocked: Email mismatch. User: ${maskUserId(existingUser.id)}, Provider: ${tokenData.newProvider}`,
      );
      await this.auditService.logAccountMerge(MergeAction.MERGE_FAILED, {
        existingAccountId: existingUser.id,
        newProvider: tokenData.newProvider,
        existingProviders: this.getLinkedProviders(existingUser),
        ipAddress,
        userAgent,
        mergeToken,
        errorMessage: "Email addresses do not match",
        errorCode: "EMAIL_MISMATCH",
      });
      throw new UnauthorizedException(
        "Email addresses do not match. Cannot proceed with merge. " +
          "Please ensure you are using the same email address for both accounts.",
      );
    }

    // Check 3: OAuth provider email verification
    // Use EmailVerificationCheckService which has proper logic for handling
    // cases where existing account is verified but provider verification status is unclear
    const providerEmailVerified = (tokenData.providerData as any).emailVerified;
    try {
      await this.emailVerificationCheckService.verifyEmailOwnershipWithProvider(
        existingUser.id,
        tokenData.providerData.email,
        tokenData.newProvider,
        providerEmailVerified,
      );
    } catch (error) {
      // If verification fails, log and throw
      // Privacy: User ID masked in application logs (PII under GDPR/CCPA)
      this.logger.warn(
        `Merge blocked: Email verification check failed. User: ${maskUserId(existingUser.id)}, Provider: ${tokenData.newProvider}, Error: ${error instanceof Error ? error.message : String(error)}`,
      );
      await this.auditService.logAccountMerge(MergeAction.MERGE_FAILED, {
        existingAccountId: existingUser.id,
        newProvider: tokenData.newProvider,
        existingProviders: this.getLinkedProviders(existingUser),
        ipAddress,
        userAgent,
        mergeToken,
        errorMessage:
          error instanceof Error ? error.message : "Email verification failed",
        errorCode: "PROVIDER_EMAIL_NOT_VERIFIED",
      });
      // Re-throw the error from EmailVerificationCheckService (it has the proper error message)
      throw error;
    }

    // Privacy: User ID masked in application logs (PII under GDPR/CCPA)
    this.logger.log(
      `All verification checks passed for merge: User ${maskUserId(existingUser.id)}, ` +
        `Provider: ${tokenData.newProvider}, Provider Email Verified: ${providerEmailVerified ?? "unknown"}`,
    );

    // 5. Log merge attempt BEFORE transaction (critical for security audit)
    // SECURITY: This ensures we have an audit record even if transaction fails
    // This is non-blocking and lightweight - doesn't affect transaction performance
    const existingProviders = this.getLinkedProviders(existingUser);
    this.auditService
      .logAccountMerge(MergeAction.MERGE_ATTEMPT, {
        existingAccountId: existingUser.id,
        newProvider: tokenData.newProvider,
        existingProviders,
        ipAddress,
        userAgent,
        mergeToken,
      })
      .catch((error) => {
        // Log attempt failure but don't block - we'll log success/failure after
        this.logger.warn(
          `Failed to log merge attempt audit: ${error.message}. Continuing with merge.`,
        );
      });

    // 6. Perform merge in transaction (with increased timeout)
    let mergeResult: {
      mergedUser: any;
      existingProviders: string[];
      fullExistingUser: any;
    } | null = null;
    try {
      mergeResult = await this.prisma.$transaction(
        async (tx) => {
          // Get user data for merge - use public select (sensitive fields not needed for merge operation)
          const fullExistingUser = await tx.user.findUnique({
            where: { id: tokenData.existingUserId },
            select: {
              ...USER_SELECT_PUBLIC,
              googleId: true,
              githubId: true,
              password: true,
              developerProfile: {
                select: {
                  id: true,
                },
              },
            },
          });

          if (!fullExistingUser) {
            throw new NotFoundException("Existing account not found");
          }

          // Check if provider is already linked (shouldn't happen, but safety check)
          const providerId =
            tokenData.newProvider === "google" ? "googleId" : "githubId";
          if (fullExistingUser[providerId]) {
            // Privacy: User ID masked in application logs (PII under GDPR/CCPA)
            this.logger.warn(
              `Provider ${tokenData.newProvider} already linked to user ${maskUserId(fullExistingUser.id)}`,
            );
            throw new BadRequestException(
              `Provider ${tokenData.newProvider} is already linked to this account`,
            );
          }

          // Prepare merge data
          const mergeData: any = {
            // Link provider
            [providerId]: tokenData.providerData.id,
          };

          // Merge profile data (prefer existing, update if better)
          // Name: Use existing if present, otherwise use OAuth name
          if (!fullExistingUser.name && tokenData.providerData.name) {
            mergeData.name = tokenData.providerData.name;
          }

          // Note: Avatar and other OAuth-specific data (like GitHub username)
          // are not included in the merge token for security reasons.
          // These can be synced later through the normal OAuth login flow
          // after the merge is complete.

          // Update user with merged data - use public select
          const mergedUser = await tx.user.update({
            where: { id: fullExistingUser.id },
            data: mergeData,
            select: USER_SELECT_PUBLIC,
          });

          // Get existing providers for return value
          const existingProviders = this.getLinkedProviders(fullExistingUser);

          return { mergedUser, existingProviders, fullExistingUser };
        },
        {
          timeout: 10000, // 10 seconds timeout (increased from default 5 seconds)
        },
      );
    } catch (transactionError) {
      // Transaction failed - log failure for audit trail
      await this.auditService
        .logAccountMerge(MergeAction.MERGE_FAILED, {
          existingAccountId: existingUser.id,
          newProvider: tokenData.newProvider,
          existingProviders,
          ipAddress,
          userAgent,
          mergeToken,
          errorMessage:
            transactionError instanceof Error
              ? transactionError.message
              : String(transactionError),
          errorCode: "TRANSACTION_FAILED",
        })
        .catch((auditError) => {
          this.logger.error(
            `CRITICAL: Failed to log merge failure audit: ${auditError.message}. ` +
              `Transaction error: ${transactionError instanceof Error ? transactionError.message : String(transactionError)}`,
          );
        });

      // Re-throw transaction error
      throw transactionError;
    }

    // 7. Verify transaction succeeded before proceeding
    if (!mergeResult) {
      this.logger.error(
        `CRITICAL: Merge transaction completed but mergeResult is null. This should never happen.`,
      );
      throw new Error("Merge transaction failed: No result returned");
    }

    // 8. Log successful merge AFTER transaction (only if transaction succeeded)
    // SECURITY: This ensures audit log reflects actual database state
    await this.auditService
      .logAccountMerge(MergeAction.MERGE_SUCCESS, {
        existingAccountId: mergeResult.fullExistingUser.id,
        newProvider: tokenData.newProvider,
        existingProviders: mergeResult.existingProviders,
        ipAddress,
        userAgent,
        mergeToken,
      })
      .catch((error) => {
        // CRITICAL: Log success failure - this is important for security
        // Privacy: User ID masked in application logs (PII under GDPR/CCPA)
        this.logger.error(
          `CRITICAL: Failed to log merge success audit: ${error.message}. ` +
            `Merge succeeded but audit log failed. User: ${maskUserId(mergeResult.fullExistingUser.id)}`,
        );
        // Also log to application logs as backup audit trail
        // Privacy: Mask IP and user ID in application logs (PII under GDPR/CCPA)
        // Full IPs are stored in audit logs for security purposes
        this.logger.log(
          `[AUDIT BACKUP] MERGE_SUCCESS: Account ${maskUserId(mergeResult.fullExistingUser.id)}, ` +
            `Provider: ${tokenData.newProvider}, IP: ${maskIpAddress(ipAddress)}, ` +
            `Timestamp: ${new Date().toISOString()}`,
        );
        // Don't throw - merge already succeeded, but this is logged as critical
      });

    // 9. Invalidate token (single-use) - moved outside transaction since it's Redis
    // SECURITY: Token invalidation is critical - retry on failure to prevent token reuse
    await this.invalidateTokenWithRetry(mergeToken, 3);

    // Privacy: User ID masked in application logs (PII under GDPR/CCPA)
    this.logger.log(
      `Account merge successful: User ${maskUserId(mergeResult.fullExistingUser.id)}, ` +
        `Provider: ${tokenData.newProvider}, ` +
        `Existing providers: ${mergeResult.existingProviders.join(", ")}, ` +
        `New providers: ${[...mergeResult.existingProviders, tokenData.newProvider].join(", ")}, ` +
        `Email Verified: ${mergeResult.mergedUser.emailVerified}`,
    );

    // 10. Send notification email ONLY if merge succeeded
    // CRITICAL: Only send email after confirming transaction succeeded
    if (mergeResult && mergeResult.mergedUser) {
      this.sendMergeNotification(
        mergeResult.mergedUser.email,
        mergeResult.mergedUser.name,
        tokenData.newProvider,
      ).catch((error) => {
        this.logger.error(
          `Failed to send merge notification email: ${error.message}`,
        );
        // Don't throw - email failure shouldn't block merge
      });
    } else {
      this.logger.error(
        `CRITICAL: Attempted to send merge notification email but mergeResult is invalid. ` +
          `This should never happen. Email will NOT be sent.`,
      );
    }

    return mergeResult.mergedUser;
  }

  /**
   * Invalidate merge token with retry mechanism
   * SECURITY: Token invalidation is critical to prevent token reuse
   * Retries up to maxRetries times with exponential backoff
   */
  private async invalidateTokenWithRetry(
    mergeToken: string,
    maxRetries: number = 3,
  ): Promise<void> {
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        await this.mergeTokenService.invalidateToken(mergeToken);
        // Success - token invalidated
        if (attempt > 1) {
          this.logger.warn(
            `Merge token invalidated after ${attempt} attempts (retry successful)`,
          );
        }
        return;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        const isLastAttempt = attempt === maxRetries;

        if (isLastAttempt) {
          // CRITICAL: All retries failed - log as security alert
          this.logger.error(
            `CRITICAL SECURITY: Failed to invalidate merge token after ${maxRetries} attempts. ` +
              `Token may still be valid and reusable. Error: ${lastError.message}. ` +
              `This requires immediate attention. Token: ${mergeToken.substring(0, 8)}...`,
          );
          // Log to application logs as backup audit trail
          this.logger.log(
            `[SECURITY ALERT] TOKEN_INVALIDATION_FAILED: ` +
              `Token: ${mergeToken.substring(0, 8)}..., ` +
              `Attempts: ${maxRetries}, ` +
              `Timestamp: ${new Date().toISOString()}`,
          );
        } else {
          // Retry with exponential backoff
          const delayMs = Math.min(1000 * Math.pow(2, attempt - 1), 5000); // Max 5 seconds
          this.logger.warn(
            `Failed to invalidate merge token (attempt ${attempt}/${maxRetries}): ${lastError.message}. ` +
              `Retrying in ${delayMs}ms...`,
          );
          await new Promise((resolve) => setTimeout(resolve, delayMs));
        }
      }
    }

    // If we get here, all retries failed
    // Don't throw - merge already succeeded, but this is logged as critical security issue
    // The token will expire naturally based on its TTL, but this is not ideal
  }

  /**
   * Get linked providers for a user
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

  /**
   * Send merge notification email
   */
  private async sendMergeNotification(
    email: string,
    name: string | null,
    provider: "google" | "github",
  ): Promise<void> {
    try {
      await this.emailService.sendMergeNotification(email, name, provider);
    } catch (error) {
      // Log but don't throw - email failure shouldn't block merge
      this.logger.error(
        `Failed to send merge notification: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
