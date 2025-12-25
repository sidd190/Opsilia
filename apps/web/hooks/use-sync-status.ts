import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { syncApi, type SyncStatus } from "@/lib/api/sync";
import { useAuth } from "@/contexts/auth-context";
import { queryKeys } from "@/lib/query-client";
import { toast } from "@repo/ui";
import { useRef, useEffect } from "react";

export interface UseSyncStatusReturn {
  syncStatus: SyncStatus | null;
  isLoading: boolean;
  error: string | null;
  refetch: () => void;
  triggerSync: (
    platform: "github" | "leetcode" | "all",
    priority?: "instant" | "normal" | "low",
  ) => Promise<void>;
  triggerInstantSync: () => Promise<void>;
  isSyncing: boolean;
  syncProgressMessage: string;
}

export function useSyncStatus(): UseSyncStatusReturn {
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();
  const syncingRef = useRef<Set<string>>(new Set()); // Track which platforms are currently syncing
  const previousSyncStatus = useRef<SyncStatus | null>(null);

  // Fetch sync status with TanStack Query
  const {
    data: syncStatus,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: queryKeys.syncStatus(),
    queryFn: () => {
      console.log("🔄 Fetching sync status from API...");
      return syncApi.getSyncStatus();
    },
    enabled: isAuthenticated,
    staleTime: 30 * 1000, // 30 seconds
    refetchInterval: (query) => {
      // Smart polling: poll faster when syncing, but not too aggressively
      const data = query.state.data;
      const isSyncing = data?.github?.needsSync || data?.leetcode?.needsSync;

      // If syncing, poll every 8 seconds to get updates
      // If not syncing, poll every 60 seconds for background updates
      return isSyncing ? 8000 : 60000;
    },
    retry: (failureCount, error: any) => {
      // Don't retry auth errors
      if (error?.status === 401) return false;
      return failureCount < 2;
    },
    // Keep previous data while refetching to prevent UI flicker
    placeholderData: (previousData) => previousData,
  });

  // Debug logging for sync status
  useEffect(() => {
    console.log("📊 Sync Status Hook - Data received:", {
      isLoading,
      error: error?.message,
      syncStatus,
      isAuthenticated,
    });
  }, [syncStatus, isLoading, error, isAuthenticated]);

  // Track sync completion and show notifications
  useEffect(() => {
    if (syncStatus && previousSyncStatus.current) {
      const prev = previousSyncStatus.current;
      const current = syncStatus;

      // Check if GitHub sync completed
      if (
        prev.github?.needsSync &&
        !current.github?.needsSync &&
        current.github?.connected
      ) {
        toast({
          title: "GitHub Sync Complete",
          description: "Your GitHub data has been updated successfully!",
        });
      }

      // Check if LeetCode sync completed
      if (
        prev.leetcode?.needsSync &&
        !current.leetcode?.needsSync &&
        current.leetcode?.connected
      ) {
        toast({
          title: "LeetCode Sync Complete",
          description: "Your LeetCode data has been updated successfully!",
        });
      }
    }

    previousSyncStatus.current = syncStatus || null;
  }, [syncStatus]);

  // Sync mutation with deduplication
  const syncMutation = useMutation({
    mutationFn: async ({
      platform,
      priority,
    }: {
      platform: "github" | "leetcode" | "all";
      priority?: "instant" | "normal" | "low";
    }) => {
      // Prevent duplicate sync requests
      const syncKey = `${platform}-sync`;
      if (syncingRef.current.has(syncKey)) {
        throw new Error(`${platform} sync already in progress`);
      }

      syncingRef.current.add(syncKey);

      try {
        if (platform === "github") {
          return await syncApi.syncGitHub({ priority });
        } else if (platform === "leetcode") {
          return await syncApi.syncLeetCode({ priority });
        } else {
          return await syncApi.syncAll({ priority });
        }
      } finally {
        // Remove from syncing set after a delay to prevent rapid re-triggers
        setTimeout(() => {
          syncingRef.current.delete(syncKey);
        }, 2000);
      }
    },
    onSuccess: (data) => {
      // Only show success toast if sync was actually started
      if (data.success && !data.message?.includes("already in progress")) {
        toast({
          title: "Sync Started",
          description:
            data.message || "Your data sync has been queued successfully.",
        });
      } else if (data.message?.includes("already in progress")) {
        toast({
          title: "Sync In Progress",
          description: "A sync is already running for this platform.",
        });
      }

      // Invalidate sync status to refetch
      queryClient.invalidateQueries({ queryKey: queryKeys.syncStatus() });
    },
    onError: (error: any) => {
      // Handle rate limiting errors
      if (error?.status === 429 && error?.rateLimited) {
        const remainingMinutes = Math.ceil((error.remainingTime || 0) / 60);
        toast({
          title: "Rate Limited",
          description: `You can't sync for ${remainingMinutes} more minutes. ${error.message}`,
          variant: "error",
        });
      } else if (error?.message?.includes("already in progress")) {
        // Don't show error toast for duplicate requests
        return;
      } else if (
        error?.message?.includes("wait") &&
        error?.message?.includes("minutes")
      ) {
        // Handle backend sync frequency limits
        toast({
          title: "Sync Too Frequent",
          description: error.message,
          variant: "error",
        });
      } else {
        toast({
          title: "Sync Failed",
          description:
            error?.message || "Failed to start sync. Please try again.",
          variant: "error",
        });
      }
    },
  });

  // Instant sync mutation with deduplication
  const instantSyncMutation = useMutation({
    mutationFn: async () => {
      const syncKey = "instant-sync";
      if (syncingRef.current.has(syncKey)) {
        throw new Error("Instant sync already in progress");
      }

      syncingRef.current.add(syncKey);

      try {
        return await syncApi.triggerInstantSync();
      } finally {
        setTimeout(() => {
          syncingRef.current.delete(syncKey);
        }, 2000);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.syncStatus() });
      toast({
        title: "Instant Sync Started",
        description: "High-priority sync has been triggered.",
      });
    },
    onError: (error: any) => {
      if (!error?.message?.includes("already in progress")) {
        toast({
          title: "Instant Sync Failed",
          description: error?.message || "Failed to trigger instant sync.",
          variant: "error",
        });
      }
    },
  });

  const triggerSync = async (
    platform: "github" | "leetcode" | "all",
    priority?: "instant" | "normal" | "low",
  ) => {
    await syncMutation.mutateAsync({ platform, priority });
  };

  const triggerInstantSync = async () => {
    await instantSyncMutation.mutateAsync();
  };

  // Determine if currently syncing
  const isSyncing =
    (syncStatus?.github?.needsSync && syncStatus?.github?.connected) ||
    (syncStatus?.leetcode?.needsSync && syncStatus?.leetcode?.connected) ||
    syncMutation.isPending ||
    instantSyncMutation.isPending ||
    syncingRef.current.size > 0;

  // Get sync progress message
  const getSyncProgressMessage = () => {
    if (syncMutation.isPending || instantSyncMutation.isPending) {
      return "Starting sync...";
    }

    if (syncStatus?.github?.needsSync && syncStatus?.leetcode?.needsSync) {
      return "Syncing GitHub and LeetCode data...";
    } else if (syncStatus?.github?.needsSync) {
      return "Syncing GitHub data...";
    } else if (syncStatus?.leetcode?.needsSync) {
      return "Syncing LeetCode data...";
    }

    return "Sync complete";
  };

  return {
    syncStatus: syncStatus || null,
    isLoading,
    error: error?.message || null,
    refetch: () => refetch(),
    triggerSync,
    triggerInstantSync,
    isSyncing,
    syncProgressMessage: getSyncProgressMessage(),
  };
}
