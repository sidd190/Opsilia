import { Controller, Get, HttpStatus, HttpException } from "@nestjs/common";
import { PrismaService } from "../database/prisma.service";
import { RedisService } from "../redis/redis.service";

@Controller("health")
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  @Get()
  async check() {
    const checks = {
      database: await this.checkDatabase(),
      redis: await this.checkRedis(),
    };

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
