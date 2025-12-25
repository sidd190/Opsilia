"use client";

import { Card, CardContent } from "@repo/ui";
import { useSyncStatus } from "@/hooks/use-sync-status";
import { useAuth } from "@/contexts/auth-context";
import { useEffect, useState } from "react";

export function OAuthUpgradeBanner() {
  const { user } = useAuth();
  const { syncStatus, isSyncing } = useSyncStatus();
  const [showUpgradeBanner, setShowUpgradeBanner] = useState(false);
  const [upgradeMessage, setUpgradeMessage] = useState("");

  useEffect(() => {
    // Check if user just upgraded to OAuth (has token but data source might still be username)
    const hasGitHubOAuth = syncStatus?.github?.hasToken;
    const hasGitHubUsername = !!user?.githubUsername;

    // Show upgrade banner if:
    // 1. User has OAuth token AND username
    // 2. Currently syncing (upgrading data)
    // 3. Or recently connected (within last few minutes)
    if (hasGitHubOAuth && hasGitHubUsername) {
      if (isSyncing) {
        setUpgradeMessage("Upgrading your GitHub data with OAuth access...");
        setShowUpgradeBanner(true);
      } else if (syncStatus?.github?.lastSynced) {
        const lastSynced = new Date(syncStatus.github.lastSynced);
        const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);

        if (lastSynced > fiveMinutesAgo) {
          setUpgradeMessage(
            "GitHub data upgraded successfully! You now have premium access.",
          );
          setShowUpgradeBanner(true);

          // Auto-hide after 10 seconds
          setTimeout(() => setShowUpgradeBanner(false), 10000);
        }
      }
    }
  }, [syncStatus, isSyncing, user]);

  if (!showUpgradeBanner) return null;

  const isUpgrading = isSyncing;

  return (
    <Card
      className={`${isUpgrading ? "bg-blue-900/20 border-blue-500/30" : "bg-green-900/20 border-green-500/30"} mb-4`}
    >
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center ${
                isUpgrading ? "bg-blue-500" : "bg-green-500"
              }`}
            >
              {isUpgrading ? (
                <svg
                  className="animate-spin w-4 h-4 text-white"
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
              ) : (
                <svg
                  className="w-4 h-4 text-white"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M5 13l4 4L19 7"
                  />
                </svg>
              )}
            </div>
            <div>
              <p
                className={`font-medium ${isUpgrading ? "text-blue-100" : "text-green-100"}`}
              >
                {upgradeMessage}
              </p>
              <p
                className={`text-sm ${isUpgrading ? "text-blue-200" : "text-green-200"}`}
              >
                {isUpgrading
                  ? "This may take a few moments as we fetch your complete GitHub history..."
                  : "You now have access to private repositories and detailed analytics!"}
              </p>
            </div>
          </div>
          {!isUpgrading && (
            <button
              onClick={() => setShowUpgradeBanner(false)}
              className="text-green-300 hover:text-green-100 transition-colors"
            >
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          )}
        </div>
        {isUpgrading && (
          <div className="mt-3">
            <div className="w-full bg-gray-700 rounded-full h-2">
              <div
                className="bg-blue-600 h-2 rounded-full animate-pulse"
                style={{ width: "70%" }}
              ></div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
