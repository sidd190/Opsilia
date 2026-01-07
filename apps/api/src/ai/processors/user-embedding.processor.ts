import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { Worker } from 'bullmq';
import { UserEmbeddingService } from '../services/user-embedding.service';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class UserEmbeddingProcessor implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(UserEmbeddingProcessor.name);
  private worker: Worker;

  constructor(
    private userEmbeddingService: UserEmbeddingService,
    private prisma: PrismaService,
  ) {}

  onModuleInit() {
    const redisConnection = {
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379'),
      maxRetriesPerRequest: null,
    };

    // Configurable worker concurrency
    const concurrency = parseInt(
      process.env.EMBEDDING_WORKER_CONCURRENCY || '5',
      10,
    );

    // Validate concurrency range
    if (concurrency < 1 || concurrency > 50) {
      this.logger.warn(
        `Invalid EMBEDDING_WORKER_CONCURRENCY: ${concurrency}. Must be between 1-50. Using default: 5`
      );
    }

    const validConcurrency = Math.max(1, Math.min(50, concurrency));

    // Application-level rate limiting configuration
    const rateLimitMax = parseInt(process.env.EMBEDDING_RATE_LIMIT_MAX || '100', 10);
    const rateLimitDuration = parseInt(process.env.EMBEDDING_RATE_LIMIT_DURATION || '60000', 10);

    // Log worker configuration
    this.logger.log(
      `[CONFIG] User embedding worker starting with:`
    );
    this.logger.log(`  - Concurrency: ${validConcurrency} workers`);
    this.logger.log(`  - Rate limit: ${rateLimitMax} jobs per ${rateLimitDuration}ms`);
    this.logger.log(`  - Redis: ${redisConnection.host}:${redisConnection.port}`);

    this.worker = new Worker(
      'user-embedding',
      async (job) => {
        const { userId } = job.data;
        const startTime = Date.now();

        try {
          // Defensive check: Only generate embeddings for users with username set (public profiles only)
          const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: { username: true, role: true },
          });

          if (!user || !user.username) {
            this.logger.debug(
              `Skipping embedding generation for user ${userId} - no username set (not a public profile)`
            );
            return; // Don't throw - just skip silently
          }

          if (user.role !== 'DEVELOPER') {
            this.logger.debug(
              `Skipping embedding generation for user ${userId} - role is ${user.role}, not DEVELOPER`
            );
            return; // Don't throw - just skip silently
          }

          // Generate and store embedding
          await this.userEmbeddingService.generateUserEmbedding(userId);

          const duration = Date.now() - startTime;
          this.logger.log(
            `[PERF] Embedding generated for user ${userId} in ${duration}ms`
          );
        } catch (error: any) {
          const duration = Date.now() - startTime;
          this.logger.error(
            `[PERF] Embedding generation failed for user ${userId} after ${duration}ms: ${error.message}`,
            error.stack
          );
          throw error; // Re-throw to trigger retry logic
        }
      },
      {
        connection: redisConnection,
        concurrency: validConcurrency,
        // Application-level rate limiting (worker throttling)
        // Prevents overwhelming OpenAI API with too many requests
        limiter: {
          max: rateLimitMax,
          duration: rateLimitDuration,
        },
      }
    );

    // Event handlers
    this.worker.on('completed', (job) => {
      this.logger.debug(
        `Job ${job.id} completed for user ${job.data.userId}`
      );
    });

    this.worker.on('failed', (job, err) => {
      this.logger.error(
        `Job ${job?.id} failed for user ${job?.data?.userId}: ${err.message}`
      );
    });

    this.logger.log('User embedding worker started successfully');
  }

  async onModuleDestroy() {
    if (this.worker) {
      this.logger.log('Closing user embedding worker...');
      await this.worker.close();
      this.logger.log('User embedding worker closed');
    }
  }
}

