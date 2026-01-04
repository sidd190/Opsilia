import { Injectable, Logger, OnModuleDestroy } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Queue } from "bullmq";

export interface UploadJobData {
  fileBuffer: Buffer | number[]; // Can be Buffer or array (for serialization)
  fileName: string;
  mimeType: string;
  folder: string;
  userId: string;
  originalSize: number;
}

export interface UploadJobStatus {
  id: string;
  state: string;
  progress: number | object | string | boolean;
  fileName: string;
  mimeType: string;
  folder: string;
  userId: string;
  originalSize: number;
  result?: any;
  failedReason?: string;
}

@Injectable()
export class UploadQueue implements OnModuleDestroy {
  private readonly logger = new Logger(UploadQueue.name);
  private readonly queue: Queue<UploadJobData>;

  constructor(private configService: ConfigService) {
    const redisConnection = {
      host: this.configService.get<string>("REDIS_HOST") || "localhost",
      port: parseInt(this.configService.get<string>("REDIS_PORT") || "6379", 10),
      maxRetriesPerRequest: null,
    };

    this.queue = new Queue<UploadJobData>("file-upload", {
      connection: redisConnection,
    });

    this.logger.log("Upload queue initialized");
  }

  /**
   * Add an upload job to the queue
   */
  async addUploadJob(data: UploadJobData): Promise<string> {
    try {
      // Ensure buffer is properly serialized (convert to array for JSON serialization)
      const serializedData = {
        ...data,
        fileBuffer: data.fileBuffer instanceof Buffer 
          ? Array.from(data.fileBuffer) // Convert Buffer to array for serialization
          : data.fileBuffer,
      };

      const job = await this.queue.add(
        "process-upload",
        serializedData,
        {
          attempts: 3,
          backoff: {
            type: "exponential",
            delay: 2000,
          },
          removeOnComplete: {
            age: 3600, // Keep completed jobs for 1 hour
            count: 1000, // Keep last 1000 completed jobs
          },
          removeOnFail: {
            age: 86400, // Keep failed jobs for 24 hours for debugging
          },
        },
      );

      if (!job.id) {
        throw new Error("Job ID is unexpectedly undefined");
      }
      this.logger.debug(`Upload job ${job.id} queued for file: ${data.fileName}`);
      return job.id;
    } catch (error) {
      this.logger.error(
        `Failed to queue upload job: ${error instanceof Error ? error.message : String(error)}`,
      );
      throw error;
    }
  }

  /**
   * Get job status
   */
  async getJobStatus(jobId: string): Promise<UploadJobStatus | null> {
    try {
      const job = await this.queue.getJob(jobId);
      if (!job) {
        return null;
      }

      if (!job.id) {
        throw new Error("Job ID is unexpectedly undefined");
      }

      const state = await job.getState();
      const progress = job.progress;

      return {
        id: job.id,
        state,
        progress,
        fileName: job.data.fileName,
        mimeType: job.data.mimeType,
        folder: job.data.folder,
        userId: job.data.userId,
        originalSize: job.data.originalSize,
        result: job.returnvalue,
        failedReason: job.failedReason,
      };
    } catch (error) {
      this.logger.error(
        `Failed to get job status: ${error instanceof Error ? error.message : String(error)}`,
      );
      return null;
    }
  }

  async onModuleDestroy() {
    if (this.queue) {
      await this.queue.close();
      this.logger.log("Upload queue closed");
    }
  }
}

