import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from "@nestjs/common";
import { Worker } from "bullmq";
import { StorageService } from "./storage.service";

@Injectable()
export class StorageDeleteProcessor implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(StorageDeleteProcessor.name);
  private worker: Worker;

  constructor(private storageService: StorageService) {}

  onModuleInit() {
    // Validate Redis port configuration
    const port = parseInt(process.env.REDIS_PORT || "6379", 10);
    if (isNaN(port) || port < 1 || port > 65535) {
      throw new Error(
        `Invalid REDIS_PORT: ${process.env.REDIS_PORT}. Must be a number between 1 and 65535.`,
      );
    }

    // Initialize worker to process file deletion jobs
    this.worker = new Worker(
      "file-delete",
      async (job) => {
        const { url } = job.data;
        if (!url) {
          throw new Error(`Invalid job data: missing url field`);
        }
        const startTime = Date.now();

        this.logger.debug(`Processing file deletion job for URL: ${url}`);

        try {
          // Delete file using storage service
          const deleteStartTime = Date.now();
          await this.storageService.deleteFileByUrl(url);
          const deleteDuration = Date.now() - deleteStartTime;

          const totalDuration = Date.now() - startTime;
          this.logger.log(
            `[PERF] File deletion job completed in ${totalDuration}ms (delete: ${deleteDuration}ms) for URL: ${url}`,
          );
        } catch (error: any) {
          const duration = Date.now() - startTime;
          this.logger.error(
            `[PERF] File deletion job failed after ${duration}ms for URL ${url}: ${error.message}`,
            error.stack,
          );
          throw error; // Re-throw to trigger retry mechanism
        }
      },
      {
        connection: {
          host: process.env.REDIS_HOST || "localhost",
          port,
          // maxRetriesPerRequest: null is required for BullMQ to prevent connection issues
          // when Redis is used in blocking operations (e.g., BLPOP, BRPOP)
          maxRetriesPerRequest: null,
        },
        concurrency: 10, // Process up to 10 deletion jobs concurrently
      },
    );

    // Handle job events
    this.worker.on("completed", (job) => {
      this.logger.debug(`File deletion job ${job.id} completed`);
    });

    this.worker.on("failed", (job, err) => {
      this.logger.error(
        `File deletion job ${job?.id} failed: ${err.message}`,
        err.stack,
      );
    });

    this.logger.log("File deletion processor started");
  }

  async onModuleDestroy() {
    if (this.worker) {
      await this.worker.close();
      this.logger.log("File deletion processor stopped");
    }
  }
}
