import { logger } from "../config/logger";

export interface StaleUser {
  userId: string;
  platform: "github" | "leetcode";
  username: string;
  priority: number;
  lastSynced: Date | null;
  staleDuration: number; // milliseconds since last sync
  tier: string;
}

export interface StaleDataStats {
  github: {
    total: number;
    oauth: number;
    essential: number;
    avgStaleDuration: number;
  };
  leetcode: {
    total: number;
    premium: number;
    essential: number;
    avgStaleDuration: number;
  };
}

export class StaleDataDetectorService {
  private static instance: StaleDataDetectorService;

  private constructor() {}

  static getInstance(): StaleDataDetectorService {
    if (!StaleDataDetectorService.instance) {
      StaleDataDetectorService.instance = new StaleDataDetectorService();
    }
    return StaleDataDetectorService.instance;
  }

  /**
   * Find users with stale data based on their tier sync frequencies
   */
  async findStaleUsers(
    maxUsers: number = 100,
    platforms: ("github" | "leetcode")[] = ["github", "leetcode"],
  ): Promise<StaleUser[]> {
    try {
      const staleUsers: StaleUser[] = [];

      for (const platform of platforms) {
        const platformStaleUsers = await this.findStaleUsersForPlatform(
          platform,
          Math.floor(maxUsers / platforms.length),
        );
        staleUsers.push(...platformStaleUsers);
      }

      // Sort by priority (lower number = higher priority) and stale duration
      staleUsers.sort((a, b) => {
        if (a.priority !== b.priority) {
          return a.priority - b.priority;
        }
        return b.staleDuration - a.staleDuration; // More stale = higher priority within same tier
      });

      return staleUsers.slice(0, maxUsers);
    } catch (error: any) {
      logger.error("Failed to find stale users:", error);
      return [];
    }
  }

  private async findStaleUsersForPlatform(
    platform: "github" | "leetcode",
    maxUsers: number,
  ): Promise<StaleUser[]> {
    try {
      // Import prisma dynamically to avoid circular dependencies
      const { prisma } = await import("@repo/database");

      const now = new Date();
      const staleUsers: StaleUser[] = [];

      // Define sync frequency thresholds
      const syncFrequencies = {
        github: {
          oauth_active: 2 * 60 * 1000, // 2 minutes
          oauth_inactive: 30 * 60 * 1000, // 30 minutes
          essential: 6 * 60 * 60 * 1000, // 6 hours
        },
        leetcode: {
          premium_active: 60 * 60 * 1000, // 1 hour
          premium_inactive: 6 * 60 * 60 * 1000, // 6 hours
          essential: 6 * 60 * 60 * 1000, // 6 hours
        },
      };

      // Query users with platform connection
      const whereClause =
        platform === "github"
          ? { githubUsername: { not: null } }
          : { leetcodeUsername: { not: null } };

      const users = await prisma.user.findMany({
        where: whereClause,
        select: {
          id: true,
          githubUsername: true,
          leetcodeUsername: true,
          lastLoginAt: true,
          developerProfile: {
            select: {
              isPremium: true,
              premiumUntil: true,
              githubAnalyzedAt: true,
              leetcodeAnalyzedAt: true,
            },
          },
        },
        take: maxUsers * 3, // Get more than needed to filter properly
      });

      for (const user of users) {
        const username =
          platform === "github" ? user.githubUsername : user.leetcodeUsername;
        if (!username) continue;

        const lastSynced =
          platform === "github"
            ? user.developerProfile?.githubAnalyzedAt
            : user.developerProfile?.leetcodeAnalyzedAt;

        // Determine user tier and sync frequency
        const { tier, syncFrequency, priority } = this.getUserTierInfo(
          user,
          platform,
        );

        // Check if data is stale
        const staleDuration = lastSynced
          ? now.getTime() - lastSynced.getTime()
          : Infinity;

        if (staleDuration >= syncFrequency) {
          staleUsers.push({
            userId: user.id,
            platform,
            username,
            priority,
            lastSynced,
            staleDuration: staleDuration === Infinity ? 0 : staleDuration,
            tier,
          });
        }
      }

      // Sort by priority and stale duration
      staleUsers.sort((a, b) => {
        if (a.priority !== b.priority) {
          return a.priority - b.priority;
        }
        return b.staleDuration - a.staleDuration;
      });

      return staleUsers.slice(0, maxUsers);
    } catch (error: any) {
      logger.error(`Failed to find stale users for ${platform}:`, error);
      return [];
    }
  }

  private getUserTierInfo(
    user: any,
    platform: "github" | "leetcode",
  ): {
    tier: string;
    syncFrequency: number;
    priority: number;
  } {
    const isActive = this.isUserActive(user.lastLoginAt);

    if (platform === "github") {
      // For now, assume OAuth if user has GitHub username (we'll enhance this with token check later)
      const hasOAuth = !!user.githubUsername; // Simplified for now

      if (hasOAuth) {
        return {
          tier: "oauth",
          syncFrequency: isActive ? 2 * 60 * 1000 : 30 * 60 * 1000,
          priority: isActive ? 1 : 2,
        };
      }

      return {
        tier: "essential",
        syncFrequency: 6 * 60 * 60 * 1000,
        priority: 3,
      };
    } else {
      // LeetCode
      const isPremium = this.isPremiumActive(user.developerProfile);

      if (isPremium) {
        return {
          tier: "premium",
          syncFrequency: isActive ? 60 * 60 * 1000 : 6 * 60 * 60 * 1000,
          priority: isActive ? 1 : 2,
        };
      }

      return {
        tier: "essential",
        syncFrequency: 6 * 60 * 60 * 1000,
        priority: 3,
      };
    }
  }

