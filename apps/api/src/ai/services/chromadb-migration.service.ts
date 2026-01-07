import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { LocalEmbeddingService } from './local-embedding.service';
import { ChromaDBService } from './chromadb.service';
import { UserRole } from '@prisma/client';

export interface MigrationResult {
  totalUsers: number;
  successCount: number;
  failureCount: number;
  skippedCount: number;
  duration: number;
}

@Injectable()
export class ChromaDBMigrationService {
  private readonly logger = new Logger(ChromaDBMigrationService.name);
  private readonly batchSize = 50;

  constructor(
    private prisma: PrismaService,
    private localEmbeddingService: LocalEmbeddingService,
    private chromaDBService: ChromaDBService,
  ) {}

  /**
   * Generate embeddings for all users and store in ChromaDB
   * Useful for bulk operations or regenerating embeddings
   */
  async migrateAllEmbeddings(): Promise<MigrationResult> {
    this.logger.log('Starting bulk embedding generation for ChromaDB...');
    const startTime = Date.now();

    const users = await this.prisma.user.findMany({
      where: {
        role: UserRole.DEVELOPER,
        username: { not: null },
      },
      select: {
        id: true,
        username: true,
        location: true,
        role: true,
        createdAt: true,
        updatedAt: true,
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

    if (users.length === 0) {
      this.logger.log('No users found for migration.');
      return {
        totalUsers: 0,
        successCount: 0,
        failureCount: 0,
        skippedCount: 0,
        duration: Date.now() - startTime,
      };
    }

    this.logger.log(`Found ${users.length} users for migration.`);

    let successCount = 0;
    let failureCount = 0;
    let skippedCount = 0;

    // Process in batches
    for (let i = 0; i < users.length; i += this.batchSize) {
      const batch = users.slice(i, i + this.batchSize);
      this.logger.log(
        `Processing batch ${Math.floor(i / this.batchSize) + 1}/${Math.ceil(users.length / this.batchSize)} (${batch.length} users)...`,
      );

      const batchTexts = batch.map((user) => this.buildProfileText(user));
      const batchUserIds = batch.map((user) => user.id);

      try {
        // Generate embeddings for the entire batch
        const embeddings = await this.localEmbeddingService.generateEmbeddings(batchTexts);

        // Prepare metadata
        const metadatas = batch.map((user) => ({
          userId: user.id,
          username: user.username,
          role: user.role,
          createdAt: user.createdAt.toISOString(),
          updatedAt: user.updatedAt.toISOString(),
        }));

        // Batch insert into ChromaDB
        await this.chromaDBService.batchUpsertEmbeddings(
          batchUserIds,
          embeddings,
          metadatas,
        );

        successCount += batch.length;
        this.logger.log(`✅ Batch ${Math.floor(i / this.batchSize) + 1} completed: ${batch.length} users`);
      } catch (error: any) {
        failureCount += batch.length;
        this.logger.error(
          `❌ Batch ${Math.floor(i / this.batchSize) + 1} failed: ${error.message}`,
        );
      }
    }

    const duration = Date.now() - startTime;
    this.logger.log(
      `Migration completed in ${(duration / 1000).toFixed(2)}s: ${successCount} success, ${failureCount} failures`,
    );

    return {
      totalUsers: users.length,
      successCount,
      failureCount,
      skippedCount,
      duration,
    };
  }

  private buildProfileText(user: any): string {
    const parts: string[] = [];

    if (user.developerProfile?.title) {
      parts.push(`Title: ${user.developerProfile.title}`);
    }

    if (user.developerProfile?.skills && user.developerProfile.skills.length > 0) {
      parts.push(`Skills: ${user.developerProfile.skills.join(', ')}`);
    }

    if (user.developerProfile?.targetRoles && user.developerProfile.targetRoles.length > 0) {
      parts.push(`Target Roles: ${user.developerProfile.targetRoles.join(', ')}`);
    }

    if (user.developerProfile?.experience) {
      parts.push(`Experience: ${user.developerProfile.experience}`);
    }

    if (user.developerProfile?.availability) {
      parts.push(`Availability: ${user.developerProfile.availability}`);
    }

    if (user.location) {
      parts.push(`Location: ${user.location}`);
    }

    if (user.developerProfile?.jobSeekingStatus) {
      parts.push(`Job Seeking Status: ${user.developerProfile.jobSeekingStatus}`);
    }

    return parts.join('. ');
  }

  /**
   * Get embedding generation statistics
   */
  async getEmbeddingStats(): Promise<any> {
    const [totalDevelopers, chromaStats, localStats] = await Promise.all([
      this.prisma.user.count({
        where: {
          role: UserRole.DEVELOPER,
          username: { not: null },
        },
      }),
      this.chromaDBService.getStats(),
      Promise.resolve(this.localEmbeddingService.getStats()),
    ]);

    return {
      totalDevelopers,
      chromaDBEmbeddings: chromaStats.totalEmbeddings,
      localModelStats: localStats,
      coverage: totalDevelopers > 0
        ? ((chromaStats.totalEmbeddings / totalDevelopers) * 100).toFixed(2) + '%'
        : '0%',
    };
  }
}
