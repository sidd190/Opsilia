"use client";

import { Card, CardContent } from "@repo/ui";
import { useState, useEffect } from "react";

interface WelcomeSectionProps {
  userName: string;
  githubStats?: {
    commits: number;
    prs: number;
    issues: number;
  };
  leetcodeStats?: {
    easy: number;
    medium: number;
    hard: number;
  };
  syncStatus?: any;
}

export function WelcomeSection({
  userName,
  githubStats,
  leetcodeStats,
  syncStatus,
}: WelcomeSectionProps) {
  const isGitHubConnected = syncStatus?.github?.connected;
  const isLeetCodeConnected = syncStatus?.leetcode?.connected;
  const isGitHubSyncing = syncStatus?.github?.needsSync && isGitHubConnected;
  const isLeetCodeSyncing =
    syncStatus?.leetcode?.needsSync && isLeetCodeConnected;

  // Keep previous data during updates (progressive loading)
  const [cachedGithubStats, setCachedGithubStats] = useState(githubStats);
  const [cachedLeetcodeStats, setCachedLeetcodeStats] = useState(leetcodeStats);

  useEffect(() => {
    if (
      githubStats &&
      (githubStats.commits > 0 || githubStats.prs > 0 || githubStats.issues > 0)
    ) {
      setCachedGithubStats(githubStats);
    }
  }, [githubStats]);

  useEffect(() => {
    if (
      leetcodeStats &&
      (leetcodeStats.easy > 0 ||
        leetcodeStats.medium > 0 ||
        leetcodeStats.hard > 0)
    ) {
      setCachedLeetcodeStats(leetcodeStats);
    }
  }, [leetcodeStats]);

  const displayGithubStats = cachedGithubStats || githubStats;
  const displayLeetcodeStats = cachedLeetcodeStats || leetcodeStats;

  return (
    <div className="space-y-4 lg:space-y-6 py-4 lg:py-[69px]">
      <div>
        <h1 className="text-2xl lg:text-3xl font-bold text-foreground mb-2">
          Welcome back, {userName}!
        </h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-6">
        <Card className="bg-card border-border relative">
          <CardContent className="p-6">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-muted rounded-lg flex items-center justify-center">
                <svg
                  className="w-5 h-5 text-foreground"
                  fill="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
                </svg>
              </div>
              <span className="text-foreground font-medium">github</span>
              {!isGitHubConnected && (
                <span className="text-xs text-muted-foreground bg-muted px-2 py-1 rounded">
                  Not connected
                </span>
              )}
              {isGitHubSyncing && (
                <span className="text-xs text-blue-400 bg-blue-900/30 px-2 py-1 rounded flex items-center gap-1">
                  <svg
                    className="animate-spin h-3 w-3"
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
                  Syncing...
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="text-center">
                <div
                  className={`text-2xl font-bold text-foreground ${isGitHubSyncing ? "opacity-60" : ""}`}
                >
                  {isGitHubConnected ? displayGithubStats?.commits || 0 : "--"}
                </div>
                <div className="text-sm text-muted-foreground">commits</div>
              </div>
              <div className="text-center">
                <div
                  className={`text-2xl font-bold text-foreground ${isGitHubSyncing ? "opacity-60" : ""}`}
                >
                  {isGitHubConnected ? displayGithubStats?.prs || 0 : "--"}
                </div>
                <div className="text-sm text-muted-foreground">PRs</div>
              </div>
              <div className="text-center">
                <div
                  className={`text-2xl font-bold text-foreground ${isGitHubSyncing ? "opacity-60" : ""}`}
                >
                  {isGitHubConnected ? displayGithubStats?.issues || 0 : "--"}
                </div>
                <div className="text-sm text-muted-foreground">issues</div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card border-border relative">
          <CardContent className="p-6">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-muted rounded-lg flex items-center justify-center">
                <svg
                  className="w-5 h-5 text-foreground"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path d="M13.483 0a1.374 1.374 0 0 0 -0.961 0.438L7.116 6.226l-3.854 4.126a5.266 5.266 0 0 0 -1.209 2.104 5.35 5.35 0 0 0 -0.125 0.513 5.527 5.527 0 0 0 0.062 2.362 5.83 5.83 0 0 0 0.349 1.017 5.938 5.938 0 0 0 1.271 1.818l4.277 4.193 0.039 0.038c2.248 2.165 5.852 2.133 8.063 -0.074l2.396 -2.392c0.54 -0.54 0.54 -1.414 0.003 -1.955a1.378 1.378 0 0 0 -1.951 -0.003l-2.396 2.392a3.021 3.021 0 0 1 -4.205 0.038l-0.02 -0.019 -4.276 -4.193c-0.652 -0.64 -0.972 -1.469 -0.948 -2.263a2.68 2.68 0 0 1 0.066 -0.523 2.545 2.545 0 0 1 0.619 -1.164L9.13 8.114c1.058 -1.134 3.204 -1.27 4.43 -0.278l3.501 2.831c0.593 0.48 1.461 0.387 1.94 -0.207a1.384 1.384 0 0 0 -0.207 -1.943l-3.5 -2.831c-0.8 -0.647 -1.766 -1.045 -2.774 -1.202l2.015 -2.158A1.384 1.384 0 0 0 13.483 0zm-2.866 12.815a1.38 1.38 0 0 0 -1.38 1.382 1.38 1.38 0 0 0 1.38 1.382H20.79a1.38 1.38 0 0 0 1.38 -1.382 1.38 1.38 0 0 0 -1.38 -1.382z" />
                </svg>
              </div>
              <span className="text-foreground font-medium">leetcode</span>
              {!isLeetCodeConnected && (
                <span className="text-xs text-muted-foreground bg-muted px-2 py-1 rounded">
                  Not connected
                </span>
              )}
              {isLeetCodeSyncing && (
                <span className="text-xs text-orange-400 bg-orange-900/30 px-2 py-1 rounded flex items-center gap-1">
                  <svg
                    className="animate-spin h-3 w-3"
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
                  Syncing...
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="text-center">
                <div
                  className={`text-2xl font-bold text-green-400 ${isLeetCodeSyncing ? "opacity-60" : ""}`}
                >
                  {isLeetCodeConnected ? displayLeetcodeStats?.easy || 0 : "--"}
                </div>
                <div className="text-sm text-muted-foreground">easy</div>
              </div>
              <div className="text-center">
                <div
                  className={`text-2xl font-bold text-yellow-400 ${isLeetCodeSyncing ? "opacity-60" : ""}`}
                >
                  {isLeetCodeConnected
                    ? displayLeetcodeStats?.medium || 0
                    : "--"}
                </div>
                <div className="text-sm text-muted-foreground">med</div>
              </div>
              <div className="text-center">
                <div
                  className={`text-2xl font-bold text-red-400 ${isLeetCodeSyncing ? "opacity-60" : ""}`}
                >
                  {isLeetCodeConnected ? displayLeetcodeStats?.hard || 0 : "--"}
                </div>
                <div className="text-sm text-muted-foreground">hard</div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
