import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
} from "@nestjs/common";
import { Request } from "express";
import { RedisService } from "../../redis/redis.service";

/**
 * Rate limit guard specifically for email verification operations.
 *
 * Limits:
 * - Resend verification: 3 resends per 5 minutes per user
 * - Verify email: 10 verification attempts per hour per IP address
 *
 * This guard is designed to complement NestJS Throttle decorators by providing
 * fine-grained, operation-specific limits stored in Redis.
 */
@Injectable()
export class EmailVerificationRateLimitGuard implements CanActivate {
  private readonly logger = new Logger(EmailVerificationRateLimitGuard.name);

  // Resend verification limits (per user)
  private readonly RESEND_USER_LIMIT = 3; // 3 resends
  private readonly RESEND_USER_TTL = 300; // 5 minutes in seconds

  // Verify email limits (per IP)
  private readonly VERIFY_IP_LIMIT = 10; // 10 attempts
  private readonly VERIFY_IP_TTL = 3600; // 1 hour in seconds

  constructor(private readonly redisService: RedisService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();

    const path = request.path || "";
    const method = request.method || "GET";

    const isResendEndpoint =
      method === "POST" && path.endsWith("/auth/resend-verification");
    const isVerifyEndpoint =
      method === "POST" && path.endsWith("/auth/verify-email");

    // If this guard is attached but the request is not for a known
    // verification endpoint, allow it.
    if (!isResendEndpoint && !isVerifyEndpoint) {
      return true;
    }

    if (isResendEndpoint) {
      // Per-user rate limit for resend endpoint
      const userId = (request as any).user?.id as string | undefined;

      if (!userId) {
        // Security: Reject requests without user identification
        // JwtGuard should ensure userId exists, but we enforce it here for safety
        this.logger.error(
          "Email verification resend rate limit check: No user ID found - rejecting request",
        );
        throw new HttpException(
          {
            code: "UNAUTHORIZED",
            message: "User identification required for this operation.",
          },
          HttpStatus.UNAUTHORIZED,
        );
      }

      await this.checkAndIncrementResendUserLimit(userId);
      return true;
    }

    if (isVerifyEndpoint) {
      // Per-IP rate limit for verification endpoint
      const ipAddress = this.extractIpAddress(request);

      if (!ipAddress) {
        // Security: Reject requests without IP identification
        // This prevents attackers from bypassing rate limits by manipulating headers
        this.logger.error(
          "Email verification rate limit check: No IP address found - rejecting request",
        );
        throw new HttpException(
          {
            code: "IDENTIFICATION_REQUIRED",
            message:
              "Unable to identify request source. Rate limiting cannot be enforced.",
          },
          HttpStatus.BAD_REQUEST,
        );
      }

      await this.checkAndIncrementVerifyIpLimit(ipAddress);
      return true;
    }

    return true;
  }

  /**
   * Extract IP address from request
   * Attempts multiple methods to ensure robust identification
   */
  private extractIpAddress(request: Request): string | null {
    // Check for forwarded IP (from proxy/load balancer)
    const forwarded = request.headers["x-forwarded-for"];
    if (forwarded) {
      const ips = Array.isArray(forwarded) ? forwarded[0] : forwarded;
      const firstIp = ips.split(",")[0].trim();
      if (firstIp && firstIp !== "unknown") {
        return firstIp;
      }
    }

    // Check for real IP header
    const realIp = request.headers["x-real-ip"];
    if (realIp && typeof realIp === "string" && realIp !== "unknown") {
      return realIp;
    }

    // Check request.ip (set by Express trust proxy)
    // Allow localhost addresses (::1 is IPv6 localhost, 127.0.0.1 is IPv4 localhost)
    if (request.ip && request.ip !== "unknown") {
      return request.ip;
    }

    // Fallback to socket remote address
    // Allow localhost addresses
    const socketIp = request.socket.remoteAddress;
    if (socketIp && socketIp !== "unknown") {
      return socketIp;
    }

    // If all methods fail, return null (request will be rejected)
    return null;
  }

