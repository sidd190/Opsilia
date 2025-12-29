import { Injectable, Logger, UnauthorizedException } from "@nestjs/common";
import { randomBytes } from "crypto";
import { RedisService } from "../../redis/redis.service";
import { CACHE_TTL, REDIS_KEYS } from "@repo/redis";
import { maskIpAddress, maskUserId } from "../../common/utils/ip-mask";

/**
 * Service for generating and verifying secure merge tokens.
 *
 * Merge tokens are used to securely link OAuth accounts to existing accounts.
 * Tokens are:
 * - Cryptographically secure (32 bytes random)
 * - Single-use (deleted after verification)
 * - IP-bound (must be used from same IP)
 * - Time-limited (15 minutes expiry)
 */
@Injectable()
export class MergeTokenService {
  private readonly logger = new Logger(MergeTokenService.name);
  private readonly TOKEN_EXPIRY_SECONDS = CACHE_TTL.MERGE_TOKEN; // 15 minutes

  constructor(private readonly redisService: RedisService) {}

  /**
   * Generate a secure merge token and store it in Redis.
   *
   * @param existingUserId - ID of the existing account
   * @param newProvider - OAuth provider being linked ('google' | 'github')
   * @param providerData - OAuth provider user data
   * @param ipAddress - IP address of the request (for binding)
   * @returns Secure merge token string
   */
  async generateMergeToken(
    existingUserId: string,
    newProvider: "google" | "github",
    providerData: {
      id: string;
      email: string;
      name?: string;
      avatar?: string;
      emailVerified?: boolean; // Email verification status from OAuth provider
    },
    ipAddress: string,
  ): Promise<string> {
    // Generate cryptographically secure token (32 bytes = 64 hex characters)
    const token = randomBytes(32).toString("hex");
    const redisKey = REDIS_KEYS.mergeToken(token);

    // Prepare token data to store
    const tokenData = {
      existingUserId,
      newProvider,
      providerData,
      ipAddress,
      createdAt: new Date().toISOString(),
    };

    try {
      // Normalize IP address before storing (for consistent comparison later)
      const normalizedIp = this.normalizeIpAddress(ipAddress);
      tokenData.ipAddress = normalizedIp;

      // Store token in Redis with TTL
      await this.redisService.setex(
        redisKey,
        this.TOKEN_EXPIRY_SECONDS,
        JSON.stringify(tokenData),
      );

      // Privacy: User ID and IP addresses masked in application logs (PII under GDPR/CCPA)
      // Full IPs are stored in token data for security verification
      this.logger.debug(
        `Generated merge token for user ${maskUserId(existingUserId)}, provider ${newProvider}, IP: ${maskIpAddress(normalizedIp)} (original: ${maskIpAddress(ipAddress)})`,
      );

      return token;
    } catch (error) {
      this.logger.error(
        `Failed to generate merge token for user ${existingUserId}:`,
        error,
      );
      throw new Error("Failed to generate merge token");
    }
  }

