import { Injectable } from "@nestjs/common";
import { Queue, Job } from "bullmq";
import { queueConfig, QUEUE_NAMES } from "./config";

export interface ProjectSubmissionData {
  userId: string;
  title: string;
  tagline?: string;
  description: string;
  categories: string[];
  techStack: string[];
  websiteUrl?: string;
  githubUrl?: string;
  logoFile: {
    buffer: Buffer;
    originalname: string;
    mimetype: string;
    size: number;
  };
  imageFiles: Array<{
    buffer: Buffer;
    originalname: string;
    mimetype: string;
    size: number;
  }>;
}

@Injectable()
export class ProjectQueueService {
  private projectQueue: Queue;

  constructor() {
    this.projectQueue = new Queue(QUEUE_NAMES.PROJECT_SUBMISSION, queueConfig);
  }

  /**
   * Queue a project submission for processing
   */
  async queueProjectSubmission(data: ProjectSubmissionData) {
    const job = await this.projectQueue.add("create-project", data, {
      attempts: 3,
      backoff: {
        type: "exponential",
        delay: 2000,
      },
      removeOnComplete: false, // Keep for status polling
      removeOnFail: false,
    });

    return {
      jobId: job.id,
      status: "queued",
    };
  }

  /**
   * Get job status
   */
  async getJobStatus(jobId: string) {
    const job = await this.projectQueue.getJob(jobId);

    if (!job) {
      return null;
    }

    const state = await job.getState();
    const progress = job.progress;

    return {
      id: job.id,
      state, // 'waiting', 'active', 'completed', 'failed'
      progress, // 0-100
      result: job.returnvalue,
      failedReason: job.failedReason,
    };
  }

  async close() {
    await this.projectQueue.close();
  }
}
