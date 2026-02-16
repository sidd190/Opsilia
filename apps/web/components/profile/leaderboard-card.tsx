"use client";

import { useState } from "react";
import Link from "next/link";
import { Card, CardContent, Button } from "@repo/ui";
import { ChevronLeftIcon, ChevronRightIcon } from "@radix-ui/react-icons";
import { useAuth } from "@/contexts/auth-context";

interface LeaderboardCardProps {
  userId: string;
  username: string;
  // Optional: Pass profile data for public profiles (non-authenticated views)
  profileData?: {
    combinedScore?: number;
    githubScore?: number;
    leetcodeScore?: number;
    leaderboardRank?: number | null;
    githubRank?: number | null;
    leetcodeRank?: number | null;
    leaderboardPercentile?: number | null;
    githubPercentile?: number | null;
    leetcodePercentile?: number | null;
  } | null;
}

type LeaderboardType = "combined" | "github" | "leetcode";

export function LeaderboardCard({
  userId,
  username,
  profileData,
}: LeaderboardCardProps) {
  const [activeType, setActiveType] = useState<LeaderboardType>("combined");
  const { user } = useAuth();

  // Use profileData if provided (public profile), otherwise use auth context (own dashboard)
  const developerProfile = profileData || user?.developerProfile;

  // Get leaderboard data from profile (pre-calculated by worker, included in /auth/me or public profile)
  const position = developerProfile
    ? {
        overall: {
          rank: developerProfile.leaderboardRank ?? null,
          score: developerProfile.combinedScore ?? 0,
          percentile: developerProfile.leaderboardPercentile ?? null,
        },
        github: {
          rank: developerProfile.githubRank ?? null,
          score: developerProfile.githubScore ?? 0,
          percentile: developerProfile.githubPercentile ?? null,
        },
        leetcode: {
          rank: developerProfile.leetcodeRank ?? null,
          score: developerProfile.leetcodeScore ?? 0,
          percentile: developerProfile.leetcodePercentile ?? null,
        },
      }
    : null;

  const getCurrentStats = () => {
    if (!position) return null;

    switch (activeType) {
      case "github":
        return position.github;
      case "leetcode":
        return position.leetcode;
      default:
        return position.overall;
    }
  };

  const getTypeLabel = () => {
    switch (activeType) {
      case "github":
        return "GitHub Rank";
      case "leetcode":
        return "LeetCode Rank";
      default:
        return "Global Rank";
    }
  };

  const getScoreLabel = () => {
    switch (activeType) {
      case "github":
        return "GitHub Score";
      case "leetcode":
        return "LeetCode Score";
      default:
        return "Combined Score";
    }
  };

  const handlePrevious = () => {
    const types: LeaderboardType[] = ["combined", "github", "leetcode"];
    const currentIndex = types.indexOf(activeType);
    const prevIndex = currentIndex === 0 ? types.length - 1 : currentIndex - 1;
    const newType = types[prevIndex];
    if (newType) {
      setActiveType(newType);
    }
  };

  const handleNext = () => {
    const types: LeaderboardType[] = ["combined", "github", "leetcode"];
    const currentIndex = types.indexOf(activeType);
    const nextIndex = currentIndex === types.length - 1 ? 0 : currentIndex + 1;
    const newType = types[nextIndex];
    if (newType) {
      setActiveType(newType);
    }
  };

  const currentStats = getCurrentStats();

  // Don't render if no position data
  if (!position || !currentStats) {
    return null;
  }

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold text-foreground">Leaderboard</h3>

      <Card className="bg-gradient-to-br from-gray-900 to-gray-800 dark:from-gray-900 dark:to-gray-800 dark:border-gray-700 border-gray-200 bg-gradient-to-br from-gray-50 to-gray-100">
        <CardContent className="p-4">
          <div className="space-y-3">
            {/* Header with navigation */}
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-lg font-semibold text-gray-900 dark:text-white">
                  {getTypeLabel()}
                </h4>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {getScoreLabel()}
                </p>
              </div>

              <div className="flex space-x-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handlePrevious}
                  className="w-8 h-8 p-0 rounded-full bg-gray-800 hover:bg-gray-700 border-gray-600 dark:bg-gray-800 dark:hover:bg-gray-700 dark:border-gray-600 bg-gray-200 hover:bg-gray-300 border-gray-300"
                >
                  <ChevronLeftIcon className="w-4 h-4 text-gray-300 dark:text-gray-300 text-gray-600" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleNext}
                  className="w-8 h-8 p-0 rounded-full bg-gray-800 hover:bg-gray-700 border-gray-600 dark:bg-gray-800 dark:hover:bg-gray-700 dark:border-gray-600 bg-gray-200 hover:bg-gray-300 border-gray-300"
                >
                  <ChevronRightIcon className="w-4 h-4 text-gray-300 dark:text-gray-300 text-gray-600" />
                </Button>
              </div>
            </div>

            {/* Rank and Score Display */}
            <div className="flex items-center space-x-6 py-2">
              {/* Rank Icon */}
              <div className="flex items-center space-x-2">
                <svg
                  className="w-10 h-10 text-gray-900 dark:text-white"
                  fill="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path d="M22,7H16.333V4a1,1,0,0,0-1-1H8.667a1,1,0,0,0-1,1v7H2a1,1,0,0,0-1,1v8a1,1,0,0,0,1,1H22a1,1,0,0,0,1-1V8A1,1,0,0,0,22,7ZM7.667,19H3V13H7.667Zm6.666,0H9.667V5h4.666ZM21,19H16.333V9H21Z"></path>
                </svg>
              </div>

              {/* Rank Number */}
              <div>
                <div className="text-4xl font-bold text-gray-900 dark:text-white">
                  {currentStats.rank ? `#${currentStats.rank}` : "--"}
                </div>
                <div className="text-sm text-gray-600 dark:text-gray-400">
                  Score: {currentStats.score.toLocaleString()}
                </div>
              </div>
            </div>

            {/* View Leaderboard Button */}
            <Link href="/dashboard/developer/leaderboard" className="block">
              <Button className="w-full bg-[#00AA00] hover:bg-[#00AA00]/90 text-white font-medium py-3 rounded-lg">
                View Leaderboard
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
