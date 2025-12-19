import axios from "axios";
import { prisma } from "@repo/database";
import { redis, CACHE_TTL } from "../config/redis";
import { logger } from "../config/logger";
import { ActivityTrackerService, DetailedActivity } from "./activity-tracker";
import { ProxyService } from "./proxy.service";
import { batchDbService } from "./batch-database.service";

interface LeetCodeStats {
  // Basic profile
  username: string;
  realName?: string;
  avatar?: string;
  ranking: number;

  // Problem solving stats
  totalSolved: number;
  easySolved: number;
  mediumSolved: number;
  hardSolved: number;

  // Total problems available
  totalQuestions: number;
  easyQuestions: number;
  mediumQuestions: number;
  hardQuestions: number;

  // Acceptance rate
  acceptanceRate: number;

  // Contest stats
  contestRating?: number;
  contestRanking?: number;
  contestAttended?: number;

  // Recent activity
  recentSubmissions: LeetCodeSubmission[];

  // Badges and achievements
  badges: LeetCodeBadge[];

  // Skills and categories
  skillStats: LeetCodeSkill[];
}

interface LeetCodeSubmission {
  id: string;
  title: string;
  titleSlug: string;
  timestamp: Date;
  statusDisplay: string;
  lang: string;
}

interface LeetCodeBadge {
  id: string;
  name: string;
  shortName: string;
  displayName: string;
  icon: string;
  creationDate: Date;
}

interface LeetCodeSkill {
  tagName: string;
  tagSlug: string;
  problemsSolved: number;
}

export class LeetCodeService {
  private readonly baseUrl = "https://leetcode.com/graphql";
  private readonly profileUrl = "https://leetcode.com";
  private activityTracker: ActivityTrackerService;
  private proxyService: ProxyService;

  constructor() {
    this.activityTracker = new ActivityTrackerService();
    this.proxyService = new ProxyService();
  }

  async fetchUserStats(
    username: string,
    useCache = true,
    userId?: string,
    tier: "essential" | "premium" = "essential",
  ): Promise<LeetCodeStats & { tier: string }> {
    const cacheKey = `leetcode:stats:${username}:${tier}`;

    if (useCache) {
      const cached = await redis.get(cacheKey);
      if (cached) {
        logger.debug(`Cache hit for LeetCode ${tier} stats: ${username}`);
        return JSON.parse(cached);
      }
    }

    logger.info(`Fetching LeetCode ${tier} stats for: ${username}`);

    try {
      if (tier === "premium") {
        return await this.fetchPremiumStats(username, userId, useCache);
      } else {
        return await this.fetchEssentialStats(username, userId, useCache);
      }
    } catch (error: any) {
      logger.error(
        `Failed to fetch LeetCode ${tier} stats for ${username}:`,
        error.message,
      );
      throw error;
    }
  }

  // Essential tier: 2 API calls, basic stats only
  private async fetchEssentialStats(
    username: string,
    userId?: string,
    useCache = true,
  ): Promise<LeetCodeStats & { tier: string }> {
    logger.info(`Fetching essential LeetCode stats for: ${username}`);

    // Parallel API calls for efficiency
    const [profile, problemStats] = await Promise.all([
      this.fetchProfile(username),
      this.fetchProblemStats(username),
    ]);

    const stats: LeetCodeStats & { tier: string } = {
      username,
      realName: profile.realName,
      avatar: profile.avatar,
      ranking: profile.ranking,

      totalSolved: problemStats.totalSolved,
      easySolved: problemStats.easySolved,
      mediumSolved: problemStats.mediumSolved,
      hardSolved: problemStats.hardSolved,

      totalQuestions: problemStats.totalQuestions,
      easyQuestions: problemStats.easyQuestions,
      mediumQuestions: problemStats.mediumQuestions,
      hardQuestions: problemStats.hardQuestions,

      acceptanceRate: problemStats.acceptanceRate,

      contestRating: undefined,
      contestRanking: undefined,
      contestAttended: undefined,
      recentSubmissions: [],
      badges: [],
      skillStats: [],

      tier: "essential",
    };

    const cacheKey = `leetcode:stats:${username}:essential`;
    await redis.setex(
      cacheKey,
      CACHE_TTL.LEETCODE_PROFILE / 2,
      JSON.stringify(stats),
    );

    logger.info(
      `Fetched LeetCode essential stats for ${username}: ${this.calculateScore(stats)} points`,
    );

    return stats;
  }

