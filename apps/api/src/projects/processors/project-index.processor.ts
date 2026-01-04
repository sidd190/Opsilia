import { Worker } from "bullmq";
import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from "@nestjs/common";
import { TypesenseService } from "../../typesense/typesense.service";
import { PrismaService } from "../../database/prisma.service";
import { PermanentJobError } from "../../common/errors/permanent-job.error";
import { truncateUnicode } from "../../common/utils/string-truncate";

@Injectable()
export class ProjectIndexProcessor implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ProjectIndexProcessor.name);
  private worker: Worker;

  constructor(
    private typesense: TypesenseService,
    private prisma: PrismaService,
  ) {}

  onModuleInit() {
    // Initialize worker to process project indexing jobs
    this.worker = new Worker(
      "project-index",
      async (job) => {
        const { projectId } = job.data;
        if (!projectId || typeof projectId !== "string") {
          throw new PermanentJobError(
            "Invalid job data: projectId is required and must be a string",
          );
        }
        const startTime = Date.now();

        this.logger.debug(
          `Processing project index job for project ${projectId}`,
        );

        try {
          // Fetch fresh data from database
          const dbStartTime = Date.now();
          const project = await this.prisma.project.findUnique({
            where: { id: projectId },
            include: {
              user: {
                select: {
                  id: true,
                  name: true,
                  avatar: true,
                },
              },
            },
          });
          const dbDuration = Date.now() - dbStartTime;

          if (!project) {
            throw new PermanentJobError(`Project ${projectId} not found`);
          }

          // Index in Typesense
          const indexStartTime = Date.now();
          await this.typesense.indexProject({
            id: project.id,
            name: project.name,
            description: project.description || undefined,
            // Limit README size to 5000 Unicode characters for better search performance
            // Using Unicode-aware truncation to prevent splitting multi-byte characters
            readme: project.readme
              ? truncateUnicode(project.readme, 5000)
              : undefined,
            userId: project.userId,
            userName: project.user?.name || undefined,
            userAvatar: project.user?.avatar || undefined,
            url: project.url || undefined,
            repoUrl: project.repoUrl || undefined,
            languages: project.languages || [],
            technologies: project.technologies || [],
            stars: project.stars || 0,
            forks: project.forks || 0,
            sourceType: project.sourceType,
            complexityScore: project.complexityScore || undefined,
            qualityScore: project.qualityScore || undefined,
            status: project.status,
            featured: project.featured,
            createdAt: project.createdAt,
          });
          const indexDuration = Date.now() - indexStartTime;

          const totalDuration = Date.now() - startTime;
          this.logger.debug(
            `[PERF] Project index job completed in ${totalDuration}ms (DB: ${dbDuration}ms, Typesense: ${indexDuration}ms) for project ${projectId}`,
          );
        } catch (error: any) {
          const duration = Date.now() - startTime;
          this.logger.error(
            `[PERF] Project index job failed after ${duration}ms for project ${projectId}: ${error.message}`,
            error.stack,
          );

          // Don't retry permanent failures (e.g., project not found)
          if (error instanceof PermanentJobError) {
            this.logger.warn(
              `Permanent failure detected for project ${projectId}, job will not be retried: ${error.message}`,
            );
            // Return without throwing to mark job as completed (not failed)
            // This prevents BullMQ from retrying the job
            return;
          }

          // Re-throw transient errors to trigger retry mechanism
          throw error;
        }
      },
      {
        connection: {
          host: process.env.REDIS_HOST || "localhost",
          port: parseInt(process.env.REDIS_PORT || "6379"),
          maxRetriesPerRequest: null,
        },
        concurrency: 10, // Process up to 10 project indexing jobs concurrently
      },
    );

    // Handle job events
    this.worker.on("completed", (job) => {
      this.logger.debug(`Project index job ${job.id} completed`);
    });

    this.worker.on("failed", (job, err) => {
      this.logger.error(
        `Project index job ${job?.id} failed: ${err.message}`,
        err.stack,
      );
    });

    this.logger.log("Project index processor started");
  }

  async onModuleDestroy() {
    if (this.worker) {
      await this.worker.close();
      this.logger.log("Project index processor stopped");
    }
  }
}
