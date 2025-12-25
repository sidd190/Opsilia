import { apiClient } from "./client";

export interface SyncStatus {
  github: {
    connected: boolean;
    hasToken: boolean;
    username: string | null;
    score: number;
    lastSynced: Date | null;
    needsSync: boolean;
    stats: {
      totalCommits?: number;
      totalPRs?: number;
      totalIssues?: number;
      reviews?: number;
      stars?: number;
      activityLevel?: string;
      primaryLanguage?: string;
      // Real GitHub stats from worker service
      publicRepos?: number;
      totalStars?: number;
      totalForks?: number;
      followers?: number;
      following?: number;
      topLanguages?: { name: string; percentage: number }[];
      topRepos?: { name: string; stars: number; language: string }[];
      recentActivities?: Array<{
        id: string;
        type: "commit" | "pr" | "issue";
        title: string;
        description: string;
        timestamp: string;
        url?: string;
        repository?: string;
        score: number;
      }>;
    };
    tier: "essential" | "premium";
  };
  leetcode: {
    connected: boolean;
    username: string | null;
    score: number;
    lastSynced: Date | null;
    needsSync: boolean;
    stats: {
      totalSolved?: number;
      easySolved?: number;
      mediumSolved?: number;
      hardSolved?: number;
      ranking?: number;
      acceptanceRate?: number;
      contestRating?: number;
      badges?: number;
      recentSubmissions?: Array<{
        id: string;
        title: string;
        titleSlug: string;
        timestamp: string;
        statusDisplay: string;
        lang: string;
        difficulty?: "easy" | "medium" | "hard";
        score: number;
      }>;
    };
    tier: "essential" | "premium";
  };
  combined: {
    score: number;
    lastCalculated: Date | null;
  };
}

export interface SyncResponse {
  success: boolean;
  jobId?: string;
  message: string;
  estimatedTime?: string;
  tier?: "essential" | "premium";
  queuePosition?: number;
}

export interface QueueStats {
  github: {
    name: string;
    waiting: number;
    active: number;
    completed: number;
    failed: number;
  };
  leetcode: {
    name: string;
    waiting: number;
    active: number;
    completed: number;
    failed: number;
  };
  score: {
    name: string;
    waiting: number;
    active: number;
    completed: number;
    failed: number;
  };
}

export const syncApi = {
  async syncGitHub(options?: {
    username?: string;
    priority?: "instant" | "normal" | "low";
  }): Promise<SyncResponse> {
    const response = await apiClient.post<SyncResponse>(
      "/sync/github",
      options,
    );
    return response.data;
  },

  async syncLeetCode(options?: {
    username?: string;
    priority?: "instant" | "normal" | "low";
  }): Promise<SyncResponse> {
    const response = await apiClient.post<SyncResponse>(
      "/sync/leetcode",
      options,
    );
    return response.data;
  },

  async syncAll(options?: {
    priority?: "instant" | "normal" | "low";
  }): Promise<{ success: boolean; message: string; results: SyncResponse[] }> {
    const response = await apiClient.post("/sync/all", options);
    return response.data;
  },

  async triggerInstantSync(): Promise<{
    success: boolean;
    message: string;
    results: SyncResponse[];
  }> {
    const response = await apiClient.post("/sync/instant");
    return response.data;
  },

  async triggerAutoSync(data: {
    githubUsername?: string;
    leetcodeUsername?: string;
  }): Promise<{ success: boolean; message: string; results: SyncResponse[] }> {
    const response = await apiClient.post("/sync/auto-sync", data);
    return response.data;
  },

  async getSyncStatus(): Promise<SyncStatus> {
    const response = await apiClient.get<SyncStatus>("/sync/status");
    return response.data;
  },

  async getQueueStats(): Promise<QueueStats> {
    const response = await apiClient.get<QueueStats>("/sync/queue-stats");
    return response.data;
  },
};