  /**
   * Atomically check and increment resend user limit.
   * Uses Redis Lua script for true atomicity and to prevent race conditions.
   */
  private async checkAndIncrementResendUserLimit(
    userId: string,
  ): Promise<void> {
    const key = `email_verify:resend:user:${userId}`;
    const result = await this.redisService.checkAndIncrementRateLimit(
      key,
      this.RESEND_USER_LIMIT,
      this.RESEND_USER_TTL,
    );

    if (!result.allowed) {
      this.handleRateLimitExceeded(
        result,
        this.RESEND_USER_LIMIT,
        this.RESEND_USER_TTL,
        "5 minutes",
        "Too many verification email requests",
        "Email verification resend",
      );
    }
  }

  /**
   * Atomically check and increment verify IP limit.
   * Uses Redis Lua script for true atomicity and to prevent race conditions.
   */
  private async checkAndIncrementVerifyIpLimit(
    ipAddress: string,
  ): Promise<void> {
    const key = `email_verify:verify:ip:${ipAddress}`;
    const result = await this.redisService.checkAndIncrementRateLimit(
      key,
      this.VERIFY_IP_LIMIT,
      this.VERIFY_IP_TTL,
    );

    if (!result.allowed) {
      this.handleRateLimitExceeded(
        result,
        this.VERIFY_IP_LIMIT,
        this.VERIFY_IP_TTL,
        "1 hour",
        "Too many email verification attempts from this IP",
        "Email verification",
      );
    }
  }

  /**
   * Shared helper method for rate limit exceeded error handling.
   * Validates TTL values and throws appropriate HttpException.
   *
   * @param result - Rate limit check result with count and TTL
   * @param limit - Maximum allowed count
   * @param configuredTtl - Time-to-live in seconds (fallback if Redis returns invalid TTL)
   * @param window - Time window description for error response
   * @param errorMessagePrefix - Prefix for error message
   * @param logPrefix - Prefix for log messages
   * @throws HttpException with rate limit exceeded error
   */
  private handleRateLimitExceeded(
    result: { count: number; ttl: number },
    limit: number,
    configuredTtl: number,
    window: string,
    errorMessagePrefix: string,
    logPrefix: string,
  ): never {
    // Validate TTL: negative values indicate Redis issues
    if (result.ttl <= 0) {
      // -1: Key doesn't exist (unexpected after atomic increment)
      // -2: No expiration set (should be fixed by Lua script, but log if it happens)
      this.logger.error(
        `Unexpected TTL value for rate limit key: ${result.ttl}. ` +
          `Key should exist with valid TTL after limit exceeded. ` +
          `Count: ${result.count}/${limit}. ` +
          `This may indicate a Redis service issue.`,
      );
      // Use configured TTL as fallback, but log the issue
      const ttl = configuredTtl;
      const retryMinutes = Math.max(1, Math.ceil(ttl / 60));
      this.logger.warn(
        `${logPrefix} rate limit exceeded: ${result.count}/${limit} attempts (using fallback TTL)`,
      );
      throw new HttpException(
        {
          code: "RATE_LIMIT_EXCEEDED",
          message: `${errorMessagePrefix}. Please wait ${retryMinutes} minutes before trying again.`,
          retryAfter: ttl,
          limit,
          window,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    // Valid TTL: use it for accurate retry time
    const retryMinutes = Math.max(1, Math.ceil(result.ttl / 60));
    this.logger.warn(
      `${logPrefix} rate limit exceeded: ${result.count}/${limit} attempts`,
    );
    throw new HttpException(
      {
        code: "RATE_LIMIT_EXCEEDED",
        message: `${errorMessagePrefix}. Please wait ${retryMinutes} minutes before trying again.`,
        retryAfter: result.ttl,
        limit,
        window,
      },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}