  private isUserActive(lastLoginAt: Date | null): boolean {
    if (!lastLoginAt) return false;

    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    return lastLoginAt > twentyFourHoursAgo;
  }

  private isPremiumActive(
    profile: { isPremium: boolean; premiumUntil: Date | null } | null,
  ): boolean {
    if (!profile || !profile.isPremium) return false;

    if (!profile.premiumUntil) return true;

    return profile.premiumUntil > new Date();
  }

  /**
   * Check if a specific user has stale data
   */
  async isUserDataStale(
    userId: string,
    platform: "github" | "leetcode",
  ): Promise<{ isStale: boolean; staleDuration: number; nextSyncDue: Date }> {
    try {
      const { prisma } = await import("@repo/database");

      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
          lastLoginAt: true,
          developerProfile: {
            select: {
              isPremium: true,
              premiumUntil: true,
              githubAnalyzedAt: true,
              leetcodeAnalyzedAt: true,
            },
          },
        },
      });

      if (!user) {
        return { isStale: true, staleDuration: 0, nextSyncDue: new Date() };
      }

      const lastSynced =
        platform === "github"
          ? user.developerProfile?.githubAnalyzedAt
          : user.developerProfile?.leetcodeAnalyzedAt;

      const { syncFrequency } = this.getUserTierInfo(user, platform);

      const now = new Date();
      const staleDuration = lastSynced
        ? now.getTime() - lastSynced.getTime()
        : Infinity;

      const isStale = staleDuration >= syncFrequency;
      const nextSyncDue = lastSynced
        ? new Date(lastSynced.getTime() + syncFrequency)
        : now;

      return {
        isStale,
        staleDuration: staleDuration === Infinity ? 0 : staleDuration,
        nextSyncDue,
      };
    } catch (error: any) {
      logger.error(`Failed to check stale data for user ${userId}:`, error);
      return { isStale: true, staleDuration: 0, nextSyncDue: new Date() };
    }
  }

  /**
   * Get statistics about stale data across the platform
   */
  async getStaleDataStats(): Promise<StaleDataStats> {
    try {
      const { prisma } = await import("@repo/database");

      const [githubUsers, leetcodeUsers] = await Promise.all([
        prisma.user.findMany({
          where: { githubUsername: { not: null } },
          select: {
            lastLoginAt: true,
            developerProfile: {
              select: {
                isPremium: true,
                premiumUntil: true,
                githubAnalyzedAt: true,
              },
            },
          },
        }),
        prisma.user.findMany({
          where: { leetcodeUsername: { not: null } },
          select: {
            lastLoginAt: true,
            developerProfile: {
              select: {
                isPremium: true,
                premiumUntil: true,
                leetcodeAnalyzedAt: true,
              },
            },
          },
        }),
      ]);

      const now = new Date();

      // Analyze GitHub users
      const githubStats = this.analyzeUserStats(githubUsers, "github", now) as {
        total: number;
        oauth: number;
        essential: number;
        avgStaleDuration: number;
      };
      const leetcodeStats = this.analyzeUserStats(
        leetcodeUsers,
        "leetcode",
        now,
      ) as {
        total: number;
        premium: number;
        essential: number;
        avgStaleDuration: number;
      };

      return {
        github: githubStats,
        leetcode: leetcodeStats,
      };
    } catch (error: any) {
      logger.error("Failed to get stale data stats:", error);
      return {
        github: { total: 0, oauth: 0, essential: 0, avgStaleDuration: 0 },
        leetcode: { total: 0, premium: 0, essential: 0, avgStaleDuration: 0 },
      };
    }
  }

  private analyzeUserStats(
    users: any[],
    platform: "github" | "leetcode",
    now: Date,
  ) {
    let total = 0;
    let tierA = 0; // oauth/premium
    let tierB = 0; // essential
    let totalStaleDuration = 0;

    for (const user of users) {
      const lastSynced =
        platform === "github"
          ? user.developerProfile?.githubAnalyzedAt
          : user.developerProfile?.leetcodeAnalyzedAt;

      const { tier, syncFrequency } = this.getUserTierInfo(user, platform);

      const staleDuration = lastSynced
        ? now.getTime() - lastSynced.getTime()
        : 0;

      if (staleDuration >= syncFrequency) {
        total++;
        totalStaleDuration += staleDuration;

        if (tier === "oauth" || tier === "premium") {
          tierA++;
        } else {
          tierB++;
        }
      }
    }

    if (platform === "github") {
      return {
        total,
        oauth: tierA,
        essential: tierB,
        avgStaleDuration:
          total > 0 ? Math.floor(totalStaleDuration / total) : 0,
      };
    } else {
      return {
        total,
        premium: tierA,
        essential: tierB,
        avgStaleDuration:
          total > 0 ? Math.floor(totalStaleDuration / total) : 0,
      };
    }
  }
}
