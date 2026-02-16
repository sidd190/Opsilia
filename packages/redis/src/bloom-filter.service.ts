import { Injectable } from "@nestjs/common";
import { RedisService } from "./service";

@Injectable()
export class BloomFilterService {
  constructor(private redis: RedisService) {}

  /**
   * Hash function for bloom filter (simple FNV-1a)
   */
  private hash(str: string, seed: number = 0): number {
    let hash = 2166136261 ^ seed;
    for (let i = 0; i < str.length; i++) {
      hash ^= str.charCodeAt(i);
      hash +=
        (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
    }
    return hash >>> 0; // Convert to unsigned 32-bit integer
  }

  /**
   * Get bit positions for bloom filter (3 hash functions)
   */
  private getBitPositions(userId: string, projectId: string): number[] {
    const key = `${userId}:${projectId}`;
    const size = 10000000; // 10 million bits (~1.2MB per project)

    return [
      this.hash(key, 0) % size,
      this.hash(key, 1) % size,
      this.hash(key, 2) % size,
    ];
  }

  /**
   * Add vote to bloom filter
   */
  async addVote(projectId: string, userId: string): Promise<void> {
    const positions = this.getBitPositions(userId, projectId);
    const key = `bloom:votes:${projectId}`;

    const pipeline = this.redis.pipeline();
    positions.forEach((pos) => {
      pipeline.setbit(key, pos, 1);
    });
    await pipeline.exec();
  }

  /**
   * Check if user might have voted (fast negative lookup)
   * Returns: true = might have voted, false = definitely hasn't voted
   */
  async mightHaveVoted(projectId: string, userId: string): Promise<boolean> {
    const positions = this.getBitPositions(userId, projectId);
    const key = `bloom:votes:${projectId}`;

    const pipeline = this.redis.pipeline();
    positions.forEach((pos) => {
      pipeline.getbit(key, pos);
    });

    const results = await pipeline.exec();

    if (!results) {
      return false;
    }

    // If any bit is 0, user definitely hasn't voted
    return results.every(([, bit]) => bit === 1);
  }

  /**
   * Remove vote from bloom filter (not possible - bloom filters are append-only)
   * For unvote, we rely on Redis SET and database as source of truth
   * Note: Bloom filters have false positives but never false negatives
   */

  /**
   * Clear bloom filter for a project (for maintenance/testing)
   */
  async clearProject(projectId: string): Promise<void> {
    const key = `bloom:votes:${projectId}`;
    await this.redis.del(key);
  }

  /**
   * Get bloom filter stats for a project
   */
  async getStats(
    projectId: string,
  ): Promise<{ exists: boolean; sizeBytes: number }> {
    const key = `bloom:votes:${projectId}`;
    const exists = await this.redis.exists(key);

    // Estimate size (10M bits = 1.25MB)
    const sizeBytes = exists ? 1250000 : 0;

    return {
      exists: exists === 1,
      sizeBytes,
    };
  }
}
