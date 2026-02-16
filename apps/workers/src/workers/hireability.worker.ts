import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Logger, Inject } from "@nestjs/common";
import { Job } from "bullmq";
import { QUEUE_NAMES, HireabilityAnalysisJob } from "../queues";
import { HireabilityService } from "../services/hireability.service";

@Processor(QUEUE_NAMES.HIREABILITY_ANALYSIS, {
  concurrency: parseInt(process.env.HIREABILITY_WORKER_CONCURRENCY || "3"),
  removeOnComplete: { count: 100 },
  removeOnFail: { count: 50 },
})
export class HireabilityWorker extends WorkerHost {
  private readonly logger = new Logger(HireabilityWorker.name);
  private processedJobs = 0;
  private failedJobs = 0;
  private totalProcessingTime = 0;

  constructor(
    @Inject(HireabilityService)
    private readonly hireabilityService: HireabilityService,
  ) {
    super();
    this.logger.log(
      " Real-time hireability worker started with LLM analysis and README processing",
      {
        queue: QUEUE_NAMES.HIREABILITY_ANALYSIS,
        concurrency: parseInt(
          process.env.HIREABILITY_WORKER_CONCURRENCY || "3",
        ),
        llmEnabled: true,
        readmeAnalysis: true,
        realTimeSnapshots: true,
      },
    );
  }

  async process(job: Job<HireabilityAnalysisJob>): Promise<any> {
    return await this.hireabilityService.processHireabilityAnalysis(job.data);
  }

  onCompleted(job: Job<HireabilityAnalysisJob>, result: any) {
    this.processedJobs++;
    if (result?.processingTime) {
      this.totalProcessingTime += result.processingTime;
    }

    this.logger.log(
      ` Hireability analysis job ${job.id} completed successfully`,
      {
        userId: job.data?.userId,
        processingTime: result?.processingTime,
        overallScore: result?.data?.overallScore,
        success: result?.success,
        totalProcessed: this.processedJobs,
        averageProcessingTime:
          this.processedJobs > 0
            ? Math.round(this.totalProcessingTime / this.processedJobs)
            : 0,
      },
    );
  }

  onFailed(job: Job<HireabilityAnalysisJob> | undefined, error: Error) {
    this.failedJobs++;
    this.logger.error(` Hireability analysis job ${job?.id} failed`, {
      userId: job?.data?.userId,
      error: error.message,
      stack: error.stack,
      totalFailed: this.failedJobs,
      failureRate:
        (
          (this.failedJobs / (this.processedJobs + this.failedJobs)) *
          100
        ).toFixed(2) + "%",
    });
  }
}