  // Premium tier: 5-6 API calls, full analysis
  private async fetchPremiumStats(
    username: string,
    userId?: string,
    useCache = true,
  ): Promise<LeetCodeStats & { tier: string }> {
    logger.info(`Fetching premium LeetCode stats for: ${username}`);

    try {
      // Parallel API calls for efficiency
      const [profile, problemStats, recentSubmissions, badges, skillStats] =
        await Promise.all([
          this.fetchProfile(username),
          this.fetchProblemStats(username),
          this.fetchRecentSubmissions(username),
          this.fetchBadges(username),
          this.fetchSkillStats(username),
        ]);

      const stats: LeetCodeStats & { tier: string } = {
        username,
        realName: profile.realName,
        avatar: profile.avatar,
        ranking: profile.ranking,

        totalSolved: problemStats.totalSolved,
        easySolved: problemStats.easySolved,
        mediumSolved: problemStats.mediumSolved,
        hardSolved: problemStats.hardSolved,

        totalQuestions: problemStats.totalQuestions,
        easyQuestions: problemStats.easyQuestions,
        mediumQuestions: problemStats.mediumQuestions,
        hardQuestions: problemStats.hardQuestions,

        acceptanceRate: problemStats.acceptanceRate,

        contestRating: profile.contestRating,
        contestRanking: profile.contestRanking,
        contestAttended: profile.contestAttended,

        recentSubmissions,
        badges,
        skillStats,

        tier: "premium",
      };

      // Track detailed activities if userId is provided
      if (userId) {
        await this.trackDetailedActivities(
          userId,
          username,
          stats,
          recentSubmissions,
          badges,
          skillStats,
        );
      }

      await redis.setex(
        `leetcode:stats:${username}:premium`,
        CACHE_TTL.LEETCODE_PROFILE,
        JSON.stringify(stats),
      );

      logger.info(
        `Fetched LeetCode premium stats for ${username}: ${this.calculateScore(stats)} points`,
      );

      return stats;
    } catch (error: any) {
      logger.error(
        `Failed to fetch LeetCode stats for ${username}:`,
        error.message,
      );
      throw error;
    }
  }

  private async fetchProfile(username: string): Promise<any> {
    const query = `
      query getUserProfile($username: String!) {
        matchedUser(username: $username) {
          username
          profile {
            realName
            userAvatar
            ranking
            reputation
            starRating
          }
          contestBadge {
            name
            expired
            hoverText
            icon
          }
        }
      }
    `;

    const response = await this.makeGraphQLRequest(query, { username });
    const user = response.data.matchedUser;

    if (!user) {
      throw new Error(`LeetCode user ${username} not found`);
    }

    return {
      realName: user.profile?.realName,
      avatar: user.profile?.userAvatar,
      ranking: user.profile?.ranking || 0,
      contestRating: user.contestBadge?.name
        ? parseInt(user.contestBadge.name)
        : undefined,
      contestRanking: user.profile?.ranking,
      contestAttended: 0, // Would need additional API call
    };
  }

