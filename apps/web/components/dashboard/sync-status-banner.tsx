"use client";

import { Card, CardContent } from "@repo/ui";
import { useSyncStatus } from "@/hooks/use-sync-status";

export function SyncStatusBanner() {
  const { syncStatus, isSyncing } = useSyncStatus();

  // Don't show banner if not syncing or no platforms connected
  if (
    !isSyncing ||
    (!syncStatus?.github?.connected && !syncStatus?.leetcode?.connected)
  ) {
    return null;
  }

  // Show a subtle indicator instead of full banner for background syncing
  return (
    <div className="fixed top-4 right-4 z-50">
      <div className="bg-blue-600/90 backdrop-blur-sm text-white px-3 py-2 rounded-lg shadow-lg flex items-center gap-2 text-sm">
        <svg
          className="animate-spin w-4 h-4"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
        >
          <circle
            className="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="4"
          ></circle>
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
          ></path>
        </svg>
        <span>Syncing data...</span>
      </div>
    </div>
  );
}
