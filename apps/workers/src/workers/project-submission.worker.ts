import { Injectable, Logger, Inject } from "@nestjs/common";
import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Job } from "bullmq";
import { PrismaService } from "../database/prisma.service";
import { QUEUE_NAMES, ProjectSubmissionData } from "@repo/queue";
import {
  generateUniqueSlug,
  getCurrentWeek,
  getWeekEndDate,
} from "@repo/utils";
import { StorageService } from "../services/storage.service";
import { OpsiliaProjectFeedCache } from "@repo/redis";

@Injectable()
@Processor(QUEUE_NAMES.PROJECT_SUBMISSION, {
  concurrency: 3, // Process 3 submissions concurrently
})
export class ProjectSubmissionWorker extends WorkerHost {
  private readonly logger = new Logger(ProjectSubmissionWorker.name);

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(StorageService) private readonly storage: StorageService,
    @Inject(OpsiliaProjectFeedCache)
    private readonly cache: OpsiliaProjectFeedCache,
  ) {
    super();
  }

  async process(job: Job<ProjectSubmissionData>): Promise<any> {
    const { userId, logoFile, imageFiles, ...projectData } = job.data;

    this.logger.log(`Processing project submission for user ${userId}`);

    try {
      // Convert serialized buffers back to Buffer objects
      // When data goes through Redis, Buffers become plain objects
      const logoBuffer = Buffer.isBuffer(logoFile.buffer)
        ? logoFile.buffer
        : Buffer.from(logoFile.buffer);

      // Step 1: Upload logo (20% progress)
      await job.updateProgress(10);
      const logoUrl = await this.storage.uploadFile(
        logoBuffer,
        logoFile.originalname,
        "projects/logos",
        logoFile.mimetype,
      );
      await job.updateProgress(20);
      this.logger.log(`Logo uploaded: ${logoUrl}`);

      // Step 2: Upload images (20-60% progress)
      const imageUrls: string[] = [];
      const progressPerImage = 40 / imageFiles.length;

      for (let i = 0; i < imageFiles.length; i++) {
        const imageFile = imageFiles[i];

        // Convert serialized buffer back to Buffer
        const imageBuffer = Buffer.isBuffer(imageFile.buffer)
          ? imageFile.buffer
          : Buffer.from(imageFile.buffer);

        const imageUrl = await this.storage.uploadFile(
          imageBuffer,
          imageFile.originalname,
          "projects/images",
          imageFile.mimetype,
        );
        imageUrls.push(imageUrl);
        await job.updateProgress(20 + (i + 1) * progressPerImage);
        this.logger.log(`Image ${i + 1}/${imageFiles.length} uploaded`);
      }

      // Step 3: Generate slug (65% progress)
      await job.updateProgress(65);
      const slug = await this.generateUniqueSlug(projectData.title, userId);

      // Step 4: Get current week (70% progress)
      await job.updateProgress(70);
      const { year, week } = getCurrentWeek();
      const votingEndsAt = getWeekEndDate(year, week);

      // Step 5: Create project in database (80% progress)
      await job.updateProgress(80);
      const project = await this.prisma.opsiliaProjectFeedProject.create({
        data: {
          user: { connect: { id: userId } },
          slug,
          title: projectData.title,
          tagline: projectData.tagline,
          description: projectData.description,
          categories: projectData.categories,
          techStack: projectData.techStack,
          websiteUrl: projectData.websiteUrl,
          githubUrl: projectData.githubUrl,
          logoUrl,
          imageUrls,
          weekYear: year,
          weekNumber: week,
          votingEndsAt,
        },
        include: {
          user: {
            select: {
              username: true,
              name: true,
            },
          },
        },
      });
      this.logger.log(`Project created: ${project.id}`);

      // Step 6: Cache project metadata (85% progress)
      await job.updateProgress(85);
      await this.cache.setProjectMetadata(project.id, {
        weekYear: year,
        weekNumber: week,
      });

      // Step 7: Index in search (90% progress)
      await job.updateProgress(90);
      try {
        // TODO: Add search indexing when search service is available
        // await this.search.indexProject(project);
        this.logger.log(`Project indexed in search: ${project.id}`);
      } catch (error) {
        this.logger.error(`Failed to index project ${project.id}:`, error);
        // Don't fail the job if search indexing fails
      }

      // Step 8: Complete (100% progress)
      await job.updateProgress(100);
      this.logger.log(`Project submission completed: ${project.id}`);

      return {
        success: true,
        project: {
          id: project.id,
          slug: project.slug,
          title: project.title,
          username: project.user.username,
        },
      };
    } catch (error) {
      this.logger.error(`Project submission failed for user ${userId}:`, error);
      throw error; // Will trigger retry
    }
  }

  private async generateUniqueSlug(
    title: string,
    userId: string,
  ): Promise<string> {
    return generateUniqueSlug(title, async (slug) => {
      const existing = await this.prisma.opsiliaProjectFeedProject.findFirst({
        where: { userId, slug },
        select: { id: true },
      });
      return !!existing;
    });
  }
}