  private async fetchProblemStats(username: string): Promise<any> {
    const query = `
      query getUserProfile($username: String!) {
        allQuestionsCount {
          difficulty
          count
        }
        matchedUser(username: $username) {
          problemsSolvedBeatsStats {
            difficulty
            percentage
          }
          submitStatsGlobal {
            acSubmissionNum {
              difficulty
              count
            }
          }
        }
      }
    `;

    const response = await this.makeGraphQLRequest(query, { username });
    const user = response.data.matchedUser;
    const allQuestions = response.data.allQuestionsCount;

    if (!user) {
      throw new Error(`LeetCode user ${username} not found`);
    }

    // Parse total questions
    const totalQuestions =
      allQuestions.find((q: any) => q.difficulty === "All")?.count || 0;
    const easyQuestions =
      allQuestions.find((q: any) => q.difficulty === "Easy")?.count || 0;
    const mediumQuestions =
      allQuestions.find((q: any) => q.difficulty === "Medium")?.count || 0;
    const hardQuestions =
      allQuestions.find((q: any) => q.difficulty === "Hard")?.count || 0;

    // Parse solved problems
    const acSubmissions = user.submitStatsGlobal?.acSubmissionNum || [];
    const totalSolved =
      acSubmissions.find((s: any) => s.difficulty === "All")?.count || 0;
    const easySolved =
      acSubmissions.find((s: any) => s.difficulty === "Easy")?.count || 0;
    const mediumSolved =
      acSubmissions.find((s: any) => s.difficulty === "Medium")?.count || 0;
    const hardSolved =
      acSubmissions.find((s: any) => s.difficulty === "Hard")?.count || 0;

    const acceptanceRate =
      totalSolved > 0 ? (totalSolved / totalQuestions) * 100 : 0;

    return {
      totalSolved,
      easySolved,
      mediumSolved,
      hardSolved,
      totalQuestions,
      easyQuestions,
      mediumQuestions,
      hardQuestions,
      acceptanceRate,
    };
  }

  private async fetchRecentSubmissions(
    username: string,
  ): Promise<LeetCodeSubmission[]> {
    const query = `
      query getRecentSubmissions($username: String!, $limit: Int!) {
        recentSubmissionList(username: $username, limit: $limit) {
          title
          titleSlug
          timestamp
          statusDisplay
          lang
        }
      }
    `;

    try {
      const response = await this.makeGraphQLRequest(query, {
        username,
        limit: 20,
      });
      const submissions = response.data.recentSubmissionList || [];

      return submissions.map((sub: any) => ({
        id: `${sub.titleSlug}-${sub.timestamp}`,
        title: sub.title,
        titleSlug: sub.titleSlug,
        timestamp: new Date(parseInt(sub.timestamp) * 1000),
        statusDisplay: sub.statusDisplay,
        lang: sub.lang,
      }));
    } catch (error) {
      logger.warn(`Could not fetch recent submissions for ${username}`);
      return [];
    }
  }

  private async fetchBadges(username: string): Promise<LeetCodeBadge[]> {
    const query = `
      query getUserProfile($username: String!) {
        matchedUser(username: $username) {
          badges {
            id
            name
            shortName
            displayName
            icon
            hoverText
            medal {
              slug
              config {
                iconGif
                iconGifBackground
              }
            }
            creationDate
          }
        }
      }
    `;

    try {
      const response = await this.makeGraphQLRequest(query, { username });
      const user = response.data.matchedUser;

      if (!user?.badges) return [];

      return user.badges.map((badge: any) => ({
        id: badge.id,
        name: badge.name,
        shortName: badge.shortName,
        displayName: badge.displayName,
        icon: badge.icon,
        creationDate: new Date(badge.creationDate),
      }));
    } catch (error) {
      logger.warn(`Could not fetch badges for ${username}`);
      return [];
    }
  }

  private async fetchSkillStats(username: string): Promise<LeetCodeSkill[]> {
    const query = `
      query getSkillStats($username: String!) {
        matchedUser(username: $username) {
          tagProblemCounts {
            advanced {
              tagName
              tagSlug
              problemsSolved
            }
            intermediate {
              tagName
              tagSlug
              problemsSolved
            }
            fundamental {
              tagName
              tagSlug
              problemsSolved
            }
          }
        }
      }
    `;

    try {
      const response = await this.makeGraphQLRequest(query, { username });
      const user = response.data.matchedUser;

      if (!user?.tagProblemCounts) return [];

      const allSkills = [
        ...(user.tagProblemCounts.advanced || []),
        ...(user.tagProblemCounts.intermediate || []),
        ...(user.tagProblemCounts.fundamental || []),
      ];

      return allSkills
        .filter((skill: any) => skill.problemsSolved > 0)
        .sort((a: any, b: any) => b.problemsSolved - a.problemsSolved)
        .slice(0, 20); // Top 20 skills
    } catch (error) {
      logger.warn(`Could not fetch skill stats for ${username}`);
      return [];
    }
  }

