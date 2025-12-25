"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Image from "next/image";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Badge,
  Button,
} from "@repo/ui";
import { queryKeys } from "@/lib/query-client";
import { dashboardApi, LeaderboardEntry } from "@/lib/api/dashboard";

type LeaderboardType = "combined" | "github" | "leetcode";

export default function LeaderboardPage() {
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
    staleTime: 2 * 60 * 1000, // 2 minutes
    refetchInterval: 5 * 60 * 1000, // Refetch every 5 minutes
  });

  // Fetch user's position
  const { data: userPosition } = useQuery({
    queryKey: queryKeys.dashboard.leaderboardPosition(),
    queryFn: () => dashboardApi.getLeaderboardPosition(),
    staleTime: 2 * 60 * 1000,
  });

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
    switch (activeTab) {
      case "github":
        return entry.githubUsername || "No GitHub";
      case "leetcode":
        return entry.leetcodeUsername || "No LeetCode";
      default:
        return entry.githubUsername || entry.leetcodeUsername || "Anonymous";
    }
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
      <div className="p-6 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white mb-2">Leaderboard</h1>
          <p className="text-gray-400">
            See how you rank against other developers
          </p>
        </div>
        <div className="animate-pulse space-y-4">
          <div className="h-12 bg-gray-800 rounded-lg"></div>
          <div className="h-96 bg-gray-800 rounded-lg"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white mb-2">Leaderboard</h1>
        <p className="text-gray-400">
          See how you rank against other developers
        </p>
      </div>

      {/* Tab Navigation */}
      <div className="flex space-x-1 bg-gray-800 p-1 rounded-lg w-fit">
        <Button
          variant={activeTab === "combined" ? "primary" : "ghost"}
          size="sm"
          onClick={() => handleTabChange("combined")}
          className={
            activeTab === "combined"
              ? "bg-blue-600 text-white"
              : "text-gray-400 hover:text-white"
          }
        >
          Combined Score
        </Button>
        <Button
          variant={activeTab === "github" ? "primary" : "ghost"}
          size="sm"
          onClick={() => handleTabChange("github")}
          className={
            activeTab === "github"
              ? "bg-blue-600 text-white"
              : "text-gray-400 hover:text-white"
          }
        >
          GitHub Score
        </Button>
        <Button
          variant={activeTab === "leetcode" ? "primary" : "ghost"}
          size="sm"
          onClick={() => handleTabChange("leetcode")}
          className={
            activeTab === "leetcode"
              ? "bg-blue-600 text-white"
              : "text-gray-400 hover:text-white"
          }
        >
          LeetCode Score
        </Button>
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
      <Card className="bg-gray-900 border-gray-800">
        <CardHeader>
          <CardTitle className="text-white flex items-center justify-between">
            <span>
              {activeTab === "combined" && "Combined Rankings"}
              {activeTab === "github" && "GitHub Rankings"}
              {activeTab === "leetcode" && "LeetCode Rankings"}
            </span>
            <Badge variant="secondary" className="text-xs">
              {leaderboardData?.totalUsers || 0} developers
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {entries.map((entry) => (
              <div
                key={entry.userId}
                className={`flex items-center justify-between p-4 rounded-lg border ${
                  entry.rank <= 3
                    ? "bg-gradient-to-r from-gray-800 to-gray-700 border-gray-600"
                    : "bg-gray-800 border-gray-700"
                } hover:bg-gray-700 transition-colors`}
              >
                <div className="flex items-center space-x-4">
                  {/* Rank */}
                  <div
                    className={`text-lg font-bold ${getRankColor(entry.rank)} min-w-[3rem]`}
                  >
                    {getRankIcon(entry.rank)}
                  </div>

                  {/* Avatar */}
                  <div className="w-10 h-10 bg-gray-600 rounded-full flex items-center justify-center">
                    {entry.avatar ? (
                      <Image
                        src={entry.avatar}
                        alt={entry.name}
                        width={40}
                        height={40}
                        className="w-10 h-10 rounded-full"
                      />
                    ) : (
                      <span className="text-white font-medium">
                        {entry.name.charAt(0).toUpperCase()}
                      </span>
                    )}
                  </div>

                  {/* User Info */}
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="text-white font-medium">
                        {entry.name}
                      </span>
                      <Badge
                        variant="secondary"
                        className="text-xs bg-gray-100 text-gray-800"
                      >
                        {entry.githubUsername && entry.leetcodeUsername
                          ? "premium"
                          : "essential"}
                      </Badge>
                    </div>
                    <div className="text-sm text-gray-400">
                      @{getUsernameForTab(entry)}
                    </div>
                  </div>
                </div>

                {/* Score */}
                <div className="text-right">
                  <div className="text-xl font-bold text-white">
                    {getScoreForTab(entry).toLocaleString()}
                  </div>
                  <div className="text-xs text-gray-400">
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
            <div className="flex justify-center items-center space-x-2 mt-6 pt-4 border-t border-gray-700">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={!leaderboardData.pagination.hasPrev}
                className="text-gray-400 hover:text-white disabled:opacity-50"
              >
                Previous
              </Button>

              <div className="flex items-center space-x-1">
                {Array.from(
                  {
                    length: Math.min(5, leaderboardData.pagination.totalPages),
                  },
                  (_, i) => {
                    const pageNum = Math.max(1, currentPage - 2) + i;
                    if (pageNum > leaderboardData.pagination.totalPages)
                      return null;

                    return (
                      <Button
                        key={pageNum}
                        variant={pageNum === currentPage ? "primary" : "ghost"}
                        size="sm"
                        onClick={() => handlePageChange(pageNum)}
                        className={
                          pageNum === currentPage
                            ? "bg-blue-600 text-white"
                            : "text-gray-400 hover:text-white"
                        }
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
                className="text-gray-400 hover:text-white disabled:opacity-50"
              >
                Next
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Stats Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="bg-gray-900 border-gray-800">
          <CardContent className="p-4">
            <div className="text-sm text-gray-400 mb-1">Your Rank</div>
            <div className="text-2xl font-bold text-white">
              {userStats?.rank ? `#${userStats.rank}` : "--"}
            </div>
            <div className="text-xs text-gray-500">
              {userStats?.percentile
                ? `Top ${userStats.percentile}%`
                : "Not ranked"}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gray-900 border-gray-800">
          <CardContent className="p-4">
            <div className="text-sm text-gray-400 mb-1">Your Score</div>
            <div className="text-2xl font-bold text-white">
              {userStats?.score ? userStats.score.toLocaleString() : "--"}
            </div>
            <div className="text-xs text-green-500">
              {leaderboardData?.lastUpdated &&
                `Updated ${new Date(leaderboardData.lastUpdated).toLocaleDateString()}`}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gray-900 border-gray-800">
          <CardContent className="p-4">
            <div className="text-sm text-gray-400 mb-1">Total Users</div>
            <div className="text-2xl font-bold text-white">
              {leaderboardData?.totalUsers?.toLocaleString() || "--"}
            </div>
            <div className="text-xs text-gray-500">Active developers</div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
