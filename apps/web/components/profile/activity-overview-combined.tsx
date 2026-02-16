"use client";

import { useState } from "react";
import { Card, CardContent } from "@repo/ui";
import Image from "next/image";
import { StackIcon, InfoCircledIcon } from "@radix-ui/react-icons";
import { GitPullRequestIcon } from "lucide-react";

interface Organization {
  name: string;
  avatarUrl: string;
  url: string;
  totalContributions: number;
  repositories: Array<{
    name: string;
    url: string;
    contributions: number;
    breakdown?: {
      commits: number;
      prs: number;
      issues: number;
      reviews: number;
    };
  }>;
}

interface ActivityOverviewCombinedProps {
  githubStats?: {
    totalCommits: number;
    totalPRs: number;
    totalIssues: number;
    totalReviews: number;
  } | null;
  organizations?: Organization[] | null;
  githubUsername?: string | null;
}

export function ActivityOverviewCombined({
  githubStats,
  organizations,
  githubUsername,
}: ActivityOverviewCombinedProps) {
  const [hoveredPoint, setHoveredPoint] = useState<string | null>(null);
  const [selectedOrg, setSelectedOrg] = useState<Organization | null>(null);
  const [showInfoTooltip, setShowInfoTooltip] = useState(false);

  // Calculate percentages from raw counts (overall or selected org)
  const calculateActivityData = (): {
    commits: number;
    pullRequests: number;
    issues: number;
    codeReview: number;
  } => {
    // If an org is selected, calculate from its repository breakdowns
    if (selectedOrg) {
      let totalCommits = 0;
      let totalPRs = 0;
      let totalIssues = 0;
      let totalReviews = 0;

      // Sum up all contributions from all repositories in the org
      for (const repo of selectedOrg.repositories) {
        if (repo.breakdown) {
          totalCommits += repo.breakdown.commits;
          totalPRs += repo.breakdown.prs;
          totalIssues += repo.breakdown.issues;
          totalReviews += repo.breakdown.reviews;
        }
      }

      const total = totalCommits + totalPRs + totalIssues + totalReviews;

      if (total === 0) {
        return {
          commits: 0,
          pullRequests: 0,
          issues: 0,
          codeReview: 0,
        };
      }

      return {
        commits: Math.round((totalCommits / total) * 100),
        pullRequests: Math.round((totalPRs / total) * 100),
        issues: Math.round((totalIssues / total) * 100),
        codeReview: Math.round((totalReviews / total) * 100),
      };
    }

    // Otherwise show overall GitHub stats
    if (!githubStats) {
      return {
        commits: 0,
        pullRequests: 0,
        issues: 0,
        codeReview: 0,
      };
    }

    const total =
      githubStats.totalCommits +
      githubStats.totalPRs +
      githubStats.totalIssues +
      githubStats.totalReviews;

    if (total === 0) {
      return {
        commits: 0,
        pullRequests: 0,
        issues: 0,
        codeReview: 0,
      };
    }

    return {
      commits: Math.round((githubStats.totalCommits / total) * 100),
      pullRequests: Math.round((githubStats.totalPRs / total) * 100),
      issues: Math.round((githubStats.totalIssues / total) * 100),
      codeReview: Math.round((githubStats.totalReviews / total) * 100),
    };
  };

  const activityData = calculateActivityData();

  // Show empty state if no GitHub stats and no org selected
  const hasData =
    selectedOrg ||
    (githubStats &&
      (githubStats.totalCommits > 0 ||
        githubStats.totalPRs > 0 ||
        githubStats.totalIssues > 0 ||
        githubStats.totalReviews > 0));

  // Calculate radar chart points
  const centerX = 140;
  const centerY = 140;
  const maxRadius = 80;

  const calculatePoint = (percentage: number, angle: number) => {
    const radius = (percentage / 100) * maxRadius;
    const x = centerX + radius * Math.cos((angle * Math.PI) / 180);
    const y = centerY + radius * Math.sin((angle * Math.PI) / 180);
    return { x, y, radius };
  };

  // Define the four axes (starting from top, going clockwise)
  const axes = [
    { label: "Code review", value: activityData.codeReview, angle: -90 },
    { label: "Issues", value: activityData.issues, angle: 0 },
    { label: "Pull requests", value: activityData.pullRequests, angle: 90 },
    { label: "Commits", value: activityData.commits, angle: 180 },
  ];

  // Calculate points for the polygon
  const points = axes.map((axis) => calculatePoint(axis.value, axis.angle));
  const polygonPoints = points.map((p) => `${p.x},${p.y}`).join(" ");

  // Calculate label positions (closer to axis ends)
  const labelRadius = maxRadius + 30;
  const labelPositions = axes.map((axis) => {
    const x = centerX + labelRadius * Math.cos((axis.angle * Math.PI) / 180);
    const y = centerY + labelRadius * Math.sin((axis.angle * Math.PI) / 180);
    return { x, y, label: axis.label, value: axis.value };
  });

  return (
    <Card className="bg-[rgb(25,25,28)] border border-border rounded-md w-fit relative">
      <CardContent className="p-3">
        {/* Info Icon */}
        <div
          className="absolute top-2 right-2 text-muted-foreground/70 hover:text-foreground cursor-help transition-colors z-10"
          onMouseEnter={() => setShowInfoTooltip(true)}
          onMouseLeave={() => setShowInfoTooltip(false)}
        >
          <InfoCircledIcon className="w-4 h-4" />
        </div>

        {/* Info Tooltip */}
        {showInfoTooltip && (
          <div className="absolute top-8 right-2 z-50 w-72 px-3 py-2 text-xs text-white bg-black rounded-md shadow-lg pointer-events-none">
            Comprehensive view of GitHub activity showing the distribution of
            contribution types (commits, pull requests, issues, and code
            reviews). The right panel displays open source organizations the
            user has contributed to. Click any organization to see detailed
            repository-level contributions with direct links to commits and pull
            requests.
            <div className="mt-2 pt-2 border-t border-gray-600 text-gray-300">
              Note: Minor variations in stats may occur due to GitHub API
              limitations, but these are typically negligible.
            </div>
          </div>
        )}

        <div className="flex gap-4">
          {/* Left side: Radar chart */}
          <div className="flex-shrink-0">
            <h3 className="text-sm font-medium text-gray-200 mb-1.5">
              {selectedOrg
                ? `Activity in ${selectedOrg.name}`
                : "Activity overview"}
            </h3>
            {!hasData ? (
              <div className="flex items-center justify-center h-[280px] w-[280px]">
                <p className="text-gray-400 text-sm">
                  No GitHub activity data available
                </p>
              </div>
            ) : (
              <div className="flex items-center justify-center">
                <svg
                  width="280"
                  height="280"
                  viewBox="0 0 280 280"
                  className="drop-shadow-lg"
                >
                  {/* Axis lines - GREEN */}
                  {axes.map((axis, index) => {
                    const point = calculatePoint(100, axis.angle);
                    return (
                      <line
                        key={index}
                        x1={centerX}
                        y1={centerY}
                        x2={point.x}
                        y2={point.y}
                        stroke="rgb(34, 197, 94)"
                        strokeWidth="2"
                      />
                    );
                  })}

                  {/* Data polygon */}
                  <polygon
                    points={polygonPoints}
                    fill="rgba(34, 197, 94, 0.35)"
                    stroke="none"
                    className="transition-all duration-300"
                  />

                  {/* Data points - WHITE CENTER WITH GREEN OUTLINE */}
                  {points.map((point, index) => {
                    const axis = axes[index];
                    if (!axis) return null;

                    return (
                      <g key={index}>
                        <circle
                          cx={point.x}
                          cy={point.y}
                          r="3"
                          fill="white"
                          stroke="rgb(34, 197, 94)"
                          strokeWidth="1.5"
                          className="cursor-pointer transition-all duration-200"
                          onMouseEnter={() => setHoveredPoint(axis.label)}
                          onMouseLeave={() => setHoveredPoint(null)}
                        />
                      </g>
                    );
                  })}

                  {/* Labels with percentages */}
                  {labelPositions.map((pos, index) => {
                    const isHovered = hoveredPoint === pos.label;
                    return (
                      <g key={index}>
                        <text
                          x={pos.x}
                          y={pos.y - 8}
                          textAnchor="middle"
                          className="text-xs fill-gray-400 dark:fill-gray-400 font-medium"
                        >
                          {pos.value}%
                        </text>
                        <text
                          x={pos.x}
                          y={pos.y + 8}
                          textAnchor="middle"
                          className={`text-xs font-medium transition-colors ${
                            isHovered
                              ? "fill-green-400"
                              : "fill-gray-300 dark:fill-gray-300"
                          }`}
                        >
                          {pos.label}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            )}
          </div>

          {/* Vertical divider */}
          <div className="w-px bg-border self-stretch my-4" />

          {/* Right side: Open source contributions */}
          <div className="flex-1 min-w-[240px] max-w-[260px] flex flex-col h-[280px]">
            {organizations && organizations.length > 0 ? (
              <>
                <h3 className="text-sm font-medium text-gray-200 mb-1.5 flex-shrink-0">
                  Open source contributions
                </h3>

                {/* Organization badges */}
                <div className="flex flex-wrap gap-1.5 mb-2 flex-shrink-0">
                  {organizations.map((org) => {
                    const isSelected = selectedOrg?.name === org.name;
                    return (
                      <button
                        key={org.name}
                        onClick={() => setSelectedOrg(isSelected ? null : org)}
                        className={`flex items-center gap-2 px-3 py-1.5 rounded-md border transition-all ${
                          isSelected
                            ? "border-green-500"
                            : "border-gray-700 hover:border-gray-600"
                        }`}
                      >
                        <Image
                          src={org.avatarUrl}
                          alt={org.name}
                          width={18}
                          height={18}
                          className="rounded-md"
                        />
                        <span className="text-sm text-gray-200">
                          @{org.name}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Repository list when org selected - scrollable */}
                {selectedOrg && (
                  <div className="flex-1 overflow-y-auto">
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <Image
                        src={selectedOrg.avatarUrl}
                        alt={selectedOrg.name}
                        width={16}
                        height={16}
                        className="rounded-md"
                      />
                      <h4 className="text-xs font-medium text-gray-300">
                        Activity in {selectedOrg.name}
                      </h4>
                    </div>

                    <div className="space-y-1">
                      <p className="text-xs text-gray-400">
                        {selectedOrg.totalContributions} contributions across{" "}
                        {selectedOrg.repositories.length} repositories
                      </p>

                      {/* Repository list */}
                      <div className="space-y-0.5">
                        {selectedOrg.repositories.map((repo) => {
                          // Construct GitHub commits URL with author filter
                          const repoUrl = githubUsername
                            ? `${repo.url}/commits/main/?author=${githubUsername}`
                            : repo.url;

                          return (
                            <a
                              key={repo.name}
                              href={repoUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center justify-between px-1.5 py-1 rounded hover:bg-gray-800/50 transition-colors group"
                            >
                              <div className="flex items-center gap-1 min-w-0">
                                <StackIcon className="w-3 h-3 text-gray-400 flex-shrink-0" />
                                <span className="text-xs text-blue-400 group-hover:text-blue-300 truncate">
                                  {repo.name}
                                </span>
                              </div>
                              <span className="text-xs text-gray-500 ml-1.5 flex-shrink-0">
                                {repo.contributions}
                              </span>
                            </a>
                          );
                        })}
                      </div>

                      {/* Divider */}
                      <div className="border-t border-border my-1.5" />

                      {/* Pull Requests Section */}
                      <div>
                        <div className="flex items-center gap-1.5 mb-1">
                          <GitPullRequestIcon className="w-3.5 h-3.5 text-gray-400" />
                          <h5 className="text-xs font-medium text-gray-300">
                            Pull requests in {selectedOrg.name}
                          </h5>
                        </div>
                        <div className="space-y-0.5">
                          {selectedOrg.repositories.map((repo) => {
                            // Construct GitHub PRs URL with author filter
                            const prUrl = githubUsername
                              ? `${repo.url}/pulls?q=is%3Apr+author%3A${githubUsername}+is%3Aclosed`
                              : `${repo.url}/pulls`;

                            // Get PR count from breakdown
                            const prCount = repo.breakdown?.prs || 0;

                            return (
                              <a
                                key={`pr-${repo.name}`}
                                href={prUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center justify-between px-1.5 py-1 rounded hover:bg-gray-800/50 transition-colors group"
                              >
                                <div className="flex items-center gap-1 min-w-0">
                                  <StackIcon className="w-3 h-3 text-gray-400 flex-shrink-0" />
                                  <span className="text-xs text-blue-400 group-hover:text-blue-300 truncate">
                                    {repo.name}
                                  </span>
                                </div>
                                <span className="text-xs text-gray-500 ml-1.5 flex-shrink-0">
                                  {prCount}
                                </span>
                              </a>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </>
            ) : (
              /* Empty state */
              <div className="flex items-center justify-center h-full">
                <p className="text-gray-400 text-sm text-center">
                  No open source contributions yet
                </p>
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