  private async makeGraphQLRequest(
    query: string,
    variables: any,
  ): Promise<any> {
    const maxRetries = 3;
    let lastError: Error | null = null;

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      // Try with proxy if available, otherwise direct connection
      const proxyUrl = this.proxyService.getNextProxy();

      try {
        const axiosConfig: any = {
          headers: {
            "Content-Type": "application/json",
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36",
            Accept: "application/json",
            "Accept-Language": "en-US,en;q=0.9",
            Referer: "https://leetcode.com/",
            Origin: "https://leetcode.com",
          },
          timeout: parseInt(process.env.PROXY_TIMEOUT || "30000"),
        };
        if (proxyUrl) {
          try {
            const url = new URL(proxyUrl);
            axiosConfig.proxy = {
              protocol: url.protocol.slice(0, -1),
              host: url.hostname,
              port: parseInt(url.port),
              auth:
                url.username && url.password
                  ? {
                      username: url.username,
                      password: url.password,
                    }
                  : undefined,
            };
            logger.debug(`Using proxy: ${proxyUrl}`);
          } catch (urlError) {
            logger.warn(
              `Invalid proxy URL: ${proxyUrl}, using direct connection`,
            );
          }
        }

        const response = await axios.post(
          this.baseUrl,
          { query, variables },
          axiosConfig,
        );

        if (response.data.errors) {
          const errorMsg = `GraphQL errors: ${JSON.stringify(response.data.errors)}`;
          logger.warn(errorMsg);
          throw new Error(errorMsg);
        }

        if (proxyUrl) {
          this.proxyService.markProxySuccess(proxyUrl);
        }

        return response.data;
      } catch (error: any) {
        lastError = error;

        if (proxyUrl) {
          this.proxyService.markProxyFailed(proxyUrl);
        }

        logger.warn(
          `LeetCode API attempt ${attempt + 1}/${maxRetries} failed:`,
          {
            error: error.message,
            status: error.response?.status,
            code: error.code,
            url: this.baseUrl,
          },
        );

        const isRetryableError =
          error.code === "ECONNRESET" ||
          error.code === "ETIMEDOUT" ||
          error.response?.status === 429 ||
          error.response?.status >= 500;

        if (!isRetryableError || attempt === maxRetries - 1) {
          break;
        }

        const delay = Math.pow(2, attempt) * 1000 + Math.random() * 1000;
        logger.debug(`Retrying in ${delay}ms...`);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }

    throw lastError || new Error("All proxy attempts failed");
  }

  // Calculate LeetCode score based on your point system
  calculateScore(stats: LeetCodeStats): number {
    let score = 0;

    // Easy problems: +2pts each
    score += stats.easySolved * 2;

    // Medium problems: +4pts each
    score += stats.mediumSolved * 4;

    // Hard problems: +6pts each
    score += stats.hardSolved * 6;

    return score;
  }

  async saveStats(
    userId: string,
    username: string,
    stats: LeetCodeStats,
    score: number,
  ): Promise<void> {
    try {
      await prisma.developerProfile.upsert({
        where: { userId },
        create: {
          userId,
          leetcodeStats: stats as any,
          leetcodeScore: score,
          leetcodeAnalyzedAt: new Date(),
        },
        update: {
          leetcodeStats: stats as any,
          leetcodeScore: score,
          leetcodeAnalyzedAt: new Date(),
        },
      });

      logger.info(`Saved LeetCode stats for user ${userId}: score ${score}`);
    } catch (error: any) {
      logger.error(`Failed to save LeetCode stats for user ${userId}:`, error);
      throw error;
    }
  }

