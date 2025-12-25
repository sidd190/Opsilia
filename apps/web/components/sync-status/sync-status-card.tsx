"use client";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Button,
  Badge,
  Spinner,
} from "@repo/ui";
import { useSyncStatus } from "@/hooks/use-sync-status";

interface SyncStatusCardProps {
  className?: string;
}

export function SyncStatusCard({ className }: SyncStatusCardProps) {
  const { syncStatus, isLoading, error, isSyncing } = useSyncStatus();

  if (isLoading) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle className="text-lg">Platform Status</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <Spinner className="w-6 h-6" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle className="text-lg">Platform Status</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-red-600 text-sm">{error}</div>
        </CardContent>
      </Card>
    );
  }

  if (!syncStatus) return null;

  const getSyncStatusBadge = (platform: "github" | "leetcode") => {
    const status = syncStatus[platform];

    if (!status.connected) {
      return <Badge variant="secondary">Not Connected</Badge>;
    }

    if (status.needsSync) {
      return <Badge variant="destructive">Needs Sync</Badge>;
    }

    if (isSyncing) {
      return (
        <Badge variant="default" className="bg-blue-500">
          Syncing...
        </Badge>
      );
    }

    return (
      <Badge variant="default" className="bg-green-500">
        Up to Date
      </Badge>
    );
  };

  const getTierFrequency = (tier: string, platform: "github" | "leetcode") => {
    const status = syncStatus[platform];
    if (!status.connected) return null;

    if (platform === "github") {
      if (tier === "oauth") return "2 min";
      return "6 hours";
    } else {
      if (tier === "premium") return "1 hour";
      return "6 hours";
    }
  };

  const getNextSyncTime = (
    lastSynced: Date | null,
    tier: string,
    platform: "github" | "leetcode",
  ) => {
    if (!lastSynced) return "soon";

    const frequency = getTierFrequency(tier, platform);
    if (!frequency) return "soon";

    const lastSyncTime = new Date(lastSynced).getTime();
    const now = Date.now();

    let intervalMs;
    if (frequency === "2 min") intervalMs = 2 * 60 * 1000;
    else if (frequency === "1 hour") intervalMs = 60 * 60 * 1000;
    else intervalMs = 6 * 60 * 60 * 1000;

    const nextSyncTime = lastSyncTime + intervalMs;
    const timeUntilNext = nextSyncTime - now;

    if (timeUntilNext <= 0) return "soon";

    const minutes = Math.floor(timeUntilNext / (1000 * 60));
    const hours = Math.floor(minutes / 60);

    if (minutes < 60) return `${minutes}m`;
    return `${hours}h`;
  };

  const getLastSyncText = (lastSynced: Date | null) => {
    if (!lastSynced) return "Never synced";

    const now = new Date();
    const diff = now.getTime() - new Date(lastSynced).getTime();
    const minutes = Math.floor(diff / (1000 * 60));
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
  };

  const getAutoSyncStatus = (platform: "github" | "leetcode") => {
    const status = syncStatus[platform];

    if (!status.connected) {
      return "Connect to enable auto syncing";
    }

    if (status.needsSync || isSyncing) {
      return "Auto syncing...";
    }

    const frequency = getTierFrequency(status.tier, platform);
    const nextSync = getNextSyncTime(status.lastSynced, status.tier, platform);

    return `Auto syncing every ${frequency} • Next in ${nextSync}`;
  };

  return (
    <>
      <Card className={className}>
        <CardHeader>
          <CardTitle className="text-lg">Platform Status</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* GitHub Status */}
          <div className="flex items-center justify-between p-3 border rounded-lg">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-gray-900 rounded-full flex items-center justify-center">
                <svg
                  className="w-4 h-4 text-white"
                  fill="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
                </svg>
              </div>
              <div>
                <div className="font-medium">GitHub</div>
                <div className="text-sm text-gray-500">
                  {syncStatus.github.connected
                    ? `@${syncStatus.github.username} • ${getLastSyncText(syncStatus.github.lastSynced)}`
                    : "Not connected"}
                </div>
                <div className="text-xs text-gray-600">
                  {getAutoSyncStatus("github")}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {getSyncStatusBadge("github")}
              {!syncStatus.github.connected && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    (window.location.href =
                      "/dashboard/developer/settings/account")
                  }
                >
                  Connect
                </Button>
              )}
            </div>
          </div>

          {/* LeetCode Status */}
          <div className="flex items-center justify-between p-3 border rounded-lg">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-orange-500 rounded-full flex items-center justify-center">
                <svg
                  className="w-4 h-4 text-white"
                  fill="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path d="M13.483 0a1.374 1.374 0 0 0-.961.438L7.116 6.226l-3.854 4.126a5.266 5.266 0 0 0-1.209 2.104 5.35 5.35 0 0 0-.125.513 5.527 5.527 0 0 0 .062 2.362 5.83 5.83 0 0 0 .349 1.017 5.938 5.938 0 0 0 1.271 1.818l4.277 4.193.039.038c2.248 2.165 5.852 2.133 8.063-.074l2.396-2.392c.54-.54.54-1.414.003-1.955a1.378 1.378 0 0 0-1.951-.003l-2.396 2.392a3.021 3.021 0 0 1-4.205.038l-.02-.019-4.276-4.193c-.652-.64-.972-1.469-.948-2.263a2.68 2.68 0 0 1 .066-.523 2.545 2.545 0 0 1 .619-1.164L9.13 8.114c1.058-1.134 3.204-1.27 4.43-.278l3.501 2.831c.593.48 1.461.387 1.94-.207a1.384 1.384 0 0 0-.207-1.943l-3.5-2.831c-.8-.647-1.766-1.045-2.774-1.202l2.015-2.158A1.384 1.384 0 0 0 13.483 0z" />
                </svg>
              </div>
              <div>
                <div className="font-medium">LeetCode</div>
                <div className="text-sm text-gray-500">
                  {syncStatus.leetcode.connected
                    ? `@${syncStatus.leetcode.username} • ${getLastSyncText(syncStatus.leetcode.lastSynced)}`
                    : "Not connected"}
                </div>
                <div className="text-xs text-gray-600">
                  {getAutoSyncStatus("leetcode")}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {getSyncStatusBadge("leetcode")}
              {!syncStatus.leetcode.connected && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    (window.location.href =
                      "/dashboard/developer/settings/account")
                  }
                >
                  Connect
                </Button>
              )}
            </div>
          </div>

          {/* Rate Limit Messages - Remove since auto-sync handles this */}

          {/* Combined Score */}
          <div className="pt-2 border-t">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-medium">Combined Score</div>
                <div className="text-2xl font-bold text-blue-600">
                  {syncStatus.combined.score}
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs text-gray-600">
                  Auto syncing platforms
                </div>
                <div className="text-xs text-gray-500">
                  Last calculated:{" "}
                  {getLastSyncText(syncStatus.combined.lastCalculated)}
                </div>
              </div>
            </div>
          </div>

          {/* Cache Status */}
          <div className="pt-2 border-t">
            <div className="flex items-center justify-between mb-2">
              <div className="flex-1">
                <div className="text-sm text-gray-400 mb-1">
                  Cache Statistics
                </div>
                <div className="text-xs text-gray-500">
                  Cache data not available
                </div>
              </div>
              <a
                href="/dashboard/developer/optimizations"
                className="text-xs text-blue-500 hover:text-blue-400 underline ml-4"
              >
                View Details
              </a>
            </div>
          </div>

          {/* Platform Management Link */}
          <div className="pt-2 border-t">
            <div className="text-center">
              <a
                href="/dashboard/developer/settings/account"
                className="text-sm text-blue-500 hover:text-blue-400 underline"
              >
                Manage Platform Connections
              </a>
            </div>
          </div>

          {/* OAuth Recommendation */}
          {syncStatus.github.connected && !syncStatus.github.hasToken && (
            <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="flex items-start gap-2">
                <svg
                  className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path
                    fillRule="evenodd"
                    d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
                    clipRule="evenodd"
                  />
                </svg>
                <div>
                  <p className="text-sm font-medium text-blue-900">
                    Upgrade to GitHub OAuth
                  </p>
                  <p className="text-xs text-blue-700 mb-2">
                    Get premium access with detailed analytics and higher rate
                    limits.
                  </p>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const apiUrl =
                        process.env.NEXT_PUBLIC_API_URL ||
                        "http://localhost:3001/api";
                      window.location.href = `${apiUrl}/auth/github`;
                    }}
                    className="text-xs"
                  >
                    Connect OAuth
                  </Button>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}
