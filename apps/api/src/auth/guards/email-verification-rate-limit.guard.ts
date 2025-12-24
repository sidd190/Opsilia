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
      method === "GET" && path.includes("/auth/verify-email/");

    // If this guard is attached but the request is not for a known
    // verification endpoint, allow it.
    if (!isResendEndpoint && !isVerifyEndpoint) {
      return true;
    }

    if (isResendEndpoint) {
      // Per-user rate limit for resend endpoint
      const userId = (request as any).user?.id as string | undefined;

      if (!userId) {
        // If we can't identify the user, allow but log (JwtGuard should normally ensure this)
        this.logger.warn(
          "Email verification resend rate limit check: No user ID found",
        );
        return true;
      }

      await this.checkResendUserLimit(userId);
      await this.incrementResendUserLimit(userId);
      return true;
    }

    if (isVerifyEndpoint) {
      // Per-IP rate limit for verification endpoint
      const ipAddress = this.extractIpAddress(request);

      if (!ipAddress) {
        this.logger.warn(
          "Email verification rate limit check: No IP address found",
        );
        return true;
      }

      await this.checkVerifyIpLimit(ipAddress);
      await this.incrementVerifyIpLimit(ipAddress);
      return true;
    }

    return true;
  }

  /**
   * Extract IP address from request
   */
  private extractIpAddress(request: Request): string | null {
    const forwarded = request.headers["x-forwarded-for"];
    if (forwarded) {
      const ips = Array.isArray(forwarded) ? forwarded[0] : forwarded;
      return ips.split(",")[0].trim();
    }

    const realIp = request.headers["x-real-ip"];
    if (realIp && typeof realIp === "string") {
      return realIp;
    }

    return request.ip || request.socket.remoteAddress || null;
  }

  private async checkResendUserLimit(userId: string): Promise<void> {
    const key = `email_verify:resend:user:${userId}`;
    const attempts = await this.redisService.get(key);
    const count = attempts ? parseInt(attempts, 10) : 0;

    if (count >= this.RESEND_USER_LIMIT) {
      const ttl = await this.redisService.ttl(key);
      this.logger.warn(
        `Email verification resend rate limit exceeded for user ${userId}: ${count}/${this.RESEND_USER_LIMIT} attempts`,
      );

      throw new HttpException(
        {
          code: "RATE_LIMIT_EXCEEDED",
          message: `Too many verification email requests. Please wait ${Math.max(
            1,
            Math.ceil(ttl / 60),
          )} minutes before trying again.`,
          retryAfter: ttl,
          limit: this.RESEND_USER_LIMIT,
          window: "5 minutes",
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  private async incrementResendUserLimit(userId: string): Promise<void> {
    const key = `email_verify:resend:user:${userId}`;
    const currentCount = await this.redisService.incr(key);
    if (currentCount === 1) {
      await this.redisService.expire(key, this.RESEND_USER_TTL);
    }
  }

  private async checkVerifyIpLimit(ipAddress: string): Promise<void> {
    const key = `email_verify:verify:ip:${ipAddress}`;
    const attempts = await this.redisService.get(key);
    const count = attempts ? parseInt(attempts, 10) : 0;

    if (count >= this.VERIFY_IP_LIMIT) {
      const ttl = await this.redisService.ttl(key);
      this.logger.warn(
        `Email verification rate limit exceeded for IP ${ipAddress}: ${count}/${this.VERIFY_IP_LIMIT} attempts`,
      );

      throw new HttpException(
        {
          code: "RATE_LIMIT_EXCEEDED",
          message: `Too many email verification attempts from this IP. Please wait ${Math.max(
            1,
            Math.ceil(ttl / 60),
          )} minutes before trying again.`,
          retryAfter: ttl,
          limit: this.VERIFY_IP_LIMIT,
          window: "1 hour",
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  private async incrementVerifyIpLimit(ipAddress: string): Promise<void> {
    const key = `email_verify:verify:ip:${ipAddress}`;
    const currentCount = await this.redisService.incr(key);
    if (currentCount === 1) {
      await this.redisService.expire(key, this.VERIFY_IP_TTL);
    }
  }
}