  private async trackDetailedActivities(
    userId: string,
    username: string,
    stats: LeetCodeStats,
    recentSubmissions: LeetCodeSubmission[],
    badges: LeetCodeBadge[],
    skillStats: LeetCodeSkill[],
  ): Promise<void> {
    logger.info(
      `Tracking detailed LeetCode activities for user ${userId} (${username})`,
    );

    try {
      // Track problem solving activities
      await this.trackProblemSolvingActivities(userId, stats);

      // Batch all activity tracking for optimal performance
      const batchActivities = [];

      // Prepare submission activities
      for (const submission of recentSubmissions) {
        const activity = this.createSubmissionActivity(userId, submission);
        if (activity) batchActivities.push(activity);
      }

      // Prepare badge activities
      for (const badge of badges) {
        const activity = this.createBadgeActivity(userId, badge);
        if (activity) batchActivities.push(activity);
      }

      // Prepare skill activities (top 20 skills)
      for (const skill of skillStats.slice(0, 20)) {
        const activity = this.createSkillActivity(userId, skill);
        if (activity) batchActivities.push(activity);
      }

      // Batch process all activities using BatchDatabaseService
      if (batchActivities.length > 0) {
        await batchDbService.addActivityBatch(batchActivities);
        logger.info(
          `Batched ${batchActivities.length} LeetCode activities for user ${userId}`,
        );
      }

      // Track contest participation
      if (stats.contestRating && stats.contestRanking) {
        await this.trackContestActivity(userId, stats);
      }

      logger.info(
        `Detailed LeetCode activity tracking completed for user ${userId}`,
      );
    } catch (error: any) {
      logger.error(
        `Failed to track detailed LeetCode activities for user ${userId}:`,
        error,
      );
    }
  }

  private async trackProblemSolvingActivities(
    userId: string,
    stats: LeetCodeStats,
  ): Promise<void> {
    const difficulties = [
      {
        name: "Easy",
        solved: stats.easySolved,
        total: stats.easyQuestions,
        score: 2,
      },
      {
        name: "Medium",
        solved: stats.mediumSolved,
        total: stats.mediumQuestions,
        score: 4,
      },
      {
        name: "Hard",
        solved: stats.hardSolved,
        total: stats.hardQuestions,
        score: 6,
      },
    ];

    for (const difficulty of difficulties) {
      if (difficulty.solved > 0) {
        const activity: Omit<DetailedActivity, "id"> = {
          userId,
          platform: "leetcode",
          type: "problem-solving",
          title: `Solved ${difficulty.solved} ${difficulty.name} Problems`,
          description: `Completed ${difficulty.solved} out of ${difficulty.total} ${difficulty.name.toLowerCase()} problems`,
          url: `https://leetcode.com/${stats.username}/`,
          metadata: {
            difficulty: difficulty.name.toLowerCase(),
            solved: difficulty.solved,
            total: difficulty.total,
            percentage: Math.round(
              (difficulty.solved / difficulty.total) * 100,
            ),
          },
          timestamp: new Date(),
          score: difficulty.solved * difficulty.score,
          category: "problem-solving",
          difficulty: difficulty.name.toLowerCase() as
            | "easy"
            | "medium"
            | "hard",
          tags: ["leetcode", "problem-solving", difficulty.name.toLowerCase()],
        };

        await this.activityTracker.trackActivity(activity);
      }
    }
  }

  private createSubmissionActivity(
    userId: string,
    submission: LeetCodeSubmission,
  ): any | null {
    try {
      return {
        userId,
        platform: "leetcode",
        type: "submission",
        title: `${submission.statusDisplay}: ${submission.title}`,
        description: `Submitted solution for ${submission.title} in ${submission.lang}`,
        url: `https://leetcode.com/problems/${submission.titleSlug}/`,
        metadata: {
          problemTitle: submission.title,
          problemSlug: submission.titleSlug,
          language: submission.lang,
          status: submission.statusDisplay,
        },
        timestamp: submission.timestamp,
        score: 0, // Score is calculated from aggregate stats, not individual submissions
        category: "submission",
        tags: ["leetcode", "submission", submission.lang.toLowerCase()],
        externalId: submission.id, // Use submission ID for deduplication
      };
    } catch (error: any) {
      logger.warn(
        `Failed to create submission activity for ${submission.title}:`,
        error,
      );
      return null;
    }
  }

  private async trackSubmissionActivity(
    userId: string,
    submission: LeetCodeSubmission,
  ): Promise<void> {
    const activity = this.createSubmissionActivity(userId, submission);
    if (activity) {
      await this.activityTracker.trackActivity(activity);
    }
  }

