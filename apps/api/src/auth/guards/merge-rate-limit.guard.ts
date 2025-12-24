import {
  Injectable,
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Logger,
} from "@nestjs/common";
import { Request } from "express";
import { RedisService } from "../../redis/redis.service";

/**
 * Rate limit guard specifically for account merge operations.
 *
 * Limits:
 * - 5 merge attempts per hour per email
 * - 10 merge attempts per day per IP address
 */
@Injectable()
export class MergeRateLimitGuard implements CanActivate {
  private readonly logger = new Logger(MergeRateLimitGuard.name);

  // Rate limits
  private readonly EMAIL_LIMIT = 5; // 5 attempts per hour
  private readonly EMAIL_TTL = 3600; // 1 hour in seconds
  private readonly IP_LIMIT = 10; // 10 attempts per day
  private readonly IP_TTL = 86400; // 24 hours in seconds

  constructor(private redisService: RedisService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const email = this.extractEmail(request);
    const ipAddress = this.extractIpAddress(request);

    if (!email && !ipAddress) {
      // Security: Reject requests that cannot be identified
      // This prevents attackers from bypassing rate limits by manipulating headers
      this.logger.error(
        "Merge rate limit check: No email or IP address found - rejecting request",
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

    // Atomically check and increment rate limits (prevents race conditions)
    if (email) {
      await this.checkAndIncrementEmailLimit(email);
    }

    if (ipAddress) {
      await this.checkAndIncrementIpLimit(ipAddress);
    }

    return true;
  }

  /**
   * Extract email from request body or query parameters
   */
  private extractEmail(request: Request): string | null {
    // Try to get email from body (for merge endpoint)
    if (request.body?.email) {
      return request.body.email;
    }

    // Try to get from query (for OAuth callbacks that might include email)
    if (request.query?.email && typeof request.query.email === "string") {
      return request.query.email;
    }

    // For OAuth flows, email might be in the user object after authentication
    // But for merge attempts, we need it from the request
    return null;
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
   * Atomically check and increment email-based rate limit.
   * Uses Redis Lua script to prevent race conditions.
   * Throws HttpException if rate limit exceeded.
   * @public - Exposed for manual rate limit checking in controllers
   */
  async checkAndIncrementEmailLimit(email: string): Promise<void> {
    const emailKey = `merge:email:${email}`;
    await this.checkAndIncrementLimit(
      emailKey,
      this.EMAIL_LIMIT,
      this.EMAIL_TTL,
      "email",
      "minutes",
      (ttl) => Math.ceil(ttl / 60),
      "1 hour",
    );
  }

  /**
   * Atomically check and increment IP-based rate limit.
   * Uses Redis Lua script to prevent race conditions.
   * Throws HttpException if rate limit exceeded.
   * @public - Exposed for manual rate limit checking in controllers
   */
  async checkAndIncrementIpLimit(ipAddress: string): Promise<void> {
    const ipKey = `merge:ip:${ipAddress}`;
    await this.checkAndIncrementLimit(
      ipKey,
      this.IP_LIMIT,
      this.IP_TTL,
      "IP",
      "hours",
      (ttl) => Math.ceil(ttl / 3600),
      "24 hours",
    );
  }

  /**
   * Shared helper method for rate limit checking and error handling.
   * Validates TTL values and throws appropriate HttpException if limit exceeded.
   *
   * @param key - Redis key for the rate limit counter
   * @param limit - Maximum allowed count
   * @param ttl - Time-to-live in seconds (fallback if Redis returns invalid TTL)
   * @param limitType - Type of limit ("email" or "IP") for logging
   * @param timeUnit - Time unit for error message ("minutes" or "hours")
   * @param retryCalculator - Function to calculate retry value from TTL
   * @param window - Time window description for error response
   */
  private async checkAndIncrementLimit(
    key: string,
    limit: number,
    ttl: number,
    limitType: string,
    timeUnit: string,
    retryCalculator: (ttl: number) => number,
    window: string,
  ): Promise<void> {
    const result = await this.redisService.checkAndIncrementRateLimit(
      key,
      limit,
      ttl,
    );

    if (!result.allowed) {
      // Validate TTL: negative values indicate Redis issues
      if (result.ttl <= 0) {
        // -1: Key doesn't exist (unexpected after atomic increment)
        // -2: No expiration set (should be fixed by Lua script, but log if it happens)
        this.logger.error(
          `Unexpected TTL value for rate limit key: ${result.ttl}. ` +
            `Key should exist with valid TTL after limit exceeded. ` +
            `Count: ${result.count}/${limit}. ` +
            `Limit type: ${limitType}. ` +
            `This may indicate a Redis service issue.`,
        );
        // Use configured TTL as fallback, but log the issue
        const effectiveTtl = ttl;
        const retryValue = retryCalculator(effectiveTtl);
        this.logger.warn(
          `Merge rate limit exceeded for ${limitType}: ${result.count}/${limit} attempts (using fallback TTL)`,
        );
        throw new HttpException(
          {
            code: "RATE_LIMIT_EXCEEDED",
            message: `Too many merge attempts. Please try again in ${retryValue} ${timeUnit}.`,
            retryAfter: effectiveTtl,
            limit: limit,
            window: window,
          },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      // Valid TTL: use it for accurate retry time
      const retryValue = retryCalculator(result.ttl);
      this.logger.warn(
        `Merge rate limit exceeded for ${limitType}: ${result.count}/${limit} attempts`,
      );
      throw new HttpException(
        {
          code: "RATE_LIMIT_EXCEEDED",
          message: `Too many merge attempts. Please try again in ${retryValue} ${timeUnit}.`,
          retryAfter: result.ttl,
          limit: limit,
          window: window,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  /**
   * Get current rate limit status for an email
   * Useful for checking limits before attempting merge
   */
  async getEmailRateLimitStatus(email: string): Promise<{
    attempts: number;
    limit: number;
    remaining: number;
    resetIn: number; // seconds
  }> {
    const emailKey = `merge:email:${email}`;
    const attempts = await this.redisService.get(emailKey);
    const count = attempts ? parseInt(attempts, 10) : 0;
    const ttl = await this.redisService.ttl(emailKey);

    return {
      attempts: count,
      limit: this.EMAIL_LIMIT,
      remaining: Math.max(0, this.EMAIL_LIMIT - count),
      resetIn: ttl > 0 ? ttl : 0,
    };
  }

  /**
   * Get current rate limit status for an IP
   */
  async getIpRateLimitStatus(ipAddress: string): Promise<{
    attempts: number;
    limit: number;
    remaining: number;
    resetIn: number; // seconds
  }> {
    const ipKey = `merge:ip:${ipAddress}`;
    const attempts = await this.redisService.get(ipKey);
    const count = attempts ? parseInt(attempts, 10) : 0;
    const ttl = await this.redisService.ttl(ipKey);

    return {
      attempts: count,
      limit: this.IP_LIMIT,
      remaining: Math.max(0, this.IP_LIMIT - count),
      resetIn: ttl > 0 ? ttl : 0,
    };
  }
}
