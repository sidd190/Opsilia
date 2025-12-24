"use client";

import { useAuth } from "@/contexts/auth-context";
import { useDashboardData } from "@/hooks/use-dashboard-data";
import { useSyncStatus } from "@/hooks/use-sync-status";
import { WelcomeSection } from "@/components/dashboard/welcome-section";
import { HireabilityScore } from "@/components/dashboard/hireability-score";
import { StatsCard } from "@/components/dashboard/stats-card";
import { NotificationsCard } from "@/components/dashboard/notifications-card";
import { SyncStatusBanner } from "@/components/dashboard/sync-status-banner";
import { OAuthUpgradeBanner } from "@/components/dashboard/oauth-upgrade-banner";
import { Card, CardContent } from "@repo/ui";

// Connection Banner Component
function ConnectionBanner({ syncStatus }: { syncStatus: any }) {
  const needsConnection =
    !syncStatus?.github?.connected || !syncStatus?.leetcode?.connected;

  if (!needsConnection) return null;

  const missingPlatforms = [];
  if (!syncStatus?.github?.connected) missingPlatforms.push("GitHub");
  if (!syncStatus?.leetcode?.connected) missingPlatforms.push("LeetCode");

  return (
    <Card className="bg-blue-900/20 border-blue-500/30 mb-4">
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center">
              <svg
                className="w-4 h-4 text-foreground"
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
            <div>
              <p className="text-foreground font-medium">
                Connect {missingPlatforms.join(" and ")} for syncing your
                developer profile
              </p>
              <p className="text-blue-200 text-sm">
                Get detailed analytics and track your coding progress
              </p>
            </div>
          </div>
          <a
            href="/dashboard/developer/settings/account"
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-foreground rounded-lg text-sm font-medium transition-colors"
          >
            Connect Now
          </a>
        </div>
      </CardContent>
    </Card>
  );
}

