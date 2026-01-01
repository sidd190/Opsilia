import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from "@nestjs/common";
import { Worker } from "bullmq";
import { StorageService } from "./storage.service";

@Injectable()
export class StorageDeleteProcessor implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(StorageDeleteProcessor.name);
  private worker: Worker;

  constructor(private storageService: StorageService) {}

  onModuleInit() {
    // Initialize worker to process file deletion jobs
    this.worker = new Worker(
      "file-delete",
      async (job) => {
        const { url } = job.data;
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
          port: parseInt(process.env.REDIS_PORT || "6379"),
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

  onModuleDestroy() {
    if (this.worker) {
      this.worker.close();
      this.logger.log("File deletion processor stopped");
    }
  }
}

