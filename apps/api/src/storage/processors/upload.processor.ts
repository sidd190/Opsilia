import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from "@nestjs/common";
import { Worker } from "bullmq";
import { StorageService } from "../storage.service";
import { UploadJobData } from "../queues/upload.queue";

@Injectable()
export class UploadProcessor implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(UploadProcessor.name);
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

    // Initialize worker to process upload jobs
    this.worker = new Worker<UploadJobData>(
      "file-upload",
      async (job) => {
        const { fileBuffer, fileName, mimeType, folder, userId, originalSize } =
          job.data;
        const startTime = Date.now();

        this.logger.debug(
          `Processing upload job ${job.id} for file: ${fileName} (${(originalSize / 1024).toFixed(1)}KB)`,
        );

        try {
          // Ensure fileBuffer is a Buffer (BullMQ may deserialize it as an array)
          let buffer: Buffer;
          if (Buffer.isBuffer(fileBuffer)) {
            buffer = fileBuffer;
          } else if (Array.isArray(fileBuffer)) {
            buffer = Buffer.from(fileBuffer);
          } else {
            throw new Error(`Invalid file buffer type: ${typeof fileBuffer}`);
          }

          // Validate buffer is not empty
          if (!buffer || buffer.length === 0) {
            throw new Error("File buffer is empty or missing");
          }

          // Convert buffer back to Express.Multer.File-like object
          const file: Express.Multer.File = {
            fieldname: "file",
            originalname: fileName,
            encoding: "7bit",
            mimetype: mimeType,
            size: originalSize,
            buffer: buffer,
            destination: "",
            filename: fileName,
            path: "",
            stream: null as any,
          };

          // Process upload based on folder type
          let url: string;
          if (folder === "avatars") {
            // Use optimized upload for avatars
            url = await this.storageService.uploadOptimizedAvatar(file, folder);
          } else {
            // Use regular upload for other folders
            url = await this.storageService.uploadFile(file, folder);
          }

          const duration = Date.now() - startTime;
          const finalSize = fileBuffer.length;
          const compressionRatio = originalSize > 0
            ? ((1 - finalSize / originalSize) * 100).toFixed(1)
            : "0";

          this.logger.log(
            `[PERF] Upload job ${job.id} completed in ${duration}ms: ` +
              `Original: ${(originalSize / 1024).toFixed(1)}KB, ` +
              `Final: ${(finalSize / 1024).toFixed(1)}KB (${compressionRatio}% reduction), ` +
              `URL: ${url}`,
          );

          return {
            url,
            fileName,
            size: finalSize,
            mimetype: mimeType,
          };
        } catch (error: any) {
          const duration = Date.now() - startTime;
          this.logger.error(
            `[PERF] Upload job ${job.id} failed after ${duration}ms for file ${fileName}: ${error.message}`,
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
        concurrency: 5, // Process up to 5 upload jobs concurrently
      },
    );

    // Handle job events
    this.worker.on("completed", (job) => {
      this.logger.debug(`Upload job ${job.id} completed`);
    });

    this.worker.on("failed", (job, err) => {
      this.logger.error(
        `Upload job ${job?.id} failed: ${err.message}`,
        err.stack,
      );
    });

    this.worker.on("progress", (job, progress) => {
      this.logger.debug(`Upload job ${job.id} progress: ${progress}%`);
    });

    this.logger.log("Upload processor started");
  }

  async onModuleDestroy() {
    if (this.worker) {
      await this.worker.close();
      this.logger.log("Upload processor stopped");
    }
  }
}

