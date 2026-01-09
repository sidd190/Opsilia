"use client";

import { Card, CardContent } from "@repo/ui";
import { Button } from "@repo/ui";
import { Play } from "lucide-react";
import { useHireabilityData } from "@/hooks/use-hireability-data";
import { useState } from "react";

interface StrengthsWeaknessesCardProps {
  title: string;
  onRunAnalysis?: () => void;
}

interface TooltipItemProps {
  label: string;
  fullText: string;
  value: string;
  color: string;
}

function TooltipItem({ label, fullText, value, color }: TooltipItemProps) {
  const [showTooltip, setShowTooltip] = useState(false);

  return (
    <div
      className="flex items-center justify-between group relative"
      onMouseEnter={() => setShowTooltip(true)}
      onMouseLeave={() => setShowTooltip(false)}
    >
      <span className="text-muted-foreground text-sm cursor-help">{label}</span>
      <span
        className="font-medium text-foreground text-xs px-2 py-1 rounded"
        style={{
          color: color,
          backgroundColor: `${color}20`,
        }}
      >
        {value}
      </span>

      {showTooltip && fullText !== label && (
        <div className="absolute left-0 top-full mt-2 z-50 bg-popover border border-border rounded-md shadow-lg p-2 max-w-xs">
          <p className="text-popover-foreground text-xs leading-relaxed">
            {fullText}
          </p>
        </div>
      )}
    </div>
  );
}

export function StrengthsWeaknessesCard({
  title,
  onRunAnalysis,
}: StrengthsWeaknessesCardProps) {
  const { analysis, status, isLoading, hasAnalysis, error } =
    useHireabilityData();

  // If analysis is available, use the real data
  if (
    (hasAnalysis && analysis) ||
    (analysis && analysis.strengths && analysis.weaknesses)
  ) {
    const items = [
      ...analysis.strengths.slice(0, 2).map((strength) => ({
        label:
          strength.length > 30 ? strength.substring(0, 30) + "..." : strength,
        fullText: strength,
        value: "Strength",
        color: "#10b981",
      })),
      ...analysis.weaknesses.slice(0, 2).map((weakness) => ({
        label:
          weakness.length > 30 ? weakness.substring(0, 30) + "..." : weakness,
        fullText: weakness,
        value: "Growth Area",
        color: "#8b5cf6",
      })),
    ];

    return (
      <Card className="bg-card border-border">
        <CardContent className="p-4 lg:p-6">
          <div className="flex items-center justify-between mb-3 lg:mb-4">
            <h3 className="text-foreground font-semibold text-base lg:text-lg">
              {title}
            </h3>
          </div>

          <div className="space-y-2 lg:space-y-3">
            {items.map((item, index) => (
              <TooltipItem
                key={index}
                label={item.label}
                fullText={item.fullText}
                value={item.value}
                color={item.color}
              />
            ))}
          </div>

          <div className="mt-4 text-xs text-muted-foreground text-center">
            Analysis completed • {analysis.confidence}% confidence
          </div>
        </CardContent>
      </Card>
    );
  }

  // If analysis is loading
  if (isLoading) {
    return (
      <Card className="bg-card border-border">
        <CardContent className="p-4 lg:p-6">
          <div className="flex items-center justify-between mb-3 lg:mb-4">
            <h3 className="text-foreground font-semibold text-base lg:text-lg">
              {title}
            </h3>
          </div>

          <div className="space-y-2 lg:space-y-3">
            {[1, 2, 3, 4].map((index) => (
              <div key={index} className="flex items-center justify-between">
                <div className="h-4 bg-muted rounded animate-pulse w-3/4"></div>
                <div className="h-6 bg-muted rounded animate-pulse w-16"></div>
              </div>
            ))}
          </div>

          <div className="mt-4 text-xs text-muted-foreground text-center">
            Analyzing your profile...
          </div>
        </CardContent>
      </Card>
    );
  }

  // If there's an error but it's a 404 (no analysis found), show the run analysis prompt
  // For other errors, show an error state
  if (error && !error.includes("404") && !error.includes("not found")) {
    return (
      <Card className="bg-card border-border">
        <CardContent className="p-4 lg:p-6">
          <div className="flex items-center justify-between mb-3 lg:mb-4">
            <h3 className="text-foreground font-semibold text-base lg:text-lg">
              {title}
            </h3>
          </div>

          <div className="text-center py-8">
            <div className="mb-4">
              <p className="text-red-400 text-sm mb-2">
                Error loading analysis data
              </p>
              <p className="text-muted-foreground text-xs">{error}</p>
            </div>

            {onRunAnalysis && (
              <Button
                onClick={onRunAnalysis}
                size="sm"
                className="bg-blue-600 hover:bg-blue-700 text-white"
              >
                <Play className="h-4 w-4 mr-2" />
                Try Again
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  // If no analysis is available, show prompt to run analysis
  return (
    <Card className="bg-card border-border">
      <CardContent className="p-4 lg:p-6">
        <div className="flex items-center justify-between mb-3 lg:mb-4">
          <h3 className="text-foreground font-semibold text-base lg:text-lg">
            {title}
          </h3>
        </div>

        <div className="text-center py-8">
          <div className="mb-4">
            <p className="text-muted-foreground text-sm mb-2">
              Please run an analysis to get your strengths and growth areas
            </p>
            <p className="text-muted-foreground text-xs">
              Our AI will analyze your GitHub and LeetCode activity
            </p>
          </div>

          {onRunAnalysis && (
            <Button
              onClick={onRunAnalysis}
              size="sm"
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              <Play className="h-4 w-4 mr-2" />
              Run Analysis
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