  /**
   * Check a merge token without deleting it (read-only).
   * Use this for status checks. The token remains valid for actual merge.
   *
   * @param token - Merge token to check
   * @param ipAddress - IP address of the request (must match stored IP)
   * @returns Token data if valid, null if invalid/expired
   * @throws UnauthorizedException if IP mismatch or token invalid
   */
  async checkMergeToken(
    token: string,
    ipAddress: string,
  ): Promise<{
    existingUserId: string;
    newProvider: "google" | "github";
    providerData: {
      id: string;
      email: string;
      name?: string;
      avatar?: string;
      emailVerified?: boolean;
    };
  } | null> {
    const redisKey = REDIS_KEYS.mergeToken(token);

    try {
      // Read token data without deleting (for status checks)
      const tokenDataStr = await this.redisService.get(redisKey);

      if (!tokenDataStr) {
        // Check TTL to determine if expired or never existed
        const ttl = await this.redisService.ttl(redisKey);
        if (ttl === -2) {
          this.logger.warn(
            `Merge token not found: ${token.substring(0, 8)}... (key doesn't exist)`,
          );
        } else if (ttl === -1) {
          this.logger.warn(
            `Merge token exists but has no expiration: ${token.substring(0, 8)}...`,
          );
        } else {
          this.logger.debug(
            `Merge token expired: ${token.substring(0, 8)}... (TTL was ${ttl}s)`,
          );
        }
        return null;
      }

      // Parse token data
      const tokenData = JSON.parse(tokenDataStr);

      // Normalize IP addresses for comparison (handle localhost variations)
      const normalizedStoredIp = this.normalizeIpAddress(tokenData.ipAddress);
      const normalizedRequestIp = this.normalizeIpAddress(ipAddress);

      // Verify IP address matches (security: prevent token theft)
      // Allow localhost variations (::1, 127.0.0.1) to match in development
      if (normalizedStoredIp !== normalizedRequestIp) {
        // Privacy: Mask IP addresses in application logs (PII under GDPR/CCPA)
        // Full IPs are stored in audit logs for security purposes
        this.logger.warn(
          `IP mismatch for merge token: ${token.substring(0, 8)}... ` +
            `(stored: ${maskIpAddress(tokenData.ipAddress)}, request: ${maskIpAddress(ipAddress)})`,
        );
        return null;
      }

      // Verify token structure
      if (
        !tokenData.existingUserId ||
        !tokenData.newProvider ||
        !tokenData.providerData
      ) {
        this.logger.error(
          `Invalid merge token structure: ${token.substring(0, 8)}...`,
        );
        return null;
      }

      // Privacy: User ID masked in logs
      this.logger.debug(
        `Checked merge token for user ${maskUserId(tokenData.existingUserId)}, provider ${tokenData.newProvider}`,
      );

      return {
        existingUserId: tokenData.existingUserId,
        newProvider: tokenData.newProvider,
        providerData: tokenData.providerData,
      };
    } catch (error) {
      // Handle JSON parse errors
      if (error instanceof SyntaxError) {
        this.logger.error(`Failed to parse merge token data: ${error.message}`);
        return null;
      }

      // Handle other errors
      this.logger.error(`Failed to check merge token: ${error.message}`);
      return null;
    }
  }

  /**
   * Verify a merge token and return its data.
   * Tokens are single-use: they are atomically deleted during verification.
   * Use this for the actual merge operation, not for status checks.
   *
   * @param token - Merge token to verify
   * @param ipAddress - IP address of the request (must match stored IP)
   * @returns Token data if valid, null if invalid/expired
   * @throws UnauthorizedException if IP mismatch or token invalid
   */
  async verifyMergeToken(
    token: string,
    ipAddress: string,
  ): Promise<{
    existingUserId: string;
    newProvider: "google" | "github";
    providerData: {
      id: string;
      email: string;
      name?: string;
      avatar?: string;
      emailVerified?: boolean; // Email verification status from OAuth provider
    };
  }> {
    const redisKey = REDIS_KEYS.mergeToken(token);

    try {
      // Check if token exists and get TTL before attempting to delete
      const ttl = await this.redisService.ttl(redisKey);
      if (ttl === -2) {
        this.logger.warn(
          `Merge token not found: ${token.substring(0, 8)}... (key doesn't exist in Redis)`,
        );
        throw new UnauthorizedException({
          code: "MERGE_TOKEN_INVALID",
          message: "Merge token is invalid or has expired",
        });
      } else if (ttl === -1) {
        this.logger.warn(
          `Merge token exists but has no expiration: ${token.substring(0, 8)}...`,
        );
      } else if (ttl <= 0) {
        this.logger.warn(
          `Merge token expired: ${token.substring(0, 8)}... (TTL was ${ttl}s)`,
        );
        throw new UnauthorizedException({
          code: "MERGE_TOKEN_INVALID",
          message: "Merge token is invalid or has expired",
        });
      }

      // Atomically get and delete token data (single-use guarantee)
      const tokenDataStr = await this.redisService.getdel(redisKey);

      if (!tokenDataStr) {
        // This shouldn't happen if TTL check passed, but handle it anyway
        this.logger.error(
          `Merge token disappeared between TTL check and getdel: ${token.substring(0, 8)}...`,
        );
        throw new UnauthorizedException({
          code: "MERGE_TOKEN_INVALID",
          message: "Merge token is invalid or has expired",
        });
      }

      // Parse token data
      const tokenData = JSON.parse(tokenDataStr);

      // Normalize IP addresses for comparison (handle localhost variations)
      const normalizedStoredIp = this.normalizeIpAddress(tokenData.ipAddress);
      const normalizedRequestIp = this.normalizeIpAddress(ipAddress);

      // Verify IP address matches (security: prevent token theft)
      // Allow localhost variations (::1, 127.0.0.1) to match in development
      if (normalizedStoredIp !== normalizedRequestIp) {
        // Privacy: Mask IP addresses in application logs (PII under GDPR/CCPA)
        // Full IPs are stored in audit logs for security purposes
        this.logger.warn(
          `IP mismatch for merge token: ${token.substring(0, 8)}... ` +
            `(stored: ${maskIpAddress(tokenData.ipAddress)}, request: ${maskIpAddress(ipAddress)})`,
        );
        throw new UnauthorizedException({
          code: "MERGE_TOKEN_IP_MISMATCH",
          message: "Merge token can only be used from the original IP address",
        });
      }

      // Verify token structure
      if (
        !tokenData.existingUserId ||
        !tokenData.newProvider ||
        !tokenData.providerData
      ) {
        this.logger.error(
          `Invalid merge token structure: ${token.substring(0, 8)}...`,
        );
        throw new UnauthorizedException({
          code: "MERGE_TOKEN_INVALID",
          message: "Merge token has invalid structure",
        });
      }

      this.logger.debug(
        `Verified merge token for user ${tokenData.existingUserId}, provider ${tokenData.newProvider}`,
      );

      return {
        existingUserId: tokenData.existingUserId,
        newProvider: tokenData.newProvider,
        providerData: tokenData.providerData,
      };
    } catch (error) {
      // Re-throw UnauthorizedException
      if (error instanceof UnauthorizedException) {
        throw error;
      }

      // Handle JSON parse errors
      if (error instanceof SyntaxError) {
        this.logger.error(`Failed to parse merge token data: ${error.message}`);
        throw new UnauthorizedException({
          code: "MERGE_TOKEN_INVALID",
          message: "Merge token data is corrupted",
        });
      }

      // Handle other errors
      this.logger.error(`Failed to verify merge token: ${error.message}`);
      throw new UnauthorizedException({
        code: "MERGE_TOKEN_VERIFICATION_FAILED",
        message: "Failed to verify merge token",
      });
    }
  }

