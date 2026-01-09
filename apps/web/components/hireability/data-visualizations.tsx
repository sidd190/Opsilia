"use client";

import { useMemo } from "react";

interface ScoreDonutProps {
  value: number;
  max?: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  label?: string;
}

export function ScoreDonut({
  value,
  max = 100,
  size = 80,
  strokeWidth = 8,
  color = "#22c55e",
  label,
}: ScoreDonutProps) {
  const percentage = Math.min(100, Math.max(0, (value / max) * 100));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (percentage / 100) * circumference;

  return (
    <div className="relative inline-flex flex-col items-center">
      <div className="relative">
        <svg width={size} height={size} className="transform -rotate-90">
          {/* Track circle */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="rgba(148, 163, 184, 0.15)"
            strokeWidth={strokeWidth}
            fill="transparent"
          />
          {/* Progress circle */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={color}
            strokeWidth={strokeWidth}
            fill="transparent"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            className="transition-all duration-1000 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-lg font-bold" style={{ color }}>
            {Math.round(value)}
          </span>
        </div>
      </div>
      {label && (
        <span className="text-xs mt-2 text-muted-foreground">{label}</span>
      )}
    </div>
  );
}

interface ScoreBarProps {
  value: number;
  max?: number;
  color?: string;
  label: string;
  height?: number;
}

export function ScoreBar({
  value,
  max = 100,
  color = "#22c55e",
  label,
  height = 12,
}: ScoreBarProps) {
  const percentage = Math.min(100, Math.max(0, (value / max) * 100));

  return (
    <div className="space-y-1">
      <div className="flex justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className="font-bold" style={{ color }}>
          {Math.round(value)}
        </span>
      </div>
      <div
        className="relative rounded-full overflow-hidden"
        style={{
          height: `${height}px`,
          backgroundColor: "rgba(148, 163, 184, 0.15)",
        }}
      >
        <div
          className="h-full rounded-full transition-all duration-1000 ease-out"
          style={{
            width: `${percentage}%`,
            backgroundColor: color,
            boxShadow: `0 0 12px ${color}40`,
          }}
        />
      </div>
    </div>
  );
}

interface PercentileChartProps {
  value: number;
  max?: number;
  label: string;
  color?: string;
}

export function PercentileChart({
  value,
  max = 100,
  label,
  color = "#a855f7",
}: PercentileChartProps) {
  const percentage = Math.min(100, Math.max(0, value));

  return (
    <div className="relative">
      <div className="flex justify-between items-center mb-2">
        <span className="text-sm font-semibold">{label}</span>
        <span className="text-lg font-bold" style={{ color }}>
          {Math.round(percentage)}
          <span className="text-xs">th</span>
        </span>
      </div>
      <div className="relative h-3 rounded-full overflow-hidden bg-black/20">
        <div
          className="h-full rounded-full transition-all duration-1000 ease-out relative"
          style={{
            width: `${percentage}%`,
            background: `linear-gradient(90deg, ${color}, ${color}dd)`,
            boxShadow: `0 0 16px ${color}60`,
          }}
        >
          <div
            className="absolute inset-0"
            style={{
              background: `linear-gradient(90deg, transparent, rgba(255,255,255,0.3), transparent)`,
              animation: "shimmer 2s infinite",
            }}
          />
        </div>
      </div>
      <style jsx>{`
        @keyframes shimmer {
          0% {
            transform: translateX(-100%);
          }
          100% {
            transform: translateX(100%);
          }
        }
      `}</style>
    </div>
  );
}
