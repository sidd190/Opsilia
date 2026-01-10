// Data Snapshot Types
export interface UserDataSnapshot {
  userId: string;
  timestamp: Date;
  version: number;

  // User Profile Data
  profile: {
    name?: string;
    location?: string;
    experience?: number;
    targetRoles: string[];
    skills: string[];
  };

  // GitHub Data (processed from existing githubStats)
  github: {
    username?: string;
    stats: {
      publicRepos: number;
      totalStars: number;
      totalForks: number;
      followers: number;
      totalCommits: number;
      totalPRs: number;
      totalIssues: number;
      totalReviews: number;
    };
    languages: Array<{
      name: string;
      percentage: number;
    }>;
    topRepos: Array<{
      name: string;
      stars: number;
      language: string;
      description?: string;
    }>;
    recentActivity?: Array<{
      type: string;
      title: string;
      timestamp: Date;
      repository?: string;
    }>;
  };

  // LeetCode Data (processed from existing leetcodeStats)
  leetcode: {
    username?: string;
    stats: {
      totalSolved: number;
      easySolved: number;
      mediumSolved: number;
      hardSolved: number;
      acceptanceRate: number;
      ranking?: number;
    };
    recentSubmissions?: Array<{
      title: string;
      difficulty: "easy" | "medium" | "hard";
      status: string;
      timestamp: Date;
      language: string;
    }>;
    skillStats?: Array<{
      category: string;
      problemsSolved: number;
    }>;
  };

  // Projects Data
  projects: Array<{
    name: string;
    description?: string;
    technologies: string[];
    languages: string[];
    stars: number;
    sourceType: "github" | "manual";
    complexity?: "simple" | "medium" | "complex";
    hasReadme: boolean;
    hasDemo: boolean;
    githubUrl?: string;
    createdAt?: Date;
    updatedAt?: Date;
    // Enhanced README analysis
    readmeContent?: string;
    readmeAnalysis?: {
      sections: string[];
      wordCount: number;
      technicalDepth: number;
      architecturalMaturity: number;
      codeExamples: number;
      setupComplexity: "simple" | "medium" | "complex";
      uniqueTechnologies: string[];
      hasInstallationInstructions: boolean;
      hasApiDocumentation: boolean;
      hasTestingInstructions: boolean;
      hasDeploymentInstructions: boolean;
      hasContributionGuidelines: boolean;
      documentationQuality: number; // 0-100
    };
  }>;

  // Activity Summary (from existing UserActivity)
  activitySummary: {
    totalActivities: number;
    lastActiveDate?: Date;
    platformBreakdown: {
      github: number;
      leetcode: number;
      projects: number;
    };
    categoryBreakdown: Record<string, number>;
    averageActivityPerWeek: number;
  };

  // Computed Metrics
  computedMetrics: {
    codeQualityIndicators: {
      hasTests: boolean;
      hasDocumentation: boolean;
      usesTypeScript: boolean;
      followsNamingConventions: boolean;
    };
    experienceLevel: "junior" | "mid" | "senior";
    primaryTechStack: string[];
    activityLevel: "low" | "medium" | "high" | "very-high";
  };
}

export interface SnapshotMetadata {
  userId: string;
  createdAt: Date;
  dataVersion: number;
  processingTimeMs: number;
  dataFreshness: {
    github: Date | null;
    leetcode: Date | null;
    projects: Date | null;
  };
  compressionRatio: number; // Original size / compressed size
}

export interface SnapshotValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  completeness: number; // 0-100 percentage of expected data present
}
