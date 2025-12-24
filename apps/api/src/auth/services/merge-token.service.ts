import { Injectable, Logger, UnauthorizedException } from "@nestjs/common";
import { randomBytes } from "crypto";
import { RedisService } from "../../redis/redis.service";
import { CACHE_TTL, REDIS_KEYS } from "@repo/redis";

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
      // Store token in Redis with TTL
      await this.redisService.setex(
        redisKey,
        this.TOKEN_EXPIRY_SECONDS,
        JSON.stringify(tokenData),
      );

      this.logger.debug(
        `Generated merge token for user ${existingUserId}, provider ${newProvider}`,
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
   * Verify a merge token and return its data.
   * Tokens are single-use: they are atomically deleted during verification.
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
      // Atomically get and delete token data (single-use guarantee)
      const tokenDataStr = await this.redisService.getdel(redisKey);

      if (!tokenDataStr) {
        this.logger.warn(
          `Merge token not found or expired: ${token.substring(0, 8)}...`,
        );
        throw new UnauthorizedException({
          code: "MERGE_TOKEN_INVALID",
          message: "Merge token is invalid or has expired",
        });
      }

      // Parse token data
      const tokenData = JSON.parse(tokenDataStr);

      // Verify IP address matches (security: prevent token theft)
      if (tokenData.ipAddress !== ipAddress) {
        this.logger.warn(
          `IP mismatch for merge token: ${token.substring(0, 8)}...`,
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
