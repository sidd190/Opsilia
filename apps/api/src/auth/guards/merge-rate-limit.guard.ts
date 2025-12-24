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
   */
  private async checkAndIncrementEmailLimit(email: string): Promise<void> {
    const emailKey = `merge:email:${email}`;
    const result = await this.redisService.checkAndIncrementRateLimit(
      emailKey,
      this.EMAIL_LIMIT,
      this.EMAIL_TTL,
    );

    if (!result.allowed) {
      // Handle negative TTL values: -1 (key doesn't exist) or -2 (no expiration)
      const ttl = result.ttl > 0 ? result.ttl : this.EMAIL_TTL;
      const retryMinutes = Math.ceil(ttl / 60);

      this.logger.warn(
        `Merge rate limit exceeded for email: ${result.count}/${this.EMAIL_LIMIT} attempts`,
      );
      throw new HttpException(
        {
          code: "RATE_LIMIT_EXCEEDED",
          message: `Too many merge attempts. Please try again in ${retryMinutes} minutes.`,
          retryAfter: ttl,
          limit: this.EMAIL_LIMIT,
          window: "1 hour",
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  /**
   * Atomically check and increment IP-based rate limit.
   * Uses Redis Lua script to prevent race conditions.
   * Throws HttpException if rate limit exceeded.
   */
  private async checkAndIncrementIpLimit(ipAddress: string): Promise<void> {
    const ipKey = `merge:ip:${ipAddress}`;
    const result = await this.redisService.checkAndIncrementRateLimit(
      ipKey,
      this.IP_LIMIT,
      this.IP_TTL,
    );

    if (!result.allowed) {
      // Handle negative TTL values: -1 (key doesn't exist) or -2 (no expiration)
      const ttl = result.ttl > 0 ? result.ttl : this.IP_TTL;
      const retryHours = Math.ceil(ttl / 3600);

      this.logger.warn(
        `Merge rate limit exceeded for IP: ${result.count}/${this.IP_LIMIT} attempts`,
      );
      throw new HttpException(
        {
          code: "RATE_LIMIT_EXCEEDED",
          message: `Too many merge attempts. Please try again in ${retryHours} hours.`,
          retryAfter: ttl,
          limit: this.IP_LIMIT,
          window: "24 hours",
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
