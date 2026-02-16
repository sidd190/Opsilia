import { apiClient } from "./client";

export interface DashboardOverview {
  user: {
    name: string;
    avatar?: string;
    githubUsername?: string;
    leetcodeUsername?: string;
  };
  scores: {
    combined: number;
    github: number;
    leetcode: number;
    hireability: number;
  };
  rankings: {
    overall?: number;
    github?: number;
    leetcode?: number;
    percentile?: number;
  };
  recentActivity: {
    last24Hours: number;
    last7Days: number;
    last30Days: number;
  };
  streaks: {
    current: number;
    longest: number;
  };
  quickStats: {
    totalActivities: number;
    platformsConnected: number;
    achievementsUnlocked: number;
  };
}

export interface ActivitySummary {
  totalActivities: number;
  byPlatform: {
    github: number;
    leetcode: number;
  };
  byCategory: {
    [category: string]: number;
  };
  byDifficulty?: {
    easy: number;
    medium: number;
    hard: number;
  };
  recentTrend: "up" | "down" | "stable";
  weeklyAverage: number;
}

export interface RecentActivity {
  id: string;
  platform: "github" | "leetcode";
  type: string;
  title: string;
  description: string;
  url?: string;
  timestamp: Date;
  score: number;
  category: string;
  difficulty?: "easy" | "medium" | "hard";
  tags: string[];
}

export interface ActivityStats {
  dailyActivity: Array<{
    date: string;
    count: number;
  }>;
  platformDistribution: Array<{
    platform: string;
    count: number;
    percentage: number;
  }>;
  categoryDistribution: Array<{
    category: string;
    count: number;
    percentage: number;
  }>;
  scoreProgression: Array<{
    date: string;
    dailyScore: number;
    cumulativeScore: number;
  }>;
  averageDaily: number;
  totalScore: number;
  period: string;
}

export interface StreakData {
  currentStreak: number;
  longestStreak: number;
  streakDates: string[];
  lastActivityDate?: Date;
  streakType: "daily" | "weekly";
}

export interface LeaderboardEntry {
  userId: string;
  name: string;
  username?: string;
  githubUsername?: string;
  leetcodeUsername?: string;
  combinedScore: number;
  githubScore: number;
  leetcodeScore: number;
  rank: number;
  avatar?: string;
}

