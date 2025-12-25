"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@repo/ui";

interface HireabilityScoreProps {
  score: number;
  areasToImprove?: string[];
}

export function HireabilityScore({
  score,
  areasToImprove = [],
}: HireabilityScoreProps) {
  // Calculate the stroke-dasharray for the circular progress
  const radius = 45;
  const circumference = 2 * Math.PI * radius;
  const strokeDasharray = circumference;
  const strokeDashoffset = circumference - (score / 100) * circumference;

  // Determine color based on score
  const getScoreColor = (score: number) => {
    if (score >= 80) return "#10b981"; // emerald-500
    if (score >= 60) return "#f59e0b"; // amber-500
    return "#ef4444"; // red-500
  };

  const scoreColor = getScoreColor(score);

  return (
    <Card className="bg-card border-border">
      <CardHeader>
        <CardTitle className="text-foreground text-lg font-semibold">
          Current Hireability
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col items-center space-y-3 lg:space-y-4 p-4 lg:p-6">
        <div className="relative w-24 h-24 lg:w-32 lg:h-32">
          <svg
            className="w-24 h-24 lg:w-32 lg:h-32 transform -rotate-90"
            viewBox="0 0 100 100"
          >
            <circle
              cx="50"
              cy="50"
              r={radius}
              stroke="currentColor"
              strokeWidth="8"
              fill="transparent"
              className="text-muted"
            />

            <circle
              cx="50"
              cy="50"
              r={radius}
              stroke={scoreColor}
              strokeWidth="8"
              fill="transparent"
              strokeDasharray={strokeDasharray}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              className="transition-all duration-1000 ease-out"
            />
          </svg>

          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-2xl lg:text-3xl font-bold text-foreground">
              {score}
            </span>
          </div>
        </div>

        {areasToImprove.length > 0 && (
          <div className="w-full">
            <button className="text-[#00AA00] text-sm hover:text-[#00CC00] transition-colors">
              Areas to Improve?
            </button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
