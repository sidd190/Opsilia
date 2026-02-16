import { Injectable, Inject, Logger } from "@nestjs/common";
import { PrismaService } from "../database/prisma.service";

export interface PercentileFilters {
  language?: string;
  technology?: string;
  minGitHubActivity?: number;
  minLeetCodeActivity?: number;
}

export interface PercentileResults {
  overall: number;
  github: number;
  leetcode: number;
  language?: number;
  technology?: number;
  totalDevelopers: number;
}

@Injectable()
export class PercentileService {
  private readonly logger = new Logger(PercentileService.name);

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  /**
   * Calculate developer's percentile rankings across different dimensions
   */
  async calculatePercentiles(
    userId: string,
    filters?: PercentileFilters,
  ): Promise<PercentileResults> {
    try {
      // Get user's scores
      const userProfile = await this.prisma.developerProfile.findUnique({
        where: { userId },
        select: {
          combinedScore: true,
          githubScore: true,
          leetcodeScore: true,
          skills: true,
          githubStats: true,
          leetcodeStats: true,
        },
      });

      if (!userProfile) {
        return {
          overall: 0,
          github: 0,
          leetcode: 0,
          totalDevelopers: 0,
        };
      }

      // Build where clause for filtering
      const whereClause: any = {};

      // Filter by language/technology if specified
      if (filters?.language || filters?.technology) {
        const skillsFilter: any[] = [];
        if (filters.language) {
          skillsFilter.push({ skills: { has: filters.language } });
        }
        if (filters.technology) {
          skillsFilter.push({ skills: { has: filters.technology } });
        }
        if (skillsFilter.length > 0) {
          whereClause.OR = skillsFilter;
        }
      }

      // Filter by minimum GitHub activity
      if (filters?.minGitHubActivity) {
        whereClause.githubScore = { gte: filters.minGitHubActivity };
      }

      // Filter by minimum LeetCode activity
      if (filters?.minLeetCodeActivity) {
        whereClause.leetcodeScore = { gte: filters.minLeetCodeActivity };
      }

      // Get total count of developers matching filters
      const totalDevelopers = await this.prisma.developerProfile.count({
        where: whereClause,
      });

      if (totalDevelopers === 0) {
        return {
          overall: 0,
          github: 0,
          leetcode: 0,
          totalDevelopers: 0,
        };
      }

      // Calculate percentiles
      const [overallPercentile, githubPercentile, leetcodePercentile] =
        await Promise.all([
          this.calculatePercentile(
            "combinedScore",
            userProfile.combinedScore || 0,
            whereClause,
            totalDevelopers,
          ),
          this.calculatePercentile(
            "githubScore",
            userProfile.githubScore || 0,
            whereClause,
            totalDevelopers,
          ),
          this.calculatePercentile(
            "leetcodeScore",
            userProfile.leetcodeScore || 0,
            whereClause,
            totalDevelopers,
          ),
        ]);

      // Calculate language-specific percentile if filter is applied
      let languagePercentile: number | undefined;
      if (filters?.language) {
        languagePercentile = await this.calculateLanguagePercentile(
          userId,
          filters.language,
          userProfile.githubStats as any,
          userProfile.leetcodeStats as any,
        );
      }

      // Calculate technology-specific percentile if filter is applied
      let technologyPercentile: number | undefined;
      if (filters?.technology) {
        technologyPercentile = await this.calculateTechnologyPercentile(
          userId,
          filters.technology,
          userProfile.skills || [],
        );
      }

      return {
        overall: overallPercentile,
        github: githubPercentile,
        leetcode: leetcodePercentile,
        language: languagePercentile,
        technology: technologyPercentile,
        totalDevelopers,
      };
    } catch (error) {
      this.logger.error(
        `Failed to calculate percentiles for user ${userId}:`,
        error,
      );
      return {
        overall: 0,
        github: 0,
        leetcode: 0,
        totalDevelopers: 0,
      };
    }
  }

  /**
   * Calculate percentile for a specific score field
   */
  private async calculatePercentile(
    field: "combinedScore" | "githubScore" | "leetcodeScore",
    userScore: number,
    whereClause: any,
    totalDevelopers: number,
  ): Promise<number> {
    if (totalDevelopers === 0 || userScore === 0) return 0;

    // Count how many developers have a higher score
    const betterCount = await this.prisma.developerProfile.count({
      where: {
        ...whereClause,
        [field]: { gt: userScore },
      },
    });

    // Percentile = (1 - (betterCount / totalDevelopers)) * 100
    const percentile = Math.round((1 - betterCount / totalDevelopers) * 100);
    return Math.max(0, Math.min(100, percentile));
  }

  /**
   * Calculate language-specific percentile based on GitHub language usage
   */
  private async calculateLanguagePercentile(
    userId: string,
    language: string,
    githubStats: any,
    leetcodeStats: any,
  ): Promise<number> {
    // This would require analyzing language-specific metrics
    // For now, return a simplified calculation
    // TODO: Implement detailed language analysis
    return 50; // Placeholder
  }

  /**
   * Calculate technology-specific percentile
   */
  private async calculateTechnologyPercentile(
    userId: string,
    technology: string,
    userSkills: string[],
  ): Promise<number> {
    // Count developers with this technology
    const totalWithTech = await this.prisma.developerProfile.count({
      where: {
        skills: { has: technology },
      },
    });

    if (totalWithTech === 0) return 100;

    // Get average score for developers with this technology
    const avgScore = await this.prisma.developerProfile.aggregate({
      where: {
        skills: { has: technology },
      },
      _avg: {
        combinedScore: true,
      },
    });

    const userProfile = await this.prisma.developerProfile.findUnique({
      where: { userId },
      select: { combinedScore: true },
    });

    const userScore = userProfile?.combinedScore || 0;
    const averageScore = avgScore._avg.combinedScore || 0;

    // Simple percentile based on score comparison
    if (userScore >= averageScore) {
      return Math.min(
        100,
        Math.round(50 + ((userScore - averageScore) / averageScore) * 50),
      );
    } else {
      return Math.max(
        0,
        Math.round(50 - ((averageScore - userScore) / averageScore) * 50),
      );
    }
  }

  /**
   * Get available languages and technologies for filtering
   */
  async getAvailableFilters(): Promise<{
    languages: string[];
    technologies: string[];
  }> {
    try {
      const profiles = await this.prisma.developerProfile.findMany({
        select: {
          skills: true,
        },
        where: {
          skills: { isEmpty: false },
        },
      });

      const allSkills = new Set<string>();
      profiles.forEach((profile) => {
        profile.skills.forEach((skill) => allSkills.add(skill));
      });

      // Common languages
      const languages = [
        "JavaScript",
        "TypeScript",
        "Python",
        "Java",
        "C++",
        "C#",
        "Go",
        "Rust",
        "Ruby",
        "PHP",
        "Swift",
        "Kotlin",
        "Dart",
        "R",
        "Scala",
        "Clojure",
      ];

      // Filter to only include skills that are in the database
      const availableLanguages = languages.filter((lang) =>
        allSkills.has(lang),
      );
      const availableTechnologies = Array.from(allSkills).filter(
        (skill) => !languages.includes(skill),
      );

      return {
        languages: availableLanguages,
        technologies: availableTechnologies.slice(0, 50), // Limit to top 50
      };
    } catch (error) {
      this.logger.error("Failed to get available filters:", error);
      return {
        languages: [],
        technologies: [],
      };
    }
  }
}
