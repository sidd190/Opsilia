"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Image from "next/image";
import Link from "next/link";
import { useAuth } from "@/contexts/auth-context";
import { Card, CardContent, Button } from "@repo/ui";
import { queryKeys } from "@/lib/query-client";
import { dashboardApi, LeaderboardEntry } from "@/lib/api/dashboard";
import { InlineSidebar } from "@/components/dashboard/sidebar";

type LeaderboardType = "combined" | "github" | "leetcode";

export default function LeaderboardPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<LeaderboardType>("combined");
  const [currentPage, setCurrentPage] = useState(1);
  const limit = 20;

  // Fetch leaderboard data
  const {
    data: leaderboardData,
    isLoading,
    error,
  } = useQuery({
    queryKey: queryKeys.dashboard.leaderboard(activeTab, currentPage, limit),
    queryFn: () =>
      dashboardApi.getLeaderboard({
        page: currentPage,
        limit,
        type: activeTab,
      }),
    staleTime: 5 * 60 * 1000, // 5 minutes - match other queries
  });

  // Fetch user's position
  const { data: userPosition } = useQuery({
    queryKey: queryKeys.dashboard.leaderboardPosition(),
    queryFn: () => dashboardApi.getLeaderboardPosition(),
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Check if user has connected platforms
  const hasGithub = !!(user as any)?.githubUsername;
  const hasLeetcode = !!(user as any)?.leetcodeUsername;
  const hasUsername = !!(user as any)?.username;
  const showConnectionBanner = !hasGithub || !hasLeetcode;
  const showUsernameBanner = (hasGithub || hasLeetcode) && !hasUsername;

  const getScoreForTab = (entry: LeaderboardEntry): number => {
    switch (activeTab) {
      case "github":
        return entry.githubScore || 0;
      case "leetcode":
        return entry.leetcodeScore || 0;
      default:
        return entry.combinedScore;
    }
  };

  const getUsernameForTab = (entry: LeaderboardEntry): string => {
    // Always show the Opsilia username since only users with usernames appear in leaderboard
    return entry.username || entry.name;
  };

  const getUserStats = () => {
    if (!userPosition) return null;

    const currentStats =
      activeTab === "combined"
        ? userPosition.overall
        : activeTab === "github"
          ? userPosition.github
          : userPosition.leetcode;

    return currentStats;
  };

  const handlePageChange = (newPage: number) => {
    setCurrentPage(newPage);
  };

  const handleTabChange = (newTab: LeaderboardType) => {
    setActiveTab(newTab);
    setCurrentPage(1); // Reset to first page when changing tabs
  };

  const getRankColor = (rank: number): string => {
    if (rank === 1) return "text-yellow-400";
    if (rank === 2) return "text-gray-300";
    if (rank === 3) return "text-orange-400";
    return "text-gray-400";
  };

  const getRankIcon = (rank: number): string => {
    if (rank === 1) return "#1";
    if (rank === 2) return "#2";
    if (rank === 3) return "#3";
    return `#${rank}`;
  };

  const entries = leaderboardData?.entries || [];
  const userStats = getUserStats();

  if (isLoading) {
    return (
      <div className="flex flex-col lg:grid lg:grid-cols-[265px_1fr] gap-0 lg:h-full">
        <div className="hidden lg:block lg:overflow-y-auto">
          <InlineSidebar />
        </div>

        <main className="p-6 lg:p-8 space-y-6 lg:overflow-y-auto">
          <div>
            <h1 className="text-3xl sm:text-4xl font-bold text-foreground mb-2">
              Leaderboard
            </h1>
            <p className="text-sm sm:text-base text-muted-foreground">
              See how you rank against other developers
            </p>
          </div>

          {/* Tab Navigation Skeleton */}
          <div className="flex flex-wrap gap-1 bg-muted p-1 rounded-lg w-fit">
            <div className="h-8 w-16 sm:w-24 bg-muted-foreground/20 rounded animate-pulse"></div>
            <div className="h-8 w-14 sm:w-20 bg-muted-foreground/20 rounded animate-pulse"></div>
            <div className="h-8 w-16 sm:w-24 bg-muted-foreground/20 rounded animate-pulse"></div>
          </div>

          {/* Leaderboard Card Skeleton */}
          <div className="bg-card border border-border rounded-lg">
            <div className="p-3 sm:p-6 border-b border-border">
              <div className="h-4 sm:h-6 w-32 sm:w-48 bg-muted-foreground/20 rounded animate-pulse"></div>
            </div>
            <div className="p-3 sm:p-6 pt-0">
              <div className="space-y-2 sm:space-y-3">
                {/* Leaderboard Entry Skeletons */}
                {Array.from({ length: 10 }).map((_, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between p-3 sm:p-4 rounded-lg border border-border bg-muted/50"
                  >
                    <div className="flex items-center space-x-2 sm:space-x-4 flex-1 min-w-0">
                      {/* Rank Skeleton */}
                      <div className="w-8 sm:w-12 h-6 sm:h-8 bg-muted-foreground/20 rounded animate-pulse flex-shrink-0"></div>

                      {/* Avatar Skeleton */}
                      <div className="w-8 h-8 sm:w-10 sm:h-10 bg-muted-foreground/20 rounded-full animate-pulse flex-shrink-0"></div>

                      {/* User Info Skeleton */}
                      <div className="space-y-1 sm:space-y-2 min-w-0 flex-1">
                        <div className="h-3 sm:h-4 w-24 sm:w-32 bg-muted-foreground/20 rounded animate-pulse"></div>
                        <div className="h-2 sm:h-3 w-16 sm:w-24 bg-muted-foreground/20 rounded animate-pulse"></div>
                      </div>
                    </div>

                    {/* Score Skeleton */}
                    <div className="text-right space-y-1 flex-shrink-0 ml-2">
                      <div className="h-4 sm:h-6 w-12 sm:w-16 bg-muted-foreground/20 rounded animate-pulse"></div>
                      <div className="h-2 sm:h-3 w-8 sm:w-12 bg-muted-foreground/20 rounded animate-pulse hidden sm:block"></div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Pagination Skeleton */}
              <div className="flex flex-col sm:flex-row justify-center items-center gap-2 sm:gap-0 sm:space-x-2 mt-6 pt-4 border-t border-border">
                <div className="h-8 w-16 bg-muted-foreground/20 rounded animate-pulse"></div>
                <div className="flex space-x-1">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div
                      key={i}
                      className="h-8 w-8 bg-muted-foreground/20 rounded animate-pulse"
                    ></div>
                  ))}
                </div>
                <div className="h-8 w-16 bg-muted-foreground/20 rounded animate-pulse"></div>
              </div>
            </div>
          </div>

          {/* Stats Summary Skeleton */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
            {Array.from({ length: 3 }).map((_, index) => (
              <div
                key={index}
                className="p-3 sm:p-4 border border-border rounded-lg bg-card"
              >
                <div className="space-y-2">
                  <div className="h-3 sm:h-4 w-16 sm:w-20 bg-muted-foreground/20 rounded animate-pulse"></div>
                  <div className="h-6 sm:h-8 w-12 sm:w-16 bg-muted-foreground/20 rounded animate-pulse"></div>
                </div>
              </div>
            ))}
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex flex-col lg:grid lg:grid-cols-[265px_1fr] gap-0 lg:h-full">
      <div className="hidden lg:block lg:overflow-y-auto">
        <InlineSidebar />
      </div>

      <main className="p-6 lg:p-8 space-y-6 lg:overflow-y-auto">
        <div>
          <h1 className="text-3xl sm:text-4xl font-bold text-foreground mb-2">
            Leaderboard
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground">
            See how you rank against other developers
          </p>
        </div>

        {/* Connection Banner */}
        {showConnectionBanner && (
          <Card className="bg-gradient-to-r from-blue-900/20 to-purple-900/20 border-blue-800/50">
            <CardContent className="p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5">
                    <svg
                      className="w-5 h-5 text-blue-400"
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
                    <h3 className="text-sm font-semibold text-foreground mb-1">
                      Unlock your leaderboard ranking
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      Sync your GitHub and LeetCode accounts to appear on the
                      leaderboard and monitor your competitive standing.
                      {!hasGithub &&
                        !hasLeetcode &&
                        " Both platforms are needed for a complete profile."}
                      {!hasGithub &&
                        hasLeetcode &&
                        " Add GitHub to complete your developer profile."}
                      {hasGithub &&
                        !hasLeetcode &&
                        " Add LeetCode to complete your developer profile."}
                    </p>
                  </div>
                </div>
                <Link href="/dashboard/developer/settings/password-authentication">
                  <Button
                    size="sm"
                    className="bg-[#00AA00] text-white hover:bg-[#00AA00]/90 whitespace-nowrap"
                  >
                    Connect Accounts →
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Username Banner */}
        {showUsernameBanner && (
          <Card className="bg-gradient-to-r from-amber-900/20 to-orange-900/20 border-amber-800/50">
            <CardContent className="p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5">
                    <svg
                      className="w-5 h-5 text-amber-400"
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
                    <h3 className="text-sm font-semibold text-foreground mb-1">
                      Create your public profile to join the leaderboard
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      Set a username to make your profile public and start
                      competing on the leaderboard with other developers.
                    </p>
                  </div>
                </div>
                <Link href="/dashboard/developer/settings/account">
                  <Button
                    size="sm"
                    className="bg-[#00AA00] text-white hover:bg-[#00AA00]/90 whitespace-nowrap"
                  >
                    Create Profile →
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Tab Navigation */}
        <div className="flex flex-wrap gap-1 bg-muted p-1 rounded-lg w-fit">
          <Button
            variant={activeTab === "combined" ? "primary" : "ghost"}
            size="sm"
            onClick={() => handleTabChange("combined")}
            className={`text-xs sm:text-sm ${
              activeTab === "combined"
                ? "bg-[#00AA00] text-white hover:bg-[#00AA00] hover:text-white"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <span className="hidden sm:inline">Combined Score</span>
            <span className="sm:hidden">Combined</span>
          </Button>
          <Button
            variant={activeTab === "github" ? "primary" : "ghost"}
            size="sm"
            onClick={() => handleTabChange("github")}
            className={`text-xs sm:text-sm ${
              activeTab === "github"
                ? "bg-[#00AA00] text-white hover:bg-[#00AA00] hover:text-white"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <span className="hidden sm:inline">GitHub Score</span>
            <span className="sm:hidden">GitHub</span>
          </Button>
          <Button
            variant={activeTab === "leetcode" ? "primary" : "ghost"}
            size="sm"
            onClick={() => handleTabChange("leetcode")}
            className={`text-xs sm:text-sm ${
              activeTab === "leetcode"
                ? "bg-[#00AA00] text-white hover:bg-[#00AA00] hover:text-white"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <span className="hidden sm:inline">LeetCode Score</span>
            <span className="sm:hidden">LeetCode</span>
          </Button>
        </div>

        {/* Current Tab Title */}
        <div className="mb-4">
          <h2 className="text-lg sm:text-xl font-semibold text-foreground">
            <span className="hidden sm:inline">
              {activeTab === "combined" && "Combined Rankings"}
              {activeTab === "github" && "GitHub Rankings"}
              {activeTab === "leetcode" && "LeetCode Rankings"}
            </span>
            <span className="sm:hidden">
              {activeTab === "combined" && "Combined"}
              {activeTab === "github" && "GitHub"}
              {activeTab === "leetcode" && "LeetCode"}
            </span>
          </h2>
        </div>

        {error && (
          <Card className="bg-red-900/20 border-red-800">
            <CardContent className="p-4">
              <div className="text-red-400 text-center">
                Failed to load leaderboard data. Please try again later.
              </div>
            </CardContent>
          </Card>
        )}

        {/* Leaderboard */}
        <div className="border border-border rounded-lg">
          <div className="p-3 sm:p-6 pt-0">
            <div className="space-y-2 sm:space-y-3">
              {entries.map((entry) => (
                <div
                  key={entry.userId}
                  className={`flex items-center justify-between p-3 sm:p-4 rounded-lg border relative ${
                    entry.rank <= 3
                      ? "border-yellow-600/60"
                      : "bg-muted border-border"
                  } hover:bg-muted/80 transition-colors`}
                  style={
                    entry.rank <= 3
                      ? {
                          backgroundImage: `url('/rank-overlay-${entry.rank}.gif')`,
                          backgroundSize: "100% 100%",
                          backgroundPosition: "center",
                          backgroundRepeat: "no-repeat",
                        }
                      : undefined
                  }
                >
                  {/* Gradient overlay for top 3 */}
                  {entry.rank <= 3 && (
                    <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-slate-400/30 via-slate-300/25 to-transparent pointer-events-none" />
                  )}

                  <div className="flex items-center space-x-2 sm:space-x-4 relative z-10 flex-1 min-w-0">
                    {/* Rank */}
                    <div
                      className={`text-lg sm:text-3xl font-bold ${getRankColor(entry.rank)} min-w-[2rem] sm:min-w-[4rem] flex-shrink-0`}
                    >
                      {getRankIcon(entry.rank)}
                    </div>

                    {/* Avatar */}
                    <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center flex-shrink-0">
                      <Image
                        src={entry.avatar || "/default-avatar.png"}
                        alt={entry.name}
                        width={40}
                        height={40}
                        className="w-8 h-8 sm:w-10 sm:h-10 rounded-full"
                      />
                    </div>

                    {/* User Info */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center space-x-1 sm:space-x-2">
                        <Link
                          href={`/${entry.username}`}
                          className={`font-medium text-sm sm:text-base truncate ${
                            entry.rank <= 3
                              ? "text-yellow-400 drop-shadow-lg"
                              : "text-foreground"
                          }`}
                        >
                          {entry.name}
                        </Link>
                      </div>
                      <Link
                        href={`/${entry.username}`}
                        className="text-xs sm:text-sm text-muted-foreground hover:text-blue-400 hover:underline transition-colors truncate block"
                      >
                        @{getUsernameForTab(entry)}
                      </Link>
                    </div>
                  </div>

                  {/* Score */}
                  <div className="text-right relative z-10 flex-shrink-0 ml-2">
                    <div
                      className={`text-base sm:text-xl font-bold ${
                        entry.rank <= 3
                          ? "text-yellow-400 drop-shadow-lg"
                          : "text-foreground"
                      }`}
                    >
                      <span className="hidden sm:inline">
                        {getScoreForTab(entry).toLocaleString()}
                      </span>
                      <span className="sm:hidden">
                        {getScoreForTab(entry) >= 1000
                          ? `${(getScoreForTab(entry) / 1000).toFixed(1)}k`
                          : getScoreForTab(entry).toLocaleString()}
                      </span>
                    </div>
                    <div className="text-xs text-muted-foreground hidden sm:block">
                      {activeTab === "combined" && "combined"}
                      {activeTab === "github" && "github"}
                      {activeTab === "leetcode" && "leetcode"}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {entries.length === 0 && !isLoading && (
              <div className="text-center py-12">
                <div className="text-gray-400 mb-2">No rankings available</div>
                <div className="text-sm text-gray-500">
                  Rankings will appear once users start syncing their data
                </div>
              </div>
            )}

            {/* Pagination */}
            {leaderboardData && leaderboardData.pagination.totalPages > 1 && (
              <div className="flex flex-col sm:flex-row justify-center items-center gap-2 sm:gap-0 sm:space-x-2 mt-6 pt-4 border-t border-border">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={!leaderboardData.pagination.hasPrev}
                  className="text-muted-foreground hover:text-foreground disabled:opacity-50 text-xs sm:text-sm"
                >
                  Previous
                </Button>

                <div className="flex items-center space-x-1">
                  {Array.from(
                    {
                      length: Math.min(
                        5,
                        leaderboardData.pagination.totalPages,
                      ),
                    },
                    (_, i) => {
                      const pageNum = Math.max(1, currentPage - 2) + i;
                      if (pageNum > leaderboardData.pagination.totalPages)
                        return null;

                      return (
                        <Button
                          key={pageNum}
                          variant={
                            pageNum === currentPage ? "primary" : "ghost"
                          }
                          size="sm"
                          onClick={() => handlePageChange(pageNum)}
                          className={`text-xs sm:text-sm ${
                            pageNum === currentPage
                              ? "bg-[#00AA00] text-white hover:bg-[#00AA00] hover:text-white"
                              : "text-muted-foreground hover:text-foreground hover:bg-muted"
                          }`}
                        >
                          {pageNum}
                        </Button>
                      );
                    },
                  )}
                </div>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={!leaderboardData.pagination.hasNext}
                  className="text-muted-foreground hover:text-foreground disabled:opacity-50 text-xs sm:text-sm"
                >
                  Next
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Stats Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
          <div className="p-3 sm:p-4 border border-border rounded-lg bg-card">
            <div className="text-xs sm:text-sm text-muted-foreground mb-1">
              Your Rank
            </div>
            <div className="text-lg sm:text-2xl font-bold text-foreground">
              {userStats?.rank ? `#${userStats.rank}` : "--"}
            </div>
          </div>

          <div className="p-3 sm:p-4 border border-border rounded-lg bg-card">
            <div className="text-xs sm:text-sm text-muted-foreground mb-1">
              Your Score
            </div>
            <div className="text-lg sm:text-2xl font-bold text-foreground">
              {userStats?.score ? userStats.score.toLocaleString() : "--"}
            </div>
          </div>

          <div className="p-3 sm:p-4 border border-border rounded-lg bg-card">
            <div className="text-xs sm:text-sm text-muted-foreground mb-1">
              Total Developers
            </div>
            <div className="text-lg sm:text-2xl font-bold text-foreground">
              {leaderboardData?.totalUsers?.toLocaleString() || "--"}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
