"use client";

import { useState } from "react";
import { InfoCircledIcon, GitHubLogoIcon } from "@radix-ui/react-icons";

interface ContributionStatsProps {
  lifetimeContributions: number;
  totalActiveDays: number;
}

export function ContributionStats({
  lifetimeContributions,
  totalActiveDays,
}: ContributionStatsProps) {
  const [showLifetimeTooltip, setShowLifetimeTooltip] = useState(false);
  const [showActiveDaysTooltip, setShowActiveDaysTooltip] = useState(false);

  return (
    <div className="flex gap-4">
      {/* Lifetime Contributions Card */}
      <div className="bg-[rgb(25,25,28)] border border-border rounded-md p-3 w-[155px] h-[190px] flex flex-col items-center justify-center text-center relative">
        {/* GitHub Icon */}
        <div className="absolute top-2 left-2 text-muted-foreground/70">
          <GitHubLogoIcon className="w-4 h-4" />
        </div>

        {/* Info Button */}
        <div
          className="absolute top-2 right-2 text-muted-foreground/70 hover:text-foreground cursor-help transition-colors"
          onMouseEnter={() => setShowLifetimeTooltip(true)}
          onMouseLeave={() => setShowLifetimeTooltip(false)}
        >
          <InfoCircledIcon className="w-4 h-4" />
        </div>

        {/* Tooltip */}
        {showLifetimeTooltip && (
          <div className="absolute top-8 right-2 z-50 w-48 px-3 py-2 text-xs text-white bg-black rounded-md shadow-lg pointer-events-none">
            Total number of contributions made to GitHub repositories since
            account creation, including commits, pull requests, issues, and code
            reviews.
          </div>
        )}

        <div
          className="text-muted-foreground text-sm font-semibold mb-3"
          style={{ fontFamily: "Poppins, sans-serif" }}
        >
          All GitHub Contributions
        </div>
        <div
          className="text-foreground text-5xl font-extrabold"
          style={{ fontFamily: "system-ui, sans-serif" }}
        >
          {lifetimeContributions.toLocaleString()}
        </div>
      </div>

      {/* Total Active Days Card */}
      <div className="bg-[rgb(25,25,28)] border border-border rounded-md p-3 w-[155px] h-[190px] flex flex-col items-center justify-center text-center relative">
        {/* GitHub Icon */}
        <div className="absolute top-2 left-2 text-muted-foreground/70">
          <GitHubLogoIcon className="w-4 h-4" />
        </div>

        {/* Info Button */}
        <div
          className="absolute top-2 right-2 text-muted-foreground/70 hover:text-foreground cursor-help transition-colors"
          onMouseEnter={() => setShowActiveDaysTooltip(true)}
          onMouseLeave={() => setShowActiveDaysTooltip(false)}
        >
          <InfoCircledIcon className="w-4 h-4" />
        </div>

        {/* Tooltip */}
        {showActiveDaysTooltip && (
          <div className="absolute top-8 right-2 z-50 w-48 px-3 py-2 text-xs text-white bg-black rounded-md shadow-lg pointer-events-none">
            Total number of unique days with at least one contribution since
            account creation. Measures consistency and engagement over time.
          </div>
        )}

        <div
          className="text-muted-foreground text-sm font-semibold mb-3"
          style={{ fontFamily: "Poppins, sans-serif" }}
        >
          Total Days of Activity
        </div>
        <div
          className="text-foreground text-5xl font-extrabold"
          style={{ fontFamily: "system-ui, sans-serif" }}
        >
          {totalActiveDays.toLocaleString()}
        </div>
      </div>
    </div>
  );
}
