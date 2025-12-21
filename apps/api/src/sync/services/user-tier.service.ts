import { Injectable, Logger } from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service";
import { GitHubTokenService } from "../../github/services/github-token.service";

export interface UserTier {
  github: {
    tier: 'oauth' | 'essential';
    syncFrequency: number; // milliseconds
    priority: number; // 0-3 (lower = higher priority)
  };
  leetcode: {
    tier: 'premium' | 'essential';
    syncFrequency: number; // milliseconds  
    priority: number; // 0-3 (lower = higher priority)
  };
  isActive: boolean; // Active in last 24 hours
}

@Injectable()
export class UserTierService {
  private readonly logger = new Logger(UserTierService.name);

  // Sync frequencies in milliseconds
  private readonly SYNC_FREQUENCIES = {
    GITHUB_OAUTH_ACTIVE: 2 * 60 * 1000,        // 2 minutes for active OAuth users
    GITHUB_OAUTH_INACTIVE: 30 * 60 * 1000,     // 30 minutes for inactive OAuth users
    GITHUB_ESSENTIAL: 6 * 60 * 60 * 1000,      // 6 hours for essential users
    LEETCODE_PREMIUM_ACTIVE: 60 * 60 * 1000,   // 1 hour for active premium users
    LEETCODE_PREMIUM_INACTIVE: 6 * 60 * 60 * 1000, // 6 hours for inactive premium users
    LEETCODE_ESSENTIAL: 6 * 60 * 60 * 1000,    // 6 hours for essential users
    INACTIVE_USER: 24 * 60 * 60 * 1000,        // 24 hours for very inactive users
  };

  constructor(
    private prisma: PrismaService,
    private githubTokenService: GitHubTokenService,
  ) {}

  async getUserTier(userId: string): Promise<UserTier> {
    try {
      // Get user data with premium status and activity
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: {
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
      });

      if (!user) {
        throw new Error(`User ${userId} not found`);
      }

      // Check if user is active (logged in within 24 hours)
      const isActive = this.isUserActive(user.lastLoginAt);

      // Determine GitHub tier
      const githubTier = await this.getGitHubTier(userId, user.githubUsername, isActive);
      
      // Determine LeetCode tier
      const leetcodeTier = this.getLeetCodeTier(user.developerProfile, isActive);

      return {
        github: githubTier,
        leetcode: leetcodeTier,
        isActive,
      };
    } catch (error: any) {
      this.logger.error(`Failed to get user tier for ${userId}:`, error);
      
      // Return safe defaults on error
      return {
        github: {
          tier: 'essential',
          syncFrequency: this.SYNC_FREQUENCIES.GITHUB_ESSENTIAL,
          priority: 3,
        },
        leetcode: {
          tier: 'essential',
          syncFrequency: this.SYNC_FREQUENCIES.LEETCODE_ESSENTIAL,
          priority: 3,
        },
        isActive: false,
      };
    }
  }

  private async getGitHubTier(
    userId: string, 
    githubUsername: string | null, 
    isActive: boolean
  ): Promise<UserTier['github']> {
    if (!githubUsername) {
      return {
        tier: 'essential',
        syncFrequency: this.SYNC_FREQUENCIES.GITHUB_ESSENTIAL,
        priority: 3,
      };
    }

    // Check if user has OAuth token (indicates OAuth tier)
    const hasOAuthToken = await this.githubTokenService.hasToken(userId);

    if (hasOAuthToken) {
      return {
        tier: 'oauth',
        syncFrequency: isActive 
          ? this.SYNC_FREQUENCIES.GITHUB_OAUTH_ACTIVE 
          : this.SYNC_FREQUENCIES.GITHUB_OAUTH_INACTIVE,
        priority: isActive ? 1 : 2, // High priority for active OAuth users
      };
    }

    return {
      tier: 'essential',
      syncFrequency: this.SYNC_FREQUENCIES.GITHUB_ESSENTIAL,
      priority: 3,
    };
  }

  private getLeetCodeTier(
    profile: { isPremium: boolean; premiumUntil: Date | null } | null,
    isActive: boolean
  ): UserTier['leetcode'] {
    const isPremium = this.isPremiumActive(profile);

    if (isPremium) {
      return {
        tier: 'premium',
        syncFrequency: isActive 
          ? this.SYNC_FREQUENCIES.LEETCODE_PREMIUM_ACTIVE 
          : this.SYNC_FREQUENCIES.LEETCODE_PREMIUM_INACTIVE,
        priority: isActive ? 1 : 2, // High priority for active premium users
      };
    }

    return {
      tier: 'essential',
      syncFrequency: this.SYNC_FREQUENCIES.LEETCODE_ESSENTIAL,
      priority: 3,
    };
  }

  private isUserActive(lastLoginAt: Date | null): boolean {
    if (!lastLoginAt) return false;
    
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    return lastLoginAt > twentyFourHoursAgo;
  }

  private isPremiumActive(profile: { isPremium: boolean; premiumUntil: Date | null } | null): boolean {
    if (!profile || !profile.isPremium) return false;
    
    // If no expiration date, assume active
    if (!profile.premiumUntil) return true;
    
    // Check if premium hasn't expired
    return profile.premiumUntil > new Date();
  }

  // Batch method for getting multiple user tiers (for scheduler)
  async getUserTiers(userIds: string[]): Promise<Map<string, UserTier>> {
    const tiers = new Map<string, UserTier>();
    
    // Process in batches to avoid overwhelming the database
    const batchSize = 50;
    for (let i = 0; i < userIds.length; i += batchSize) {
      const batch = userIds.slice(i, i + batchSize);
      
      const batchPromises = batch.map(async (userId) => {
        try {
          const tier = await this.getUserTier(userId);
          return { userId, tier };
        } catch (error) {
          this.logger.warn(`Failed to get tier for user ${userId}:`, error);
          return null;
        }
      });

      const results = await Promise.all(batchPromises);
      
      results.forEach((result) => {
        if (result) {
          tiers.set(result.userId, result.tier);
        }
      });
    }

    return tiers;
  }

  // Helper method to get sync frequency for a specific platform
  getSyncFrequency(tier: UserTier, platform: 'github' | 'leetcode'): number {
    return tier[platform].syncFrequency;
  }

  // Helper method to get priority for a specific platform
  getPriority(tier: UserTier, platform: 'github' | 'leetcode'): number {
    return tier[platform].priority;
  }

  // Get human-readable tier description
  getTierDescription(tier: UserTier): {
    github: string;
    leetcode: string;
    nextSync: { github: string; leetcode: string };
  } {
    const formatFrequency = (ms: number): string => {
      const minutes = Math.floor(ms / (60 * 1000));
      const hours = Math.floor(minutes / 60);
      
      if (hours >= 1) {
        return `${hours} hour${hours > 1 ? 's' : ''}`;
      }
      return `${minutes} minute${minutes > 1 ? 's' : ''}`;
    };

    return {
      github: `${tier.github.tier.toUpperCase()} (${formatFrequency(tier.github.syncFrequency)})`,
      leetcode: `${tier.leetcode.tier.toUpperCase()} (${formatFrequency(tier.leetcode.syncFrequency)})`,
      nextSync: {
        github: formatFrequency(tier.github.syncFrequency),
        leetcode: formatFrequency(tier.leetcode.syncFrequency),
      },
    };
  }
}