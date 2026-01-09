import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Stale time: how long data is considered fresh
      staleTime: 5 * 60 * 1000, // 5 minutes
      // Cache time: how long data stays in cache after component unmounts
      gcTime: 10 * 60 * 1000, // 10 minutes (was cacheTime in v4)
      // Retry failed requests
      retry: (failureCount, error: any) => {
        // Don't retry rate limit errors
        if (error?.status === 429) return false;
        // Don't retry auth errors
        if (error?.status === 401 || error?.status === 403) return false;
        // Retry up to 3 times for other errors
        return failureCount < 3;
      },
      // Refetch on window focus for important data
      refetchOnWindowFocus: false,
      // Refetch on reconnect
      refetchOnReconnect: true,
    },
    mutations: {
      // Retry mutations once
      retry: 1,
    },
  },
});

// Query keys factory for consistency
export const queryKeys = {
  // Sync related
  syncStatus: () => ["sync", "status"] as const,
  syncRateLimit: (platform: string) => ["sync", "rateLimit", platform] as const,

  // Dashboard related
  dashboard: {
    overview: () => ["dashboard", "overview"] as const,
    activities: (filters?: any) =>
      ["dashboard", "activities", filters] as const,
    analytics: (period?: string) => ["dashboard", "analytics", period] as const,
    leaderboard: (type?: string, page?: number, limit?: number) =>
      ["dashboard", "leaderboard", type, page, limit] as const,
    leaderboardPosition: () => ["dashboard", "leaderboardPosition"] as const,
  },

  // Profile related
  profile: {
    me: () => ["profile", "me"] as const,
    user: (userId: string) => ["profile", "user", userId] as const,
  },

  // Validation
  validation: {
    leetcode: (username: string) =>
      ["validation", "leetcode", username] as const,
    github: (username: string) => ["validation", "github", username] as const,
  },

  // Hireability related
  hireability: {
    status: () => ["hireability", "status"] as const,
    report: (options?: any) => ["hireability", "report", options] as const,
    score: () => ["hireability", "score"] as const,
  },
} as const;
