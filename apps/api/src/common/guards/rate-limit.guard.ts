import {
  Injectable,
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { RedisService } from "../../redis/redis.service";
import { SetMetadata } from "@nestjs/common";

export const RATE_LIMIT_KEY = "rate_limit";
export const RateLimit = (requests: number, windowMs: number) =>
  SetMetadata(RATE_LIMIT_KEY, { requests, windowMs });

interface RateLimitConfig {
  requests: number;
  windowMs: number;
}

@Injectable()
export class RateLimitGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private redis: RedisService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const rateLimitConfig = this.reflector.get<RateLimitConfig>(
      RATE_LIMIT_KEY,
      context.getHandler(),
    );

    if (!rateLimitConfig) {
      return true; // No rate limit configured
    }

    const request = context.switchToHttp().getRequest();
    const userId = request.user?.id;
    const ip = request.ip || request.connection.remoteAddress;

    // Use userId if authenticated, otherwise use IP
    const identifier = userId || ip;
    const key = `rate_limit:${identifier}:${context.getHandler().name}`;

    const current = await this.redis.getClient().incr(key);

    if (current === 1) {
      // First request in window, set expiration
      await this.redis
        .getClient()
        .expire(key, Math.ceil(rateLimitConfig.windowMs / 1000));
    }

    if (current > rateLimitConfig.requests) {
      const ttl = await this.redis.getClient().ttl(key);
      throw new HttpException(
        {
          statusCode: HttpStatus.TOO_MANY_REQUESTS,
          message: "Too many requests",
          error: "Rate limit exceeded",
          retryAfter: ttl,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    // Add rate limit headers
    const response = context.switchToHttp().getResponse();
    response.setHeader("X-RateLimit-Limit", rateLimitConfig.requests);
    response.setHeader(
      "X-RateLimit-Remaining",
      Math.max(0, rateLimitConfig.requests - current),
    );
    response.setHeader(
      "X-RateLimit-Reset",
      new Date(
        Date.now() + (await this.redis.getClient().ttl(key)) * 1000,
      ).toISOString(),
    );

    return true;
  }
}
