"use client";

import { Card, CardContent, CardHeader, CardTitle, Button } from "@repo/ui";
import { useDashboardData } from "@/hooks/use-dashboard-data";
import { useSyncStatus } from "@/hooks/use-sync-status";

export function NotificationsCard() {
  const { recentActivities, isLoading } = useDashboardData();
  const { syncStatus, isSyncing } = useSyncStatus();

  // Check if user has OAuth connected (premium tier)
  const hasGitHubOAuth = syncStatus?.github?.hasToken;
  const isConnected =
    syncStatus?.github?.connected || syncStatus?.leetcode?.connected;

  if (isLoading) {
    return (
      <Card className="bg-card border-border h-48 lg:h-64">
        <CardHeader className="pb-3 lg:pb-6">
          <CardTitle className="text-foreground text-base lg:text-lg font-semibold">
            Recent Activity & Recommendations
          </CardTitle>
        </CardHeader>
        <CardContent className="flex-1 flex items-center justify-center p-4 lg:p-6">
          <div className="animate-pulse">
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-4 bg-muted rounded w-full"></div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Show sync progress if currently syncing
  if (isSyncing && isConnected) {
    return (
      <Card className="bg-card border-border h-48 lg:h-64">
        <CardHeader className="pb-3 lg:pb-6">
          <CardTitle className="text-foreground text-base lg:text-lg font-semibold flex items-center gap-2">
            Recent Activity & Recommendations
            <svg
              className="animate-spin h-4 w-4 text-blue-400"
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
          </CardTitle>
        </CardHeader>
        <CardContent className="flex-1 flex items-center justify-center p-4 lg:p-6">
          <div className="text-center">
            <div className="w-12 h-12 bg-blue-900 rounded-full flex items-center justify-center mx-auto mb-3">
              <svg
                className="animate-spin w-6 h-6 text-blue-400"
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
            </div>
            <p className="text-foreground text-sm font-medium mb-2">
              Syncing Your Data
            </p>
            <p className="text-muted-foreground text-xs mb-3">
              {syncStatus?.github?.needsSync && syncStatus?.leetcode?.needsSync
                ? "Fetching GitHub and LeetCode data..."
                : syncStatus?.github?.needsSync
                  ? "Fetching GitHub data..."
                  : "Fetching LeetCode data..."}
            </p>
            <div className="w-full bg-muted rounded-full h-2">
              <div
                className="bg-blue-600 h-2 rounded-full animate-pulse"
                style={{ width: "60%" }}
              ></div>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  // If no platforms connected
  if (!isConnected) {
    return (
      <Card className="bg-card border-border h-48 lg:h-64">
        <CardHeader className="pb-3 lg:pb-6">
          <CardTitle className="text-foreground text-base lg:text-lg font-semibold">
            Recent Activity & Recommendations
          </CardTitle>
        </CardHeader>
        <CardContent className="flex-1 flex items-center justify-center p-4 lg:p-6">
          <div className="text-center">
            <div className="w-12 h-12 bg-muted rounded-full flex items-center justify-center mx-auto mb-3">
              <svg
                className="w-6 h-6 text-muted-foreground"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </div>
            <p className="text-muted-foreground text-sm mb-3">
              Connect your platforms to see recent activity
            </p>
            <Button
              size="sm"
              onClick={() =>
                (window.location.href = "/dashboard/developer/settings/account")
              }
            >
              Connect Platforms
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // If connected but no OAuth (Essential tier)
  if (!hasGitHubOAuth) {
    return (
      <Card className="bg-card border-border h-48 lg:h-64">
        <CardHeader className="pb-3 lg:pb-6">
          <CardTitle className="text-foreground text-base lg:text-lg font-semibold">
            Recent Activity & Recommendations
          </CardTitle>
        </CardHeader>
        <CardContent className="flex-1 flex items-center justify-center p-4 lg:p-6">
          <div className="text-center">
            <div className="w-12 h-12 bg-blue-900 rounded-full flex items-center justify-center mx-auto mb-3">
              <svg
                className="w-6 h-6 text-blue-400"
                fill="currentColor"
                viewBox="0 0 24 24"
              >
                <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
              </svg>
            </div>
            <p className="text-foreground text-sm font-medium mb-2">
              Upgrade for Detailed Activity
            </p>
            <p className="text-muted-foreground text-xs mb-3">
              For detailed activity fetch, please connect your GitHub through
              OAuth
            </p>
            <Button
              size="sm"
              onClick={() =>
                (window.location.href = "/dashboard/developer/settings/account")
              }
              className="bg-blue-600 hover:bg-blue-700"
            >
              Connect OAuth
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // OAuth connected - show real activities based on tier
  const githubActivities = syncStatus?.github?.stats?.recentActivities || [];
  const leetcodeActivities =
    syncStatus?.leetcode?.stats?.recentSubmissions || [];

  // Show both sections if user has premium access to either
  const showGitHubSection = hasGitHubOAuth && githubActivities.length > 0;
  const showLeetCodeSection = leetcodeActivities.length > 0;
  const hasAnyActivities = showGitHubSection || showLeetCodeSection;

  return (
    <Card className="bg-transparent border-border min-h-[200px]">
      <CardHeader className="pb-3 lg:pb-4">
        <CardTitle className="text-foreground text-base lg:text-lg font-semibold">
          Recent Activity & Recommendations
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4 lg:p-6 pt-0">
        {hasAnyActivities ? (
          <div className="space-y-6">
            {/* GitHub Activities Section */}
            {showGitHubSection && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-5 h-5 bg-muted rounded flex items-center justify-center">
                    <svg
                      className="w-3 h-3 text-foreground"
                      fill="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
                    </svg>
                  </div>
                  <span className="text-foreground font-medium text-sm">
                    GitHub Activity
                  </span>
                  <span className="text-xs text-blue-400 bg-blue-900/30 px-2 py-0.5 rounded">
                    Premium
                  </span>
                </div>
                <div className="space-y-2">
                  {githubActivities.slice(0, 4).map((activity) => (
                    <div
                      key={activity.id}
                      className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg hover:bg-muted/70 transition-colors border border-border"
                    >
                      <div
                        className={`w-2 h-2 rounded-full flex-shrink-0 ${
                          activity.type === "commit"
                            ? "bg-green-400"
                            : activity.type === "pr"
                              ? "bg-blue-400"
                              : activity.type === "issue"
                                ? "bg-red-400"
                                : "bg-gray-400"
                        }`}
                      ></div>
                      <div className="flex-1 min-w-0">
                        <p className="text-foreground text-sm font-medium truncate">
                          {activity.title}
                        </p>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1">
                          <span className="capitalize">{activity.type}</span>
                          {activity.repository && (
                            <>
                              <span>•</span>
                              <span className="text-blue-400">
                                {activity.repository}
                              </span>
                            </>
                          )}
                          <span>•</span>
                          <span>
                            {new Date(activity.timestamp).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                      <div className="text-xs text-green-400 font-medium flex-shrink-0">
                        +{activity.score}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* LeetCode Activities Section */}
            {showLeetCodeSection && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-5 h-5 bg-muted rounded flex items-center justify-center">
                    <svg
                      className="w-3 h-3 text-foreground"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                    >
                      <path d="M13.483 0a1.374 1.374 0 0 0 -0.961 0.438L7.116 6.226l-3.854 4.126a5.266 5.266 0 0 0 -1.209 2.104 5.35 5.35 0 0 0 -0.125 0.513 5.527 5.527 0 0 0 0.062 2.362 5.83 5.83 0 0 0 0.349 1.017 5.938 5.938 0 0 0 1.271 1.818l4.277 4.193 0.039 0.038c2.248 2.165 5.852 2.133 8.063 -0.074l2.396 -2.392c0.54 -0.54 0.54 -1.414 0.003 -1.955a1.378 1.378 0 0 0 -1.951 -0.003l-2.396 2.392a3.021 3.021 0 0 1 -4.205 0.038l-0.02 -0.019 -4.276 -4.193c-0.652 -0.64 -0.972 -1.469 -0.948 -2.263a2.68 2.68 0 0 1 0.066 -0.523 2.545 2.545 0 0 1 0.619 -1.164L9.13 8.114c1.058 -1.134 3.204 -1.27 4.43 -0.278l3.501 2.831c0.593 0.48 1.461 0.387 1.94 -0.207a1.384 1.384 0 0 0 -0.207 -1.943l-3.5 -2.831c-0.8 -0.647 -1.766 -1.045 -2.774 -1.202l2.015 -2.158A1.384 1.384 0 0 0 13.483 0zm-2.866 12.815a1.38 1.38 0 0 0 -1.38 1.382 1.38 1.38 0 0 0 1.38 1.382H20.79a1.38 1.38 0 0 0 1.38 -1.382 1.38 1.38 0 0 0 -1.38 -1.382z" />
                    </svg>
                  </div>
                  <span className="text-foreground font-medium text-sm">
                    Recent Submissions
                  </span>
                  <span className="text-xs text-orange-400 bg-orange-900/30 px-2 py-0.5 rounded">
                    LeetCode
                  </span>
                </div>
                <div className="space-y-2">
                  {leetcodeActivities.slice(0, 4).map((submission) => (
                    <div
                      key={submission.id}
                      className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg hover:bg-muted/70 transition-colors border border-border"
                    >
                      <div
                        className={`w-2 h-2 rounded-full flex-shrink-0 ${
                          submission.statusDisplay === "Accepted"
                            ? "bg-green-400"
                            : "bg-red-400"
                        }`}
                      ></div>
                      <div className="flex-1 min-w-0">
                        <p className="text-foreground text-sm font-medium truncate">
                          {submission.title}
                        </p>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1">
                          <span
                            className={
                              submission.statusDisplay === "Accepted"
                                ? "text-green-400"
                                : "text-red-400"
                            }
                          >
                            {submission.statusDisplay}
                          </span>
                          <span>•</span>
                          <span className="text-blue-400">
                            {submission.lang}
                          </span>
                          <span>•</span>
                          <span>
                            {new Date(
                              submission.timestamp,
                            ).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        {submission.difficulty && (
                          <span
                            className={`px-1.5 py-0.5 rounded text-xs font-medium ${
                              submission.difficulty === "easy"
                                ? "bg-green-900/50 text-green-300 border border-green-700/50"
                                : submission.difficulty === "medium"
                                  ? "bg-yellow-900/50 text-yellow-300 border border-yellow-700/50"
                                  : "bg-red-900/50 text-red-300 border border-red-700/50"
                            }`}
                          >
                            {submission.difficulty}
                          </span>
                        )}
                        <div className="text-xs text-green-400 font-medium">
                          +{submission.score || 5}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="text-center py-8">
            <div className="w-12 h-12 bg-muted/50 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg
                className="w-6 h-6 text-muted-foreground"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
                />
              </svg>
            </div>
            <p className="text-foreground text-sm font-medium mb-2">
              Start Your Coding Journey
            </p>
            <p className="text-muted-foreground text-xs mb-4 max-w-sm mx-auto">
              {hasGitHubOAuth
                ? "Your recent commits and activities will appear here once you start coding!"
                : isConnected
                  ? "Connect GitHub OAuth for detailed activity tracking, or start solving LeetCode problems!"
                  : "Connect your platforms to see recent activity and recommendations"}
            </p>
            {!hasGitHubOAuth && (
              <Button
                size="sm"
                onClick={() =>
                  (window.location.href =
                    "/dashboard/developer/settings/account")
                }
                className="bg-blue-600 hover:bg-blue-700 text-white"
              >
                {isConnected ? "Upgrade to Premium" : "Connect Platforms"}
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