export default function DeveloperDashboard() {
  const { user } = useAuth();
  const { overview, isLoading: dashboardLoading } = useDashboardData();
  const { syncStatus, isLoading: syncLoading } = useSyncStatus();

  if (dashboardLoading || syncLoading) {
    return (
      <div className="px-0 py-0">
        <div className="w-full">
          <div className="animate-pulse">
            <div className="block lg:hidden px-4 py-4 space-y-4">
              <div className="h-24 lg:h-32 bg-muted rounded-lg"></div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="h-32 bg-muted rounded-lg"></div>
                <div className="h-32 bg-muted rounded-lg"></div>
              </div>
              <div className="h-48 bg-muted rounded-lg"></div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="h-32 bg-muted rounded-lg"></div>
                <div className="h-32 bg-muted rounded-lg"></div>
              </div>
            </div>

            <div className="hidden lg:grid lg:grid-cols-[23%_3%_44%_3%_19%_8%] xl:grid-cols-[25%_2.5%_42.5%_2.5%_19.5%_8%] gap-0">
              <div className="bg-card border-r border-border p-4 lg:p-6 sticky top-0 min-h-[calc(100vh-80px)] h-full overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                <div className="space-y-4">
                  <div className="bg-muted border border-border rounded-md px-3 py-2">
                    <div className="h-4 bg-muted-foreground/20 rounded w-3/4 mx-auto"></div>
                  </div>
                  <div className="space-y-2">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="h-12 bg-muted rounded"></div>
                    ))}
                  </div>
                </div>
              </div>

              <div></div>

              <div className="space-y-6 py-4 lg:py-8 -mt-8">
                <div className="h-32 bg-muted rounded-lg"></div>
                <div className="h-64 bg-muted rounded-lg"></div>
              </div>

              <div></div>

              <div className="space-y-6 pt-16 lg:pt-32 py-4 lg:py-8">
                <div className="h-48 bg-muted rounded-lg"></div>
                <div className="h-32 bg-muted rounded-lg"></div>
              </div>

              <div></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const userName = user?.name || overview?.user.name || "Developer";
  const hireabilityScore = overview?.scores.hireability || 0;

  // Use real GitHub stats from sync status - with proper mapping
  const githubStats = {
    commits: syncStatus?.github?.stats?.totalCommits || 0,
    prs: syncStatus?.github?.stats?.totalPRs || 0,
    issues: syncStatus?.github?.stats?.totalIssues || 0,
  };

  // Use real LeetCode stats from sync status - with proper mapping
  const leetcodeStats = {
    easy: syncStatus?.leetcode?.stats?.easySolved || 0,
    medium: syncStatus?.leetcode?.stats?.mediumSolved || 0,
    hard: syncStatus?.leetcode?.stats?.hardSolved || 0,
  };

  // Extract REAL GitHub repository data from sync status
  const githubRepos = (syncStatus?.github?.stats as any)?.topRepos || [];

  // Debug: Log the actual data structure
  console.log("🔍 Real GitHub Data:", {
    topRepos: (syncStatus?.github?.stats as any)?.topRepos,
    followers: (syncStatus?.github?.stats as any)?.followers,
    publicRepos: (syncStatus?.github?.stats as any)?.publicRepos,
    totalStars: (syncStatus?.github?.stats as any)?.totalStars,
    connected: syncStatus?.github?.connected,
  });

  // Recent projects (latest repositories) - use real data
  const recentProjects = githubRepos.slice(0, 3);

  // Top repos by stars - use real data (already sorted by stars in API)
  const topRepos = githubRepos.slice(0, 3);

  // Ensure we show at least 3 items in each section
  const displayRecentProjects = recentProjects.slice(
    0,
    Math.max(3, recentProjects.length),
  );
  const displayTopRepos = topRepos.slice(0, Math.max(3, topRepos.length));

  // GitHub social stats - use REAL data from sync status
  const githubSocialStats = {
    followers: (syncStatus?.github?.stats as any)?.followers || 0,
    following: (syncStatus?.github?.stats as any)?.following || 0,
    publicRepos: (syncStatus?.github?.stats as any)?.publicRepos || 0,
    totalStars: (syncStatus?.github?.stats as any)?.totalStars || 0,
  };

  // LeetCode social stats - use real data from sync status
  const leetcodeSocialStats = {
    totalSolved: syncStatus?.leetcode?.stats?.totalSolved || 0,
    ranking: syncStatus?.leetcode?.stats?.ranking || null,
    acceptanceRate: syncStatus?.leetcode?.stats?.acceptanceRate || null,
    contestRating: syncStatus?.leetcode?.stats?.contestRating || null,
  };

  // Hardcoded strengths/weaknesses for right sidebar
  const strengthsWeaknesses = [
    { label: "Frontend Development", value: "92%", color: "#10b981" },
    { label: "Problem Solving", value: "88%", color: "#3b82f6" },
    { label: "System Design", value: "85%", color: "#f59e0b" },
    { label: "Backend Development", value: "80%", color: "#8b5cf6" },
  ];

  return (
    <>
      <div className="px-0 py-0">
        <div className="w-full">
          <div className="block lg:hidden px-4 py-4 space-y-4">
            <OAuthUpgradeBanner />
            <SyncStatusBanner />
            <ConnectionBanner syncStatus={syncStatus} />

            <WelcomeSection
              userName={userName}
              githubStats={githubStats}
              leetcodeStats={leetcodeStats}
              syncStatus={syncStatus}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <HireabilityScore score={hireabilityScore} areasToImprove={[]} />
              <StatsCard
                title="Top Strengths"
                items={strengthsWeaknesses.slice(0, 2)}
              />
            </div>

            <NotificationsCard />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-card border border-border rounded-lg p-4">
                <h3 className="text-foreground font-semibold text-sm mb-3">
                  Recent Projects
                </h3>
                <div className="space-y-2">
                  {recentProjects.length > 0 ? (
                    recentProjects.map((project: any, index: number) => (
                      <div
                        key={index}
                        className="flex items-center justify-between py-1"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="text-foreground text-sm truncate">
                            {project.name}
                          </div>
                          <div className="text-muted-foreground text-xs">
                            {project.language || "Unknown"}
                          </div>
                        </div>
                        <div className="flex items-center space-x-1 text-yellow-400 ml-2">
                          <svg
                            className="w-3 h-3"
                            fill="currentColor"
                            viewBox="0 0 20 20"
                          >
                            <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                          </svg>
                          <span className="text-xs">{project.stars}</span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-2">
                      <div className="text-muted-foreground text-xs">
                        {syncStatus?.github?.connected
                          ? "No projects found"
                          : "Connect GitHub"}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-card border border-border rounded-lg p-4">
                <h3 className="text-foreground font-semibold text-sm mb-3">
                  Social Stats
                </h3>
                <div className="space-y-3">
                  {/* GitHub Stats */}
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-3 h-3 bg-muted rounded flex items-center justify-center">
                        <svg
                          className="w-2 h-2 text-foreground"
                          fill="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
                        </svg>
                      </div>
                      <span className="text-foreground text-xs font-medium">
                        GitHub
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="text-center">
                        <div className="text-foreground font-medium">
                          {githubSocialStats.followers}
                        </div>
                        <div className="text-muted-foreground">followers</div>
                      </div>
                      <div className="text-center">
                        <div className="text-yellow-400 font-medium">
                          {githubSocialStats.totalStars}
                        </div>
                        <div className="text-muted-foreground">stars</div>
                      </div>
                    </div>
                  </div>

                  {/* LeetCode Stats */}
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-3 h-3 bg-muted rounded flex items-center justify-center">
                        <svg
                          className="w-2 h-2 text-foreground"
                          viewBox="0 0 24 24"
                          fill="currentColor"
                        >
                          <path d="M13.483 0a1.374 1.374 0 0 0 -0.961 0.438L7.116 6.226l-3.854 4.126a5.266 5.266 0 0 0 -1.209 2.104 5.35 5.35 0 0 0 -0.125 0.513 5.527 5.527 0 0 0 0.062 2.362 5.83 5.83 0 0 0 0.349 1.017 5.938 5.938 0 0 0 1.271 1.818l4.277 4.193 0.039 0.038c2.248 2.165 5.852 2.133 8.063 -0.074l2.396 -2.392c0.54 -0.54 0.54 -1.414 0.003 -1.955a1.378 1.378 0 0 0 -1.951 -0.003l-2.396 2.392a3.021 3.021 0 0 1 -4.205 0.038l-0.02 -0.019 -4.276 -4.193c-0.652 -0.64 -0.972 -1.469 -0.948 -2.263a2.68 2.68 0 0 1 0.066 -0.523 2.545 2.545 0 0 1 0.619 -1.164L9.13 8.114c1.058 -1.134 3.204 -1.27 4.43 -0.278l3.501 2.831c0.593 0.48 1.461 0.387 1.94 -0.207a1.384 1.384 0 0 0 -0.207 -1.943l-3.5 -2.831c-0.8 -0.647 -1.766 -1.045 -2.774 -1.202l2.015 -2.158A1.384 1.384 0 0 0 13.483 0zm-2.866 12.815a1.38 1.38 0 0 0 -1.38 1.382 1.38 1.38 0 0 0 1.38 1.382H20.79a1.38 1.38 0 0 0 1.38 -1.382 1.38 1.38 0 0 0 -1.38 -1.382z" />
                        </svg>
                      </div>
                      <span className="text-foreground text-xs font-medium">
                        LeetCode
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="text-center">
                        <div className="text-foreground font-medium">
                          {leetcodeSocialStats.totalSolved}
                        </div>
                        <div className="text-muted-foreground">solved</div>
                      </div>
                      <div className="text-center">
                        <div className="text-orange-400 font-medium">
                          {leetcodeSocialStats.ranking
                            ? `#${leetcodeSocialStats.ranking.toLocaleString()}`
                            : "--"}
                        </div>
                        <div className="text-muted-foreground">rank</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="hidden lg:grid lg:grid-cols-[23%_3%_44%_3%_19%_8%] xl:grid-cols-[25%_2.5%_42.5%_2.5%_19.5%_8%] gap-0">
            <div className="bg-card border-r border-border p-4 lg:p-6 sticky top-0 min-h-[calc(100vh-80px)] h-full overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
              <div className="mb-4 lg:mb-6">
                <div className="bg-muted border border-border rounded-md px-3 py-2 mb-3">
                  <h3 className="text-foreground font-semibold text-xs lg:text-sm text-center">
                    Recent Projects
                  </h3>
                </div>
                <div className="space-y-2">
                  {displayRecentProjects.length > 0 ? (
                    displayRecentProjects.map((project: any, index: number) => (
                      <div
                        key={index}
                        className="flex items-center justify-between py-2 border-b border-border last:border-b-0"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="text-foreground font-medium text-sm truncate">
                            {project.name}
                          </div>
                          <div className="text-muted-foreground text-xs">
                            {project.language || "Unknown"}
                          </div>
                        </div>
                        <div className="flex items-center space-x-1 text-yellow-400 ml-2">
                          <svg
                            className="w-3 h-3"
                            fill="currentColor"
                            viewBox="0 0 20 20"
                          >
                            <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                          </svg>
                          <span className="text-xs">{project.stars}</span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-4">
                      <div className="text-muted-foreground text-xs mb-2">
                        {syncStatus?.github?.connected
                          ? "No repositories found"
                          : "Connect GitHub to see projects"}
                      </div>
                      {!syncStatus?.github?.connected && (
                        <button
                          onClick={() =>
                            (window.location.href =
                              "/dashboard/developer/settings/account")
                          }
                          className="text-blue-400 text-xs hover:text-blue-300"
                        >
                          Connect GitHub
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="mb-4 lg:mb-6">
                <div className="bg-muted border border-border rounded-md px-3 py-2 mb-3">
                  <h3 className="text-foreground font-semibold text-xs lg:text-sm text-center">
                    Top Repos by Stars
                  </h3>
                </div>
                <div className="space-y-2">
                  {displayTopRepos.length > 0 ? (
                    displayTopRepos.map((repo: any, index: number) => (
                      <div
                        key={index}
                        className="flex items-center justify-between py-2 border-b border-border last:border-b-0"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="text-foreground font-medium text-sm truncate">
                            {repo.name}
                          </div>
                          <div className="text-muted-foreground text-xs">
                            {repo.language || "Unknown"}
                          </div>
                        </div>
                        <div className="flex items-center space-x-1 text-yellow-400 ml-2">
                          <svg
                            className="w-3 h-3"
                            fill="currentColor"
                            viewBox="0 0 20 20"
                          >
                            <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                          </svg>
                          <span className="text-xs">{repo.stars}</span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-4">
                      <div className="text-muted-foreground text-xs mb-2">
                        {syncStatus?.github?.connected
                          ? "No starred repositories"
                          : "Connect GitHub to see top repos"}
                      </div>
                      {!syncStatus?.github?.connected && (
                        <button
                          onClick={() =>
                            (window.location.href =
                              "/dashboard/developer/settings/account")
                          }
                          className="text-blue-400 text-xs hover:text-blue-300"
                        >
                          Connect GitHub
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <div className="bg-muted border border-border rounded-md px-3 py-2 mb-3">
                  <h3 className="text-foreground font-semibold text-xs lg:text-sm text-center">
                    Social Stats
                  </h3>
                </div>

                {/* GitHub Social Stats */}
                <div className="mb-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 bg-muted-foreground/20 rounded flex items-center justify-center">
                        <svg
                          className="w-2.5 h-2.5 text-foreground"
                          fill="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
                        </svg>
                      </div>
                      <span className="text-foreground text-xs font-medium">
                        GitHub
                      </span>
                    </div>
                    <span className="text-blue-400 text-xs font-medium">
                      Score: {syncStatus?.github?.score || 0}
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground text-xs">
                        Followers
                      </span>
                      <span className="text-foreground text-xs font-medium">
                        {githubSocialStats.followers}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground text-xs">
                        Repos
                      </span>
                      <span className="text-foreground text-xs font-medium">
                        {githubSocialStats.publicRepos}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground text-xs">
                        Stars
                      </span>
                      <span className="text-yellow-400 text-xs font-medium">
                        {githubSocialStats.totalStars}
                      </span>
                    </div>
                  </div>
                </div>

                {/* LeetCode Social Stats */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 bg-muted-foreground/20 rounded flex items-center justify-center">
                        <svg
                          className="w-2.5 h-2.5 text-foreground"
                          viewBox="0 0 24 24"
                          fill="currentColor"
                        >
                          <path d="M13.483 0a1.374 1.374 0 0 0 -0.961 0.438L7.116 6.226l-3.854 4.126a5.266 5.266 0 0 0 -1.209 2.104 5.35 5.35 0 0 0 -0.125 0.513 5.527 5.527 0 0 0 0.062 2.362 5.83 5.83 0 0 0 0.349 1.017 5.938 5.938 0 0 0 1.271 1.818l4.277 4.193 0.039 0.038c2.248 2.165 5.852 2.133 8.063 -0.074l2.396 -2.392c0.54 -0.54 0.54 -1.414 0.003 -1.955a1.378 1.378 0 0 0 -1.951 -0.003l-2.396 2.392a3.021 3.021 0 0 1 -4.205 0.038l-0.02 -0.019 -4.276 -4.193c-0.652 -0.64 -0.972 -1.469 -0.948 -2.263a2.68 2.68 0 0 1 0.066 -0.523 2.545 2.545 0 0 1 0.619 -1.164L9.13 8.114c1.058 -1.134 3.204 -1.27 4.43 -0.278l3.501 2.831c0.593 0.48 1.461 0.387 1.94 -0.207a1.384 1.384 0 0 0 -0.207 -1.943l-3.5 -2.831c-0.8 -0.647 -1.766 -1.045 -2.774 -1.202l2.015 -2.158A1.384 1.384 0 0 0 13.483 0zm-2.866 12.815a1.38 1.38 0 0 0 -1.38 1.382 1.38 1.38 0 0 0 1.38 1.382H20.79a1.38 1.38 0 0 0 1.38 -1.382 1.38 1.38 0 0 0 -1.38 -1.382z" />
                        </svg>
                      </div>
                      <span className="text-foreground text-xs font-medium">
                        LeetCode
                      </span>
                    </div>
                    <span className="text-orange-400 text-xs font-medium">
                      Score: {syncStatus?.leetcode?.score || 0}
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground text-xs">
                        Solved
                      </span>
                      <span className="text-foreground text-xs font-medium">
                        {leetcodeSocialStats.totalSolved}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground text-xs">
                        Ranking
                      </span>
                      <span className="text-foreground text-xs font-medium">
                        {leetcodeSocialStats.ranking
                          ? `#${leetcodeSocialStats.ranking.toLocaleString()}`
                          : "--"}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground text-xs">
                        Accept Rate
                      </span>
                      <span className="text-green-400 text-xs font-medium">
                        {leetcodeSocialStats.acceptanceRate
                          ? `${leetcodeSocialStats.acceptanceRate.toFixed(1)}%`
                          : "--"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div></div>

            <div className="space-y-6 py-4 lg:py-8 -mt-8">
              <OAuthUpgradeBanner />
              <SyncStatusBanner />
              <ConnectionBanner syncStatus={syncStatus} />

              <WelcomeSection
                userName={userName}
                githubStats={githubStats}
                leetcodeStats={leetcodeStats}
                syncStatus={syncStatus}
              />

              <NotificationsCard />
            </div>

            <div></div>

            <div className="space-y-4 lg:space-y-6 pt-16 lg:pt-32 py-4 lg:py-8">
              <HireabilityScore score={hireabilityScore} areasToImprove={[]} />

              <StatsCard
                title="Top Strengths / Weaknesses"
                items={strengthsWeaknesses}
              />
            </div>

            <div></div>
          </div>
        </div>
      </div>
    </>
  );
}
