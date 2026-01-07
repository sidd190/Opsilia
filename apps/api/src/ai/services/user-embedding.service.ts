import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { RedisService } from '../../redis/redis.service';
import { LocalEmbeddingService } from './local-embedding.service';
import { ChromaDBService } from './chromadb.service';
import { User, DeveloperProfile, UserRole } from '@prisma/client';

type UserWithProfile = User & {
  developerProfile: DeveloperProfile | null;
};

@Injectable()
export class UserEmbeddingService {
  private readonly logger = new Logger(UserEmbeddingService.name);
  private readonly maxTextLength = 32000; // Rough character limit
  private readonly cacheKeyPrefix = 'embedding:user:';
  private readonly cacheTTL = 24 * 60 * 60; // 24 hours in seconds

  constructor(
    private localEmbeddingService: LocalEmbeddingService,
    private chromaDBService: ChromaDBService,
    private prisma: PrismaService,
    private redis: RedisService,
  ) {}

  /**
   * Generate embedding for a user profile
   * @param userId User ID to generate embedding for
   * @returns Embedding vector or null if skipped
   */
  async generateUserEmbedding(userId: string): Promise<number[] | null> {
    const startTime = Date.now();

    try {
      // Fetch user with developer profile
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        include: {
          developerProfile: true,
        },
      });

      if (!user) {
        this.logger.warn(`User ${userId} not found`);
        return null;
      }

      // Check if user has username set (public profiles only)
      if (!user.username) {
        this.logger.debug(
          `Skipping embedding generation for user ${userId} - no username set (not a public profile)`
        );
        return null;
      }

      // Check if user role is DEVELOPER
      if (user.role !== UserRole.DEVELOPER) {
        this.logger.debug(
          `Skipping embedding generation for user ${userId} - role is ${user.role}, not DEVELOPER`
        );
        return null;
      }

      // Build profile text
      const profileText = this.buildProfileText(user, user.developerProfile);

      if (!profileText || profileText.trim().length === 0) {
        this.logger.warn(
          `No profile text generated for user ${userId} - skipping embedding`
        );
        return null;
      }

      // Generate embedding using local model
      this.logger.debug(
        `Generating embedding for user ${userId} (${profileText.length} characters)`
      );
      
      const embedding = await this.localEmbeddingService.generateEmbedding(profileText);

      // Store in ChromaDB Cloud
      await this.chromaDBService.upsertEmbedding(userId, embedding, {
        userId: user.id,
        username: user.username,
        role: user.role,
        createdAt: user.createdAt.toISOString(),
        updatedAt: user.updatedAt.toISOString(),
      });

      // Cache the embedding for 24 hours
      await this.cacheEmbedding(userId, embedding);

      const duration = Date.now() - startTime;
      this.logger.log(
        `Generated and stored embedding for user ${userId} (username: ${user.username}) in ${duration}ms`
      );

