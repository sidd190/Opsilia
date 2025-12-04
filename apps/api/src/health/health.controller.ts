import { Controller, Get, HttpStatus, HttpException } from "@nestjs/common";
import { PrismaService } from "../database/prisma.service";
import { RedisService } from "../redis/redis.service";
import { Public } from "../auth/decorators/public.decorator";

@Controller("health")
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  @Public()
  @Get()
  async check() {
    const HEALTH_CHECK_TIMEOUT = 5000;

    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(
        () => reject(new Error("Health check timeout")),
        HEALTH_CHECK_TIMEOUT,
      ),
    );

    try {
      const checks = await Promise.race([
        Promise.all([this.checkDatabase(), this.checkRedis()]).then(
          ([database, redis]) => ({ database, redis }),
        ),
        timeoutPromise,
      ]);

      const allHealthy = Object.values(checks).every(
        (check) => check.status === "healthy",
      );

      const response = {
        status: allHealthy ? "ok" : "degraded",
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        checks,
      };

      if (!allHealthy) {
        throw new HttpException(response, HttpStatus.SERVICE_UNAVAILABLE);
      }

      return response;
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      throw new HttpException(
        {
          status: "degraded",
          timestamp: new Date().toISOString(),
          uptime: process.uptime(),
          error: error instanceof Error ? error.message : "Unknown error",
        },
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
  }

  private async checkDatabase() {
    return this.checkService(() => this.prisma.$queryRaw`SELECT 1`);
  }

  private async checkRedis() {
    return this.checkService(() => this.redis.getClient().ping());
  }

  private async checkService(checkFn: () => Promise<unknown>) {
    try {
      const start = Date.now();
      await checkFn();
      const responseTime = Date.now() - start;
      return {
        status: "healthy",
        responseTime: `${responseTime}ms`,
      };
    } catch (error) {
      return {
        status: "unhealthy",
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }
}
