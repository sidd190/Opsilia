import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import * as Minio from "minio";
import * as http from "http";
import * as https from "https";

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
  private warnedAboutRootCredentials = false;
  private readonly httpAgent = new http.Agent({
    timeout: 5000,
    keepAlive: true,
  });
  private readonly httpsAgent = new https.Agent({
    timeout: 5000,
    keepAlive: true,
  });

  constructor(private configService: ConfigService) {}

  /**
   * Get credentials for health checks
   * Uses dedicated health check credentials if available (principle of least privilege),
   * otherwise falls back to root credentials (for backward compatibility)
   */
  private getHealthCheckCredentials(): {
    accessKey: string;
    secretKey: string;
  } {
    // Prefer dedicated health check credentials (read-only access)
    const healthAccessKey = this.configService.get<string>(
      "MINIO_HEALTH_ACCESS_KEY",
    );
    const healthSecretKey = this.configService.get<string>(
      "MINIO_HEALTH_SECRET_KEY",
    );

    if (healthAccessKey && healthSecretKey) {
      return {
        accessKey: healthAccessKey,
        secretKey: healthSecretKey,
      };
    }

    // Fall back to root credentials (for backward compatibility)
    // Log a warning once to encourage using dedicated health credentials
    if (!this.warnedAboutRootCredentials) {
      this.logger.warn(
        "Using root credentials for health checks. Consider setting MINIO_HEALTH_ACCESS_KEY and MINIO_HEALTH_SECRET_KEY for better security (principle of least privilege).",
      );
      this.warnedAboutRootCredentials = true;
    }

    return {
      accessKey: this.configService.getOrThrow<string>("MINIO_ROOT_USER"),
      secretKey: this.configService.getOrThrow<string>("MINIO_ROOT_PASSWORD"),
    };
  }

  /**
   * Check health of MinIO cluster
   * Tests connection, bucket existence, and basic operations
   * Uses dedicated health check credentials if available (read-only access),
   * otherwise falls back to root credentials for backward compatibility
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

    const credentials = this.getHealthCheckCredentials();

    try {
      // Create temporary client for health check with reusable agent
      const healthClient = new Minio.Client({
        endPoint: endpoint,
        port,
        useSSL,
        accessKey: credentials.accessKey,
        secretKey: credentials.secretKey,
        transportAgent: useSSL ? this.httpsAgent : this.httpAgent,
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
    const credentials = this.getHealthCheckCredentials();

    const healthChecks = await Promise.allSettled(
      nodes.map(async (node) => {
        const [hostRaw, portStr] = node.split(":");
        const host = hostRaw?.trim() || "";

        if (!host) {
          return {
            healthy: false,
            endpoint: "unknown",
            port: 0,
            bucketExists: false,
            error: `Invalid node format: missing host in "${node}"`,
            responseTime: 0,
          } as MinIOHealthStatus;
        }

        const port = portStr ? parseInt(portStr, 10) : 9000;

        if (isNaN(port) || port < 1 || port > 65535) {
          return {
            healthy: false,
            endpoint: host,
            port: 0,
            bucketExists: false,
            error: `Invalid port in node configuration: "${node}" (port must be between 1 and 65535)`,
            responseTime: 0,
          } as MinIOHealthStatus;
        }

        const startTime = Date.now();

        try {
          const nodeClient = new Minio.Client({
            endPoint: host,
            port,
            useSSL,
            accessKey: credentials.accessKey,
            secretKey: credentials.secretKey,
            transportAgent: useSSL ? this.httpsAgent : this.httpAgent,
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
      result.status === "fulfilled"
        ? result.value
        : ({
            healthy: false,
            endpoint: "unknown",
            port: 9000,
            bucketExists: false,
            error: result.reason?.message || "Unknown error",
          } as MinIOHealthStatus),
    );
  }
}