  /**
   * Invalidate a merge token (delete from Redis).
   * Note: Tokens are automatically deleted during verification (single-use).
   * This method is provided for explicit cleanup if needed (e.g., error recovery).
   *
   * @param token - Merge token to invalidate
   */
  async invalidateToken(token: string): Promise<void> {
    const redisKey = REDIS_KEYS.mergeToken(token);

    try {
      const deleted = await this.redisService.del(redisKey);

      if (deleted > 0) {
        this.logger.debug(
          `Invalidated merge token: ${token.substring(0, 8)}...`,
        );
      } else {
        this.logger.warn(
          `Attempted to invalidate non-existent token: ${token.substring(0, 8)}...`,
        );
      }
    } catch (error) {
      this.logger.error(`Failed to invalidate merge token: ${error.message}`);
      // Don't throw - invalidation failure is not critical
    }
  }

  /**
   * Normalize IP address for comparison.
   * Converts localhost variations (::1, 127.0.0.1) to a standard format.
   * This allows localhost tokens to work across IPv4/IPv6 variations in development.
   *
   * @param ipAddress - IP address to normalize
   * @returns Normalized IP address
   */
  private normalizeIpAddress(ipAddress: string): string {
    // Normalize IPv6 localhost to IPv4 localhost for consistency
    if (ipAddress === "::1" || ipAddress === "::ffff:127.0.0.1") {
      return "127.0.0.1";
    }
    // Remove IPv6 prefix if present
    if (ipAddress.startsWith("::ffff:")) {
      return ipAddress.replace("::ffff:", "");
    }
    return ipAddress;
  }

  /**
   * Get token expiry time remaining in seconds.
   * Useful for frontend to show countdown.
   *
   * @param token - Merge token to check
   * @returns TTL in seconds, or 0 if token doesn't exist
   */
  async getTokenTTL(token: string): Promise<number> {
    const redisKey = REDIS_KEYS.mergeToken(token);

    try {
      const ttl = await this.redisService.ttl(redisKey);
      return Math.max(0, ttl); // Return 0 if expired or doesn't exist
    } catch (error) {
      this.logger.error(`Failed to get token TTL: ${error.message}`);
      return 0;
    }
  }

  /**
   * Check if a token exists and is valid.
   * Note: This method consumes the token (calls verifyMergeToken internally).
   * Tokens are single-use, so calling this will make the token unusable for subsequent calls.
   * Use this only if you need to check validity without using the token data.
   *
   * @param token - Merge token to check
   * @param ipAddress - IP address to verify
   * @returns true if token is valid, false otherwise
   */
  async isTokenValid(token: string, ipAddress: string): Promise<boolean> {
    try {
      await this.verifyMergeToken(token, ipAddress);
      return true;
    } catch {
      return false;
    }
  }
}