  private createBadgeActivity(
    userId: string,
    badge: LeetCodeBadge,
  ): any | null {
    try {
      return {
        userId,
        platform: "leetcode",
        type: "achievement",
        title: `Earned Badge: ${badge.displayName}`,
        description: `Achieved ${badge.name} badge`,
        url: `https://leetcode.com/`,
        metadata: {
          badgeId: badge.id,
          badgeName: badge.name,
          shortName: badge.shortName,
          displayName: badge.displayName,
          icon: badge.icon,
        },
        timestamp: badge.creationDate,
        score: this.calculateBadgeScore(badge),
        category: "achievement",
        tags: [
          "leetcode",
          "badge",
          "achievement",
          badge.shortName.toLowerCase(),
        ],
        externalId: badge.id, // Use badge ID for deduplication
      };
    } catch (error: any) {
      logger.warn(`Failed to create badge activity for ${badge.name}:`, error);
      return null;
    }
  }

  private async trackBadgeActivity(
    userId: string,
    badge: LeetCodeBadge,
  ): Promise<void> {
    const activity = this.createBadgeActivity(userId, badge);
    if (activity) {
      await this.activityTracker.trackActivity(activity);
    }
  }

  private createSkillActivity(
    userId: string,
    skill: LeetCodeSkill,
  ): any | null {
    try {
      return {
        userId,
        platform: "leetcode",
        type: "skill-development",
        title: `${skill.tagName}: ${skill.problemsSolved} Problems`,
        description: `Solved ${skill.problemsSolved} problems in ${skill.tagName}`,
        url: `https://leetcode.com/tag/${skill.tagSlug}/`,
        metadata: {
          skillName: skill.tagName,
          skillSlug: skill.tagSlug,
          problemsSolved: skill.problemsSolved,
        },
        timestamp: new Date(),
        score: skill.problemsSolved * 1, // 1 point per problem in this skill
        category: "skill-development",
        tags: ["leetcode", "skill", skill.tagSlug, "problem-category"],
      };
    } catch (error: any) {
      logger.warn(
        `Failed to create skill activity for ${skill.tagName}:`,
        error,
      );
      return null;
    }
  }

  private async trackSkillActivity(
    userId: string,
    skill: LeetCodeSkill,
  ): Promise<void> {
    const activity = this.createSkillActivity(userId, skill);
    if (activity) {
      await this.activityTracker.trackActivity(activity);
    }
  }

  private async trackContestActivity(
    userId: string,
    stats: LeetCodeStats,
  ): Promise<void> {
    try {
      const activity: Omit<DetailedActivity, "id"> = {
        userId,
        platform: "leetcode",
        type: "contest",
        title: `Contest Rating: ${stats.contestRating}`,
        description: `Current contest ranking: ${stats.contestRanking}, attended ${stats.contestAttended} contests`,
        url: `https://leetcode.com/`,
        metadata: {
          rating: stats.contestRating,
          ranking: stats.contestRanking,
          attended: stats.contestAttended,
        },
        timestamp: new Date(),
        score: this.calculateContestScore(stats),
        category: "contest",
        tags: ["leetcode", "contest", "competitive-programming"],
      };

      await this.activityTracker.trackActivity(activity);
    } catch (error: any) {
      logger.warn(`Failed to track contest activity:`, error);
    }
  }

  private calculateBadgeScore(badge: LeetCodeBadge): number {
    // Different badges have different values
    const badgeScores: { [key: string]: number } = {
      annual: 20,
      guardian: 15,
      knight: 10,
      "study-plan": 5,
      daily: 3,
    };

    const badgeType = badge.shortName.toLowerCase();

    for (const [type, score] of Object.entries(badgeScores)) {
      if (badgeType.includes(type)) {
        return score;
      }
    }

    return 5; // Default badge score
  }

  private calculateContestScore(stats: LeetCodeStats): number {
    let score = 0;

    // Base score for participating in contests
    score += (stats.contestAttended || 0) * 5;

    // Rating-based bonus
    if (stats.contestRating) {
      if (stats.contestRating >= 2000)
        score += 50; // Expert level
      else if (stats.contestRating >= 1600)
        score += 30; // Advanced level
      else if (stats.contestRating >= 1200)
        score += 20; // Intermediate level
      else score += 10; // Beginner level
    }

    // Ranking bonus
    if (stats.contestRanking) {
      if (stats.contestRanking <= 1000)
        score += 30; // Top 1000
      else if (stats.contestRanking <= 5000)
        score += 20; // Top 5000
      else if (stats.contestRanking <= 10000) score += 10; // Top 10000
    }

    return score;
  }
}
