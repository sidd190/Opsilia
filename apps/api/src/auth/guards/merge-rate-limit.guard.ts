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
      // If we can't identify the requester, allow but log
      this.logger.warn("Merge rate limit check: No email or IP address found");
      return true;
    }

    // Check rate limits (throws if exceeded)
    await this.checkRateLimit(email, ipAddress);

    // Increment counters (merge attempt is happening)
    await this.incrementRateLimit(email, ipAddress);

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
   */
  private extractIpAddress(request: Request): string | null {
    // Check for forwarded IP (from proxy/load balancer)
    const forwarded = request.headers["x-forwarded-for"];
    if (forwarded) {
      const ips = Array.isArray(forwarded) ? forwarded[0] : forwarded;
      return ips.split(",")[0].trim();
    }

    // Check for real IP header
    const realIp = request.headers["x-real-ip"];
    if (realIp && typeof realIp === "string") {
      return realIp;
    }

    // Fallback to socket remote address
    return request.ip || request.socket.remoteAddress || null;
  }

  /**
   * Check rate limits for email and IP without incrementing
   * Throws HttpException if rate limit exceeded
   */
  async checkRateLimit(
    email: string | null,
    ipAddress: string | null,
  ): Promise<void> {
    // Check email-based rate limit
    if (email) {
      const emailKey = `merge:email:${email}`;
      const emailAttempts = await this.redisService.get(emailKey);
      const emailCount = emailAttempts ? parseInt(emailAttempts, 10) : 0;

      if (emailCount >= this.EMAIL_LIMIT) {
        const ttl = await this.redisService.ttl(emailKey);
        this.logger.warn(
          `Merge rate limit exceeded for email ${email}: ${emailCount}/${this.EMAIL_LIMIT} attempts`,
        );
        throw new HttpException(
          {
            code: "RATE_LIMIT_EXCEEDED",
            message: `Too many merge attempts. Please try again in ${Math.ceil(ttl / 60)} minutes.`,
            retryAfter: ttl,
            limit: this.EMAIL_LIMIT,
            window: "1 hour",
          },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }

    // Check IP-based rate limit
    if (ipAddress) {
      const ipKey = `merge:ip:${ipAddress}`;
      const ipAttempts = await this.redisService.get(ipKey);
      const ipCount = ipAttempts ? parseInt(ipAttempts, 10) : 0;

      if (ipCount >= this.IP_LIMIT) {
        const ttl = await this.redisService.ttl(ipKey);
        this.logger.warn(
          `Merge rate limit exceeded for IP ${ipAddress}: ${ipCount}/${this.IP_LIMIT} attempts`,
        );
        throw new HttpException(
          {
            code: "RATE_LIMIT_EXCEEDED",
            message: `Too many merge attempts. Please try again in ${Math.ceil(ttl / 3600)} hours.`,
            retryAfter: ttl,
            limit: this.IP_LIMIT,
            window: "24 hours",
          },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }
  }

  /**
   * Increment rate limit counters for email and IP
   * Should be called after a merge attempt is logged
   */
  async incrementRateLimit(
    email: string | null,
    ipAddress: string | null,
  ): Promise<void> {
    if (email) {
      const emailKey = `merge:email:${email}`;
      const currentCount = await this.redisService.incr(emailKey);
      if (currentCount === 1) {
        // First attempt, set TTL
        await this.redisService.expire(emailKey, this.EMAIL_TTL);
      }
    }

    if (ipAddress) {
      const ipKey = `merge:ip:${ipAddress}`;
      const currentCount = await this.redisService.incr(ipKey);
      if (currentCount === 1) {
        // First attempt, set TTL
        await this.redisService.expire(ipKey, this.IP_TTL);
      }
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
