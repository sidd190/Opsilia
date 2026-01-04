import {
  Controller,
  Get,
  HttpStatus,
  HttpException,
  UseGuards,
} from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from "@nestjs/swagger";
import { PrismaService } from "../database/prisma.service";
import { RedisService } from "../redis/redis.service";
import { MinIOHealthService } from "../storage/services/minio-health.service";
import { Public } from "../auth/decorators/public.decorator";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { RolesGuard } from "../auth/guards/roles.guard";
import { Roles } from "../auth/decorators/roles.decorator";

@ApiTags("health")
@Controller("health")
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly minioHealth: MinIOHealthService,
  ) {}

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("ADMIN")
  @Get("database/pool")
  @ApiBearerAuth()
  @ApiOperation({
    summary: "Get database connection pool metrics (admin only)",
  })
  @ApiResponse({
    status: 401,
    description: "Unauthorized - Invalid or missing authentication token",
  })
  @ApiResponse({
    status: 403,
    description: "Forbidden - Requires ADMIN role",
  })
  @ApiResponse({
    status: 404,
    description: "Database connection pool metrics not available",
  })
  @ApiResponse({
    status: 200,
    description: "Connection pool metrics",
    schema: {
      type: "object",
      properties: {
        primary: {
          type: "object",
          properties: {
            connected: { type: "boolean" },
            responseTime: { type: "string" },
            error: { type: "string" },
          },
        },
        readReplica: {
          type: "object",
          nullable: true,
          properties: {
            connected: { type: "boolean" },
            responseTime: { type: "string" },
            error: { type: "string" },
          },
        },
      },
    },
  })
  async getConnectionPoolMetrics() {
    return await this.prisma.getConnectionPoolMetrics();
  }

  @Public()
  @Get()
  @ApiOperation({ summary: "Health check endpoint" })
  @ApiResponse({
    status: 200,
    description: "All services are healthy",
    schema: {
      type: "object",
      required: ["status", "timestamp", "uptime", "checks"],
      properties: {
        status: { type: "string", example: "ok" },
        timestamp: { type: "string", example: "2024-01-01T00:00:00.000Z" },
        uptime: { type: "number", example: 12345.67 },
        checks: {
          type: "object",
          properties: {
            database: {
              type: "object",
              properties: {
                status: { type: "string", example: "healthy" },
                responseTime: { type: "string", example: "5ms" },
              },
            },
            redis: {
              type: "object",
              properties: {
                status: { type: "string", example: "healthy" },
                responseTime: { type: "string", example: "2ms" },
              },
            },
          },
        },
      },
    },
  })
  @ApiResponse({
    status: 503,
    description: "One or more services are unhealthy or health check failed",
    schema: {
      oneOf: [
        {
          type: "object",
          required: ["status", "timestamp", "uptime", "checks"],
          properties: {
            status: { type: "string", example: "degraded" },
            timestamp: { type: "string", example: "2024-01-01T00:00:00.000Z" },
            uptime: { type: "number", example: 12345.67 },
            checks: {
              type: "object",
              properties: {
                database: {
                  oneOf: [
                    {
                      type: "object",
                      required: ["status", "error"],
                      properties: {
                        status: { type: "string", example: "unhealthy" },
                        error: {
                          type: "string",
                          example: "Connection timeout",
                        },
                      },
                    },
                    {
                      type: "object",
                      required: ["status", "responseTime"],
                      properties: {
                        status: { type: "string", example: "healthy" },
                        responseTime: { type: "string", example: "5ms" },
                      },
                    },
                  ],
                },
                redis: {
                  oneOf: [
                    {
                      type: "object",
                      required: ["status", "error"],
                      properties: {
                        status: { type: "string", example: "unhealthy" },
                        error: {
                          type: "string",
                          example: "Connection refused",
                        },
                      },
                    },
                    {
                      type: "object",
                      required: ["status", "responseTime"],
                      properties: {
                        status: { type: "string", example: "healthy" },
                        responseTime: { type: "string", example: "2ms" },
                      },
                    },
                  ],
                },
                storage: {
                  oneOf: [
                    {
                      type: "object",
                      required: ["status", "error"],
                      properties: {
                        status: { type: "string", example: "unhealthy" },
                        error: {
                          type: "string",
                          example: "Connection timeout",
                        },
                      },
                    },
                    {
                      type: "object",
                      required: ["status", "responseTime"],
                      properties: {
                        status: { type: "string", example: "healthy" },
                        responseTime: { type: "string", example: "10ms" },
                        bucketExists: { type: "boolean", example: true },
                      },
                    },
                  ],
                },
              },
            },
          },
        },
        {
          type: "object",
          required: ["status", "timestamp", "uptime", "error"],
          properties: {
            status: { type: "string", example: "degraded" },
            timestamp: { type: "string", example: "2024-01-01T00:00:00.000Z" },
            uptime: { type: "number", example: 12345.67 },
            error: { type: "string", example: "Health check timeout" },
          },
        },
      ],
    },
  })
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
        Promise.all([
          this.checkDatabase(),
          this.checkRedis(),
          this.checkStorage(),
        ]).then(([database, redis, storage]) => ({
          database,
          redis,
          storage,
        })),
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

  private async checkStorage() {
    try {
      const start = Date.now();
      const healthStatus = await this.minioHealth.checkHealth();
      const responseTime = Date.now() - start;

      if (!healthStatus.healthy) {
        return {
          status: "unhealthy",
          error: healthStatus.error || "MinIO health check failed",
        };
      }

      return {
        status: "healthy",
        responseTime: `${responseTime}ms`,
        bucketExists: healthStatus.bucketExists,
      };
    } catch (error) {
      return {
        status: "unhealthy",
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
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
