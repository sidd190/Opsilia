import { Processor, Worker } from "bullmq";
import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from "@nestjs/common";
import { TypesenseService } from "../typesense/typesense.service";
import { PrismaService } from "../database/prisma.service";

@Injectable()
export class ProfileIndexProcessor implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ProfileIndexProcessor.name);
  private worker: Worker;

  constructor(
    private typesense: TypesenseService,
    private prisma: PrismaService,
  ) {}

  onModuleInit() {
    // Initialize worker to process profile indexing jobs
    this.worker = new Worker(
      "profile-index",
      async (job) => {
        const { userId, profileId } = job.data;
        const startTime = Date.now();

        this.logger.debug(
          `Processing profile index job for user ${userId}, profile ${profileId}`,
        );

        try {
          // Fetch fresh data from database
          const dbStartTime = Date.now();
          const user = await this.prisma.user.findUnique({
            where: { id: userId },
            include: { developerProfile: true },
          });
          const dbDuration = Date.now() - dbStartTime;

          if (!user) {
            throw new Error(`User ${userId} not found`);
          }

          if (!user.developerProfile) {
            throw new Error(`Developer profile not found for user ${userId}`);
          }

          const profile = user.developerProfile;

          // Index in Typesense
          const indexStartTime = Date.now();
          await this.typesense.indexUser({
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            bio: user.bio,
            location: user.location,
            skills: profile.skills || [],
            title: profile.title,
            experience: profile.experience,
            availability: profile.availability,
            githubUsername: user.githubUsername,
            targetRoles: profile.targetRoles || [],
            githubScore: profile.githubScore || 0,
            leetcodeUsername: user.leetcodeUsername,
            leetcodeScore: profile.leetcodeScore || 0,
            hireabilityScore: profile.hireabilityScore || 0,
            combinedScore: profile.combinedScore || 0,
            isPremium: profile.isPremium || false,
            createdAt: user.createdAt,
          });
          const indexDuration = Date.now() - indexStartTime;

          const totalDuration = Date.now() - startTime;
          this.logger.log(
            `[PERF] Profile index job completed in ${totalDuration}ms (DB: ${dbDuration}ms, Typesense: ${indexDuration}ms) for user ${userId}`,
          );
        } catch (error: any) {
          const duration = Date.now() - startTime;
          this.logger.error(
            `[PERF] Profile index job failed after ${duration}ms for user ${userId}: ${error.message}`,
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
        concurrency: 5, // Process up to 5 jobs concurrently
      },
    );

    // Handle job events
    this.worker.on("completed", (job) => {
      this.logger.debug(`Profile index job ${job.id} completed`);
    });

    this.worker.on("failed", (job, err) => {
      this.logger.error(
        `Profile index job ${job?.id} failed: ${err.message}`,
        err.stack,
      );
    });

    this.logger.log("Profile index processor started");
  }

  onModuleDestroy() {
    if (this.worker) {
      this.worker.close();
      this.logger.log("Profile index processor stopped");
    }
  }
}