export interface LeaderboardResponse {
  entries: LeaderboardEntry[];
  totalUsers: number;
  lastUpdated: Date;
  userRank?: number;
  pagination: {
    page: number;
    limit: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
  type: "combined" | "github" | "leetcode";
}

export interface LeaderboardPosition {
  overall: {
    rank: number | null;
    score: number;
    percentile: number | null;
  };
  github: {
    rank: number | null;
    score: number;
    percentile: number | null;
  };
  leetcode: {
    rank: number | null;
    score: number;
    percentile: number | null;
  };
}

export interface SkillBreakdown {
  skills: Array<{
    name: string;
    level: number;
    experience: number;
    projects: number;
    trend: "up" | "down" | "stable";
  }>;
  languages: Array<{
    name: string;
    proficiency: number;
    linesOfCode: number;
    projects: number;
    trend: "up" | "down" | "stable";
  }>;
  frameworks: Array<{
    name: string;
    usage: number;
    projects: number;
  }>;
}

export interface PlatformComparison {
  github: {
    score: number;
    rank: number | null;
    strengths: string[];
    improvements: string[];
    activityLevel: "low" | "medium" | "high";
  };
  leetcode: {
    score: number;
    rank: number | null;
    strengths: string[];
    improvements: string[];
    activityLevel: "low" | "medium" | "high";
  };
  recommendations: string[];
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  category: string;
  unlockedAt: Date;
  rarity: "common" | "rare" | "epic" | "legendary";
  progress?: {
    current: number;
    target: number;
  };
}

export interface ActivityHeatmap {
  year: number;
  data: Array<{
    date: string;
    count: number;
    level: 0 | 1 | 2 | 3 | 4;
  }>;
  totalContributions: number;
  longestStreak: number;
  currentStreak: number;
}

export interface PerformanceTrend {
  metric: "score" | "activity" | "streak";
  period: "7d" | "30d" | "90d" | "1y";
  data: Array<{
    date: string;
    value: number;
    change?: number;
  }>;
  summary: {
    current: number;
    previous: number;
    change: number;
    changePercent: number;
    trend: "up" | "down" | "stable";
  };
}

export const dashboardApi = {
  async getOverview(): Promise<DashboardOverview> {
    const response = await apiClient.get<DashboardOverview>(
      "/dashboard/overview",
    );
    return response.data;
  },

  async getActivitySummary(): Promise<ActivitySummary> {
    const response = await apiClient.get<ActivitySummary>(
      "/dashboard/activity-summary",
    );
    return response.data;
  },

  async getRecentActivities(options?: {
    limit?: number;
    offset?: number;
    platform?: "github" | "leetcode";
    category?: string;
  }): Promise<{ activities: RecentActivity[]; total: number }> {
    const params = new URLSearchParams();
    if (options?.limit) params.append("limit", options.limit.toString());
    if (options?.offset) params.append("offset", options.offset.toString());
    if (options?.platform) params.append("platform", options.platform);
    if (options?.category) params.append("category", options.category);

    const response = await apiClient.get(
      `/dashboard/recent-activities?${params}`,
    );
    return response.data;
  },

  async getActivityStats(
    period: "7d" | "30d" | "90d" | "1y" = "30d",
  ): Promise<ActivityStats> {
    const response = await apiClient.get<ActivityStats>(
      `/dashboard/activity-stats?period=${period}`,
    );
    return response.data;
  },

  async getStreakData(): Promise<StreakData> {
    const response = await apiClient.get<StreakData>("/dashboard/streak-data");
    return response.data;
  },

  async getLeaderboardPosition(): Promise<LeaderboardPosition> {
    const response = await apiClient.get<LeaderboardPosition>(
      "/dashboard/leaderboard-position",
    );
    return response.data;
  },

  async getSkillBreakdown(): Promise<SkillBreakdown> {
    const response = await apiClient.get<SkillBreakdown>(
      "/dashboard/skill-breakdown",
    );
    return response.data;
  },

  async getPlatformComparison(): Promise<PlatformComparison> {
    const response = await apiClient.get<PlatformComparison>(
      "/dashboard/platform-comparison",
    );
    return response.data;
  },

  async getAchievements(): Promise<Achievement[]> {
    const response = await apiClient.get<Achievement[]>(
      "/dashboard/achievements",
    );
    return response.data;
  },

  async getActivityHeatmap(year?: number): Promise<ActivityHeatmap> {
    const params = year ? `?year=${year}` : "";
    const response = await apiClient.get<ActivityHeatmap>(
      `/dashboard/activity-heatmap${params}`,
    );
    return response.data;
  },

  async getPerformanceTrends(
    metric: "score" | "activity" | "streak" = "score",
    period: "7d" | "30d" | "90d" | "1y" = "30d",
  ): Promise<PerformanceTrend> {
    const response = await apiClient.get<PerformanceTrend>(
      `/dashboard/performance-trends?metric=${metric}&period=${period}`,
    );
    return response.data;
  },

  async getLeaderboard(options?: {
    page?: number;
    limit?: number;
    type?: "combined" | "github" | "leetcode";
  }): Promise<LeaderboardResponse> {
    const params = new URLSearchParams();
    if (options?.page) params.append("page", options.page.toString());
    if (options?.limit) params.append("limit", options.limit.toString());
    if (options?.type) params.append("type", options.type);

    const response = await apiClient.get<LeaderboardResponse>(
      `/dashboard/leaderboard?${params}`,
    );
    return response.data;
  },
};
