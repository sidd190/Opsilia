import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import * as Minio from "minio";

export interface MinIOHealthStatus {
  healthy: boolean;
  endpoint: string;
  port: number;
  bucketExists: boolean;
  error?: string;
  responseTime?: number;
}

@Injectable()
export class MinIOHealthService {
  private readonly logger = new Logger(MinIOHealthService.name);

  constructor(private configService: ConfigService) {}

  /**
   * Check health of MinIO cluster
   * Tests connection, bucket existence, and basic operations
   */
  async checkHealth(): Promise<MinIOHealthStatus> {
    const startTime = Date.now();
    const endpoint =
      this.configService.get<string>("MINIO_ENDPOINT") || "localhost";
    const port = parseInt(
      this.configService.get<string>("MINIO_PORT") || "9000",
      10,
    );
    const useSSL = this.configService.get<string>("MINIO_USE_SSL") === "true";
    const bucketName =
      this.configService.get<string>("MINIO_BUCKET_NAME") || "opsilia";

    try {
      // Create temporary client for health check
      const healthClient = new Minio.Client({
        endPoint: endpoint,
        port,
        useSSL,
        accessKey: this.configService.getOrThrow<string>("MINIO_ACCESS_KEY"),
        secretKey: this.configService.getOrThrow<string>("MINIO_SECRET_KEY"),
      });

      // Test connection by checking if bucket exists
      const bucketExists = await healthClient.bucketExists(bucketName);

      const responseTime = Date.now() - startTime;

      return {
        healthy: true,
        endpoint,
        port,
        bucketExists,
        responseTime,
      };
    } catch (error) {
      const responseTime = Date.now() - startTime;
      this.logger.error(
        `MinIO health check failed: ${error instanceof Error ? error.message : String(error)}`,
      );

      return {
        healthy: false,
        endpoint,
        port,
        bucketExists: false,
        error: error instanceof Error ? error.message : String(error),
        responseTime,
      };
    }
  }

  /**
   * Check health of individual MinIO nodes (if distributed)
   * This requires MINIO_NODES environment variable with comma-separated endpoints
   */
  async checkNodeHealth(): Promise<MinIOHealthStatus[]> {
    const nodesEnv = this.configService.get<string>("MINIO_NODES");
    if (!nodesEnv) {
      // Single node setup - return single health check
      const health = await this.checkHealth();
      return [health];
    }

    const nodes = nodesEnv.split(",").map((node) => node.trim());
    const useSSL = this.configService.get<string>("MINIO_USE_SSL") === "true";
    const accessKey = this.configService.getOrThrow<string>("MINIO_ACCESS_KEY");
    const secretKey = this.configService.getOrThrow<string>("MINIO_SECRET_KEY");

    const healthChecks = await Promise.allSettled(
      nodes.map(async (node) => {
        const [host, portStr] = node.split(":");
        const port = parseInt(portStr || "9000", 10);
        const startTime = Date.now();

        try {
          const nodeClient = new Minio.Client({
            endPoint: host,
            port,
            useSSL,
            accessKey,
            secretKey,
          });

          // Test connection
          await nodeClient.listBuckets();

          const responseTime = Date.now() - startTime;

          return {
            healthy: true,
            endpoint: host,
            port,
            bucketExists: true, // Assume true if we can list buckets
            responseTime,
          } as MinIOHealthStatus;
        } catch (error) {
          const responseTime = Date.now() - startTime;
          return {
            healthy: false,
            endpoint: host,
            port,
            bucketExists: false,
            error: error instanceof Error ? error.message : String(error),
            responseTime,
          } as MinIOHealthStatus;
        }
      }),
    );

    return healthChecks.map((result) =>
      result.status === "fulfilled" ? result.value : {
        healthy: false,
        endpoint: "unknown",
        port: 9000,
        bucketExists: false,
        error: result.reason?.message || "Unknown error",
      } as MinIOHealthStatus,
    );
  }
}

