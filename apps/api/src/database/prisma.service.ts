import {
  Injectable,
  OnModuleDestroy,
  OnModuleInit,
  Logger,
} from "@nestjs/common";
import { PrismaClient } from "@repo/database";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import { ConfigService } from "@nestjs/config";

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);
  private readonly readReplica: PrismaClient | null = null;
  private readonly pool: pg.Pool;
  private readonly replicaPool: pg.Pool | null = null;

  constructor(private configService: ConfigService) {
    // Parse connection pool settings from DATABASE_URL
    const databaseUrl = configService.get<string>("DATABASE_URL") || "";
    const readReplicaUrl = configService.get<string>("READ_REPLICA_URL");

    // Extract connection limit and pool timeout from URL if present
    const urlParams = new URLSearchParams(databaseUrl.split("?")[1] || "");
    const connectionLimit = parseInt(
      urlParams.get("connection_limit") || "20",
      10,
    );
    const poolTimeout = parseInt(urlParams.get("pool_timeout") || "20", 10);

    // Configure logging based on environment
    // Set PRISMA_LOG_QUERIES=true to enable query logging in any environment
    const logQueries =
      process.env.PRISMA_LOG_QUERIES === "true" ||
      (process.env.NODE_ENV === "development" &&
        process.env.PRISMA_LOG_QUERIES !== "false");

    // Create connection pool and adapter for primary database
    const pool = new pg.Pool({
      connectionString: databaseUrl,
      max: connectionLimit,
      idleTimeoutMillis: poolTimeout * 1000,
    });
    const adapter = new PrismaPg(pool);

    super({
      adapter,
      log: logQueries ? ["query", "error", "warn"] : ["error", "warn"],
    });

    this.pool = pool;

    // Initialize read replica if configured
    if (readReplicaUrl) {
      const replicaPool = new pg.Pool({
        connectionString: readReplicaUrl,
        max: connectionLimit,
        idleTimeoutMillis: poolTimeout * 1000,
      });
      const replicaAdapter = new PrismaPg(replicaPool);

      this.readReplica = new PrismaClient({
        adapter: replicaAdapter,
        log: logQueries ? ["query", "error", "warn"] : ["error", "warn"],
      });

      this.replicaPool = replicaPool;

      this.logger.log(
        `Read replica configured. Connection limit: ${connectionLimit}, Pool timeout: ${poolTimeout}s`,
      );
    } else {
      this.logger.log(
        `Single database configured. Connection limit: ${connectionLimit}, Pool timeout: ${poolTimeout}s`,
      );
    }
  }

  async onModuleInit() {
    await this.$connect();
    if (this.readReplica) {
      await this.readReplica.$connect();
    }
    this.logger.log("Database connection pool initialized");
  }

  async onModuleDestroy() {
    await this.$disconnect();
    await this.pool.end();
    if (this.readReplica) {
      await this.readReplica.$disconnect();
    }
    if (this.replicaPool) {
      await this.replicaPool.end();
    }
    this.logger.log("Database connection pool closed");
  }

  /**
   * Get read replica client for read-only operations
   * Falls back to primary if read replica is not configured
   */
  getReadReplica(): PrismaClient {
    return this.readReplica || this;
  }

  /**
   * Get connection pool metrics
   * Note: Prisma doesn't expose direct pool metrics, but we can track query performance
   */
  async getConnectionPoolMetrics() {
    // Test read replica independently so its status is accurate regardless of primary status
    let replicaMetrics = null;
    if (this.readReplica) {
      const replicaStartTime = Date.now();
      try {
        await this.readReplica.$queryRaw`SELECT 1`;
        replicaMetrics = {
          connected: true,
          responseTime: `${Date.now() - replicaStartTime}ms`,
        };
      } catch (replicaError) {
        replicaMetrics = {
          connected: false,
          error:
            replicaError instanceof Error
              ? replicaError.message
              : String(replicaError),
        };
      }
    }

    // Test primary connection
    const startTime = Date.now();
    try {
      // Simple query to test connection
      await this.$queryRaw`SELECT 1`;
      const responseTime = Date.now() - startTime;

      return {
        primary: {
          connected: true,
          responseTime: `${responseTime}ms`,
        },
        readReplica: replicaMetrics,
      };
    } catch (error) {
      return {
        primary: {
          connected: false,
          error: error instanceof Error ? error.message : String(error),
        },
        readReplica: replicaMetrics,
      };
    }
  }
}
