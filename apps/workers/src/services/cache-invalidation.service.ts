import { Injectable } from "@nestjs/common";
import { OpsiliaProjectFeedCache } from "@repo/redis";

@Injectable()
export class CacheInvalidationService {
  constructor(private cache: OpsiliaProjectFeedCache) {}

  // Cache invalidation methods for direct use
  async invalidateProjectCache(projectId: string): Promise<void> {
    await this.cache.invalidateProject(projectId);
    console.log(`Invalidated cache for project ${projectId}`);
  }

  async invalidateWeeklyRankings(year: number, week: number): Promise<void> {
    await this.cache.invalidateWeeklyRankings(year, week);
    console.log(`Invalidated weekly rankings for ${year}-W${week}`);
  }

  async invalidateTechStackCache(): Promise<void> {
    await this.cache.invalidateTechStackCache();
    console.log("Invalidated tech stack cache");
  }

  async invalidateAllWeeklyRankings(): Promise<void> {
    // This would need to be implemented to find all weekly ranking keys
    // For now, we'll rely on specific week invalidation
    console.log("Bulk weekly rankings invalidation requested");
  }

  async warmupCache(): Promise<void> {
    // Could implement cache warming strategies here
    // Preload frequently accessed data
    console.log("Cache warmup requested");
  }
}
