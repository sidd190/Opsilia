import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { UserEmbeddingQueue } from '../queues/user-embedding.queue';
import { UserEmbeddingService } from './user-embedding.service';
import { LocalEmbeddingService } from './local-embedding.service';
import { ChromaDBService } from './chromadb.service';
import { UserRole } from '@prisma/client';

@Injectable()
export class BatchEmbeddingService {
  private readonly logger = new Logger(BatchEmbeddingService.name);
  private readonly batchSize = 100; // For queue-based processing
  private readonly apiBatchSize = 50; // For local model batch processing

  constructor(
    private prisma: PrismaService,
    private embeddingQueue: UserEmbeddingQueue,
    private userEmbeddingService: UserEmbeddingService,
    private localEmbeddingService: LocalEmbeddingService,
    private chromaDBService: ChromaDBService,
  ) {}

  /**
   * Generate embeddings for all developer users with public profiles (username set)
   * @returns Total number of users queued for embedding generation
   */
  async generateEmbeddingsForAllUsers(): Promise<number> {
    this.logger.log('Starting batch embedding generation for all users...');

    try {
      // Fetch all developer users with username set (public profiles only)
      const users = await this.prisma.user.findMany({
        where: {
          role: UserRole.DEVELOPER,
          username: {
            not: null,
          },
        },
        select: {
          id: true,
          username: true,
        },
      });

      this.logger.log(
        `Found ${users.length} developer users with public profiles`,
      );

      if (users.length === 0) {
        this.logger.log('No users to process');
        return 0;
      }

      let queuedCount = 0;

      // Process in batches to avoid overwhelming the queue
      for (let i = 0; i < users.length; i += this.batchSize) {
        const batch = users.slice(i, i + this.batchSize);

        // Queue embedding jobs for this batch (low priority for batch jobs)
        await Promise.all(
          batch.map((user) =>
            this.embeddingQueue
              .addEmbeddingJob(user.id, 10) // Priority 10 (lowest) for batch processing
              .catch((error) => {
                this.logger.error(
                  `Failed to queue embedding for user ${user.id} (${user.username}): ${error.message}`,
                );
              }),
          ),
        );

        queuedCount += batch.length;

        this.logger.log(
          `Queued ${queuedCount}/${users.length} users for embedding generation`,
        );
      }

      this.logger.log(
        `Batch embedding generation complete. Queued ${queuedCount} users.`,
      );

      return queuedCount;
    } catch (error: any) {
      this.logger.error(
        `Failed to generate batch embeddings: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  /**
   * Generate embeddings for specific users (manual regeneration)
   * @param userIds Array of user IDs to regenerate embeddings for
   * @returns Number of users queued for embedding generation
   */
  async generateEmbeddingsForUsers(userIds: string[]): Promise<number> {
    this.logger.log(
      `Starting embedding generation for ${userIds.length} specific users...`,
    );

    if (userIds.length === 0) {
      this.logger.log('No user IDs provided');
      return 0;
    }

    try {
      // Verify users exist, are developers, and have usernames
      const users = await this.prisma.user.findMany({
        where: {
          id: {
            in: userIds,
          },
          role: UserRole.DEVELOPER,
          username: {
            not: null,
          },
        },
        select: {
          id: true,
          username: true,
        },
      });

      if (users.length === 0) {
        this.logger.warn(
          'No valid developer users with public profiles found for provided IDs',
        );
        return 0;
      }

      if (users.length < userIds.length) {
        this.logger.warn(
          `Only ${users.length}/${userIds.length} users are valid developers with public profiles`,
        );
      }

      // Queue embedding jobs (medium priority for manual regeneration)
      await Promise.all(
        users.map((user) =>
          this.embeddingQueue
            .addEmbeddingJob(user.id, 5) // Priority 5 for manual regeneration
            .catch((error) => {
              this.logger.error(
                `Failed to queue embedding for user ${user.id} (${user.username}): ${error.message}`,
              );
            }),
        ),
      );

      this.logger.log(
        `Queued ${users.length} users for embedding regeneration`,
      );

      return users.length;
    } catch (error: any) {
      this.logger.error(
        `Failed to generate embeddings for specific users: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  /**
   * Get statistics about current embedding coverage
   * @returns Object with embedding statistics
   */
  async getEmbeddingStats(): Promise<{
    totalDevelopers: number;
    developersWithUsername: number;
    developersWithEmbedding: number;
    missingEmbeddings: number;
    coveragePercentage: number;
  }> {
    try {
      // Total developers
      const totalDevelopers = await this.prisma.user.count({
        where: {
          role: UserRole.DEVELOPER,
        },
      });

      // Developers with username (public profiles)
      const developersWithUsername = await this.prisma.user.count({
        where: {
          role: UserRole.DEVELOPER,
          username: {
            not: null,
          },
        },
      });

      // Developers with embeddings (count users where profileEmbedding array is not empty)
      const usersWithEmbedding = await this.prisma.user.findMany({
        where: {
          role: UserRole.DEVELOPER,
          username: {
            not: null,
          },
        },
        select: {
          profileEmbedding: true,
        },
      });

      const developersWithEmbedding = usersWithEmbedding.filter(
        (user) => user.profileEmbedding && user.profileEmbedding.length > 0,
      ).length;

      const missingEmbeddings = developersWithUsername - developersWithEmbedding;
      const coveragePercentage =
        developersWithUsername > 0
          ? (developersWithEmbedding / developersWithUsername) * 100
          : 0;

      const stats = {
        totalDevelopers,
        developersWithUsername,
        developersWithEmbedding,
        missingEmbeddings,
        coveragePercentage: Math.round(coveragePercentage * 100) / 100,
      };

      this.logger.log('Embedding statistics:', stats);

      return stats;
    } catch (error: any) {
      this.logger.error(
        `Failed to get embedding stats: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  /**
   * Queue embeddings for users missing them
   * @returns Number of users queued
   */
  async generateMissingEmbeddings(): Promise<number> {
    this.logger.log('Generating embeddings for users missing them...');

    try {
      // Find users without embeddings
      const allUsers = await this.prisma.user.findMany({
        where: {
          role: UserRole.DEVELOPER,
          username: {
            not: null,
          },
        },
        select: {
          id: true,
          username: true,
          profileEmbedding: true,
        },
      });

      // Filter out users who already have embeddings
      const users = allUsers.filter(
        (user) => !user.profileEmbedding || user.profileEmbedding.length === 0,
      );

      this.logger.log(
        `Found ${users.length} users missing embeddings`,
      );

      if (users.length === 0) {
        this.logger.log('All users already have embeddings');
        return 0;
      }

      // Use the batch processing method
      return await this.generateEmbeddingsForUsers(users.map(u => u.id));
    } catch (error: any) {
      this.logger.error(
        `Failed to generate missing embeddings: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  /**
   * Generate embeddings using OpenAI Batch API (cost-optimized)
   * This method processes multiple users in a single API call
   * Recommended for: Initial generation, admin tools, bulk operations
   * NOT recommended for: Real-time updates (use queue-based methods instead)
   * 
   * @param userIds Optional array of specific user IDs (defaults to all users needing embeddings)
   * @param onlyMissing If true, only generate for users without embeddings
   * @returns Statistics about the batch operation
   */
  async generateEmbeddingsBatchOptimized(
    userIds?: string[],
    onlyMissing: boolean = true,
  ): Promise<{
    totalUsers: number;
    successCount: number;
    failureCount: number;
    skippedCount: number;
    totalEmbeddings: number;
    totalInferenceTime: number;
  }> {
    const startTime = Date.now();
    this.logger.log(
      '[BATCH-OPTIMIZED] Starting batch-optimized embedding generation...',
    );

    try {
      // Fetch users with their profiles
      const whereClause: any = {
        role: UserRole.DEVELOPER,
        username: { not: null },
      };

      if (userIds && userIds.length > 0) {
        whereClause.id = { in: userIds };
      }

      const users = await this.prisma.user.findMany({
        where: whereClause,
        select: {
          id: true,
          username: true,
          location: true,
          profileEmbedding: true,
          developerProfile: {
            select: {
              title: true,
              skills: true,
              targetRoles: true,
              experience: true,
              availability: true,
              jobSeekingStatus: true,
            },
          },
        },
      });

      // Filter users if only processing missing embeddings
      const usersToProcess = onlyMissing
        ? users.filter(
            (u) => !u.profileEmbedding || u.profileEmbedding.length === 0,
          )
        : users;

      const skippedCount = users.length - usersToProcess.length;

      if (usersToProcess.length === 0) {
        this.logger.log('[BATCH-OPTIMIZED] No users to process');
        return {
          totalUsers: users.length,
          successCount: 0,
          failureCount: 0,
          skippedCount,
          totalEmbeddings: 0,
          totalInferenceTime: 0,
        };
      }

      this.logger.log(
        `[BATCH-OPTIMIZED] Processing ${usersToProcess.length} users (skipped: ${skippedCount})`,
      );

      let successCount = 0;
      let failureCount = 0;

      // Process in batches (OpenAI limit is 2048, but we use smaller batches)
      for (let i = 0; i < usersToProcess.length; i += this.apiBatchSize) {
        const batch = usersToProcess.slice(i, i + this.apiBatchSize);

        try {
          // Build profile texts for all users in batch
          const profileTexts = batch.map((user) => {
            // Reuse the same logic as UserEmbeddingService.buildProfileText
            const parts: string[] = [];

            if (user.developerProfile?.title)
              parts.push(`Title: ${user.developerProfile.title}`);
            if (user.developerProfile?.skills?.length)
              parts.push(
                `Skills: ${user.developerProfile.skills.join(', ')}`,
              );
            if (user.developerProfile?.targetRoles?.length)
              parts.push(
                `Target Roles: ${user.developerProfile.targetRoles.join(', ')}`,
              );
            if (user.developerProfile?.experience)
              parts.push(
                `Experience: ${user.developerProfile.experience} years`,
              );
            if (user.developerProfile?.availability)
              parts.push(
                `Availability: ${user.developerProfile.availability}`,
              );
            if (user.developerProfile?.jobSeekingStatus)
              parts.push(
                `Job Seeking: ${user.developerProfile.jobSeekingStatus.replace(/_/g, ' ')}`,
              );
            if (user.location) parts.push(`Location: ${user.location}`);

            return parts.join('\n');
          });

          // Filter out empty profile texts
          const validIndices = profileTexts
            .map((text, idx) => (text.trim() ? idx : -1))
            .filter((idx) => idx !== -1);

          if (validIndices.length === 0) {
            this.logger.warn(
              `[BATCH-OPTIMIZED] Batch ${i / this.apiBatchSize + 1}: All profile texts are empty, skipping`,
            );
            failureCount += batch.length;
            continue;
          }

          const validTexts = validIndices.map((idx) => profileTexts[idx]);
          const validUsers = validIndices.map((idx) => batch[idx]);

          // Generate embeddings using batch API (cost-optimized!)
          this.logger.log(
            `[BATCH-OPTIMIZED] Batch ${i / this.apiBatchSize + 1}: Generating ${validTexts.length} embeddings via batch API...`,
          );

          const embeddings =
            await this.localEmbeddingService.generateEmbeddings(validTexts);

          // Store embeddings in database (in parallel for speed)
          await Promise.all(
            embeddings.map((embedding, idx) =>
              this.prisma.user
                .update({
                  where: { id: validUsers[idx].id },
                  data: { profileEmbedding: embedding },
                })
                .then(() => {
                  successCount++;
                  this.logger.debug(
                    `[BATCH-OPTIMIZED] Stored embedding for ${validUsers[idx].username}`,
                  );
                })
                .catch((error) => {
                  failureCount++;
                  this.logger.error(
                    `[BATCH-OPTIMIZED] Failed to store embedding for ${validUsers[idx].username}: ${error.message}`,
                  );
                }),
            ),
          );

          this.logger.log(
            `[BATCH-OPTIMIZED] Batch ${i / this.apiBatchSize + 1} complete: ${validTexts.length} embeddings generated`,
          );
        } catch (error: any) {
          failureCount += batch.length;
          this.logger.error(
            `[BATCH-OPTIMIZED] Batch ${i / this.apiBatchSize + 1} failed: ${error.message}`,
            error.stack,
          );
        }
      }

      // Get local embedding statistics
      const usageStats = this.localEmbeddingService.getStats();

      const duration = Date.now() - startTime;
      this.logger.log(
        `[BATCH-OPTIMIZED] Completed in ${duration}ms: ${successCount} success, ${failureCount} failures, ${skippedCount} skipped`,
      );
      this.logger.log(
        `[BATCH-OPTIMIZED] Generated ${usageStats.totalEmbeddings} embeddings in ${usageStats.totalInferenceTime}ms`,
      );

      return {
        totalUsers: users.length,
        successCount,
        failureCount,
        skippedCount,
        totalEmbeddings: usageStats.totalEmbeddings,
        totalInferenceTime: usageStats.totalInferenceTime,
      };
    } catch (error: any) {
      const duration = Date.now() - startTime;
      this.logger.error(
        `[BATCH-OPTIMIZED] Failed after ${duration}ms: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }
}