      return embedding;
    } catch (error: any) {
      const duration = Date.now() - startTime;
      this.logger.error(
        `Failed to generate embedding for user ${userId} after ${duration}ms: ${error.message}`,
        error.stack
      );
      throw error;
    }
  }

  /**
   * Build searchable text from user profile
   * Focuses on semantic search relevance - excludes data already in Typesense
   * Future: Will include scores for better matching
   * 
   * @param user User data
   * @param profile Developer profile data
   * @returns Searchable text string
   */
  private buildProfileText(
    user: User,
    profile: DeveloperProfile | null
  ): string {
    const parts: string[] = [];

    // Title/Role - Core for matching
    if (profile?.title) {
      parts.push(`Title: ${profile.title}`);
    }

    // Skills - Most important for semantic matching
    if (profile?.skills && profile.skills.length > 0) {
      parts.push(`Skills: ${profile.skills.join(', ')}`);
    }

    // Target Roles - What user is looking for
    if (profile?.targetRoles && profile.targetRoles.length > 0) {
      parts.push(`Target Roles: ${profile.targetRoles.join(', ')}`);
    }

    // Experience Level - Important for seniority matching
    if (profile?.experience) {
      parts.push(`Experience: ${profile.experience} years`);
    }

    // Availability - Helps match with job types
    if (profile?.availability) {
      parts.push(`Availability: ${profile.availability}`);
    }

    // Job Seeking Status - Important for recruiter matching
    if (profile?.jobSeekingStatus) {
      parts.push(`Job Seeking: ${profile.jobSeekingStatus.replace(/_/g, ' ')}`);
    }

    // Location - For location-based matching
    if (user.location) {
      parts.push(`Location: ${user.location}`);
    }

    // TODO: Future enhancement - include scores for weighted matching
    // if (profile?.hireabilityScore) {
    //   parts.push(`Hireability Score: ${profile.hireabilityScore}`);
    // }
    // if (profile?.githubScore) {
    //   parts.push(`GitHub Score: ${profile.githubScore}`);
    // }
    // if (profile?.leetcodeScore) {
    //   parts.push(`LeetCode Score: ${profile.leetcodeScore}`);
    // }

    // Combine all parts
    let text = parts.join('\n');

    // Truncate if too long (unlikely with this minimal set)
    if (text.length > this.maxTextLength) {
      this.logger.warn(
        `Profile text for user ${user.id} is ${text.length} characters, truncating to ${this.maxTextLength}`
      );
      text = text.substring(0, this.maxTextLength);
    }

    return text;
  }

  /**
   * Check if embedding should be regenerated based on profile changes
   * @param user User data
   * @param profile Developer profile data
   * @returns true if embedding should be regenerated
   */
  async shouldRegenerateEmbedding(
    userId: string,
    user: User,
    profile: DeveloperProfile | null
  ): Promise<boolean> {
    // If username is not set, don't generate (not a public profile)
    if (!user.username) {
      return false;
    }

    // If not a developer, don't generate
    if (user.role !== UserRole.DEVELOPER) {
      return false;
    }

    // If no embedding exists in ChromaDB, generate one
    const hasExisting = await this.hasEmbedding(userId);
    if (!hasExisting) {
      return true;
    }

    // Check if profile was updated after last embedding generation
    // We can use updatedAt as a proxy (embedding would have been generated on last update)
    // This is a simple heuristic - for more precise tracking, we could add a
    // 'lastEmbeddingGeneratedAt' field to the User model

    // For now, return true to regenerate on every profile update
    // This can be optimized later with more sophisticated change detection
    return true;
  }

  /**
   * Get embedding for a user (checks cache first, then ChromaDB)
   * @param userId User ID
   * @returns Embedding vector or null if not found
   */
  async getUserEmbedding(userId: string): Promise<number[] | null> {
    // Check cache first
    const cacheKey = this.getCacheKey(userId);
    const cached = await this.redis.get(cacheKey);
    
    if (cached) {
      this.logger.debug(`Cache hit for embedding: ${userId}`);
      try {
        return JSON.parse(cached);
      } catch (error) {
        this.logger.error(`Failed to parse cached embedding for ${userId}`, error);
        // Continue to fetch from ChromaDB
      }
    }

    // Fetch from ChromaDB
    const embedding = await this.chromaDBService.getEmbedding(userId);

    if (!embedding || embedding.length === 0) {
      return null;
    }

    // Cache the embedding
    await this.cacheEmbedding(userId, embedding);

    return embedding;
  }

  /**
   * Check if user has an embedding
   * @param userId User ID
   * @returns true if user has an embedding
   */
  async hasEmbedding(userId: string): Promise<boolean> {
    const embedding = await this.getUserEmbedding(userId);
    return embedding !== null && embedding.length > 0;
  }

  /**
   * Delete embedding for a user
   * @param userId User ID
   */
  async deleteUserEmbedding(userId: string): Promise<void> {
    await this.chromaDBService.deleteEmbedding(userId);

    // Invalidate cache
    await this.invalidateCache(userId);

    this.logger.log(`Deleted embedding for user ${userId}`);
  }

  /**
   * Get statistics about embeddings in the database
   * @returns Statistics object
   */
  async getEmbeddingStats(): Promise<{
    total: number;
    withEmbeddings: number;
    withoutEmbeddings: number;
    developers: number;
    publicProfiles: number;
  }> {
    const [total, developers, publicProfiles, withEmbeddings] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.count({ where: { role: UserRole.DEVELOPER } }),
      this.prisma.user.count({
        where: {
          role: UserRole.DEVELOPER,
          username: { not: null },
        },
      }),
      this.prisma.user.count({
        where: {
          role: UserRole.DEVELOPER,
          username: { not: null },
          profileEmbedding: { isEmpty: false },
        },
      }),
    ]);

    return {
      total,
      withEmbeddings,
      withoutEmbeddings: publicProfiles - withEmbeddings,
      developers,
      publicProfiles,
    };
  }

  /**
   * Get cache key for a user embedding
   * @param userId User ID
   * @returns Cache key
   */
  private getCacheKey(userId: string): string {
    return `${this.cacheKeyPrefix}${userId}`;
  }

  /**
   * Cache an embedding for a user
   * @param userId User ID
   * @param embedding Embedding vector
   */
  private async cacheEmbedding(userId: string, embedding: number[]): Promise<void> {
    try {
      const cacheKey = this.getCacheKey(userId);
      await this.redis.set(cacheKey, JSON.stringify(embedding), this.cacheTTL);
      this.logger.debug(`Cached embedding for user ${userId} (TTL: ${this.cacheTTL}s)`);
    } catch (error: any) {
      // Don't throw - caching is not critical
      this.logger.error(`Failed to cache embedding for ${userId}: ${error.message}`);
    }
  }

  /**
   * Invalidate cached embedding for a user
   * @param userId User ID
   */
  async invalidateCache(userId: string): Promise<void> {
    try {
      const cacheKey = this.getCacheKey(userId);
      await this.redis.del(cacheKey);
      this.logger.debug(`Invalidated cache for user ${userId}`);
    } catch (error: any) {
      // Don't throw - cache invalidation failure is not critical
      this.logger.error(`Failed to invalidate cache for ${userId}: ${error.message}`);
    }
  }
}

