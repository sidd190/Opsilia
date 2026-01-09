"use client";

import { useState } from "react";
import type { RadarAxis } from "./hireability-analysis";

interface InteractiveRadarChartProps {
  axes: RadarAxis[];
  max?: number;
  size?: number;
  className?: string;
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function polarToCartesian(cx: number, cy: number, r: number, angleRad: number) {
  return {
    x: cx + r * Math.cos(angleRad),
    y: cy + r * Math.sin(angleRad),
  };
}

export function InteractiveRadarChart({
  axes,
  max = 100,
  size = 280,
  className,
}: InteractiveRadarChartProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const safeAxes = (axes || []).slice(0, 8);
  const n = safeAxes.length;
  if (n < 3) return null;

  // Make it responsive - use a larger base size
  const actualSize = 700; // Increased base size for more space
  const padding = 150; // Increased padding significantly for text
  const cx = actualSize / 2;
  const cy = actualSize / 2;
  const radius = actualSize / 2 - padding;

  const angles = Array.from(
    { length: n },
    (_, i) => (Math.PI * 2 * i) / n - Math.PI / 2,
  );

  const valuePoints = safeAxes.map((a, i) => {
    // Use the actual value from the axis, not from a non-existent field
    const v = clamp(Number(a.value) || 0, 0, max);
    const r = radius * (v / max);
    return polarToCartesian(cx, cy, r, angles[i] || 0);
  });

  const polygonPoints = valuePoints
    .map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`)
    .join(" ");

  const ringCount = 5;
  const rings = Array.from(
    { length: ringCount },
    (_, i) => (i + 1) / ringCount,
  );

  const hoveredAxis = hoveredIndex !== null ? safeAxes[hoveredIndex] : null;

  return (
    <div className={`relative w-full ${className}`}>
      <svg
        width="100%"
        height="auto"
        viewBox={`0 0 ${actualSize} ${actualSize}`}
        className="block max-w-full h-auto"
        style={{ aspectRatio: "1 / 1" }}
      >
        <defs>
          <linearGradient
            id="radarFillNeumorph"
            x1="0%"
            y1="0%"
            x2="100%"
            y2="100%"
          >
            <stop offset="0%" stopColor="rgb(34 197 94 / 0.25)" />
            <stop offset="50%" stopColor="rgb(168 85 247 / 0.20)" />
            <stop offset="100%" stopColor="rgb(34 197 94 / 0.25)" />
          </linearGradient>
          <filter id="softGlow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur in="SourceAlpha" stdDeviation="4" result="blur" />
            <feOffset in="blur" dx="0" dy="2" result="offsetBlur" />
            <feComponentTransfer>
              <feFuncA type="linear" slope="0.3" />
            </feComponentTransfer>
            <feMerge>
              <feMergeNode />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter
            id="liquidGlass"
            x="-100%"
            y="-100%"
            width="300%"
            height="300%"
          >
            <feGaussianBlur in="SourceGraphic" stdDeviation="8" result="blur" />
            <feColorMatrix
              in="blur"
              mode="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 19 -9"
              result="glass"
            />
            <feComposite in="SourceGraphic" in2="glass" operator="atop" />
          </filter>
        </defs>

        {/* Rings */}
        {rings.map((t, idx) => {
          const ringPts = angles
            .map((ang) => polarToCartesian(cx, cy, radius * t, ang))
            .map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`)
            .join(" ");
          return (
            <polygon
              key={idx}
              points={ringPts}
              fill="none"
              stroke={
                idx === rings.length - 1
                  ? "rgb(34 197 94 / 0.4)"
                  : "rgb(148 163 184 / 0.15)"
              }
              strokeWidth={idx === rings.length - 1 ? "1.5" : "1"}
              className="transition-all duration-300"
            />
          );
        })}

        {/* Spokes */}
        {angles.map((ang, idx) => {
          const p = polarToCartesian(cx, cy, radius, ang);
          const isHovered = hoveredIndex === idx;
          return (
            <line
              key={idx}
              x1={cx}
              y1={cy}
              x2={p.x}
              y2={p.y}
              stroke={
                isHovered ? "rgb(168 85 247 / 0.6)" : "rgb(148 163 184 / 0.2)"
              }
              strokeWidth={isHovered ? "2" : "1"}
              className="transition-all duration-200"
            />
          );
        })}

        {/* Value polygon with glass effect */}
        <polygon
          points={polygonPoints}
          fill="url(#radarFillNeumorph)"
          stroke="rgb(34 197 94 / 0.7)"
          strokeWidth="2.5"
          filter="url(#liquidGlass)"
          className="transition-all duration-300"
          style={{
            filter:
              hoveredIndex !== null
                ? "url(#liquidGlass) brightness(1.1)"
                : "url(#liquidGlass)",
          }}
        />

        {/* Interactive hover areas */}
        {angles.map((ang, idx) => {
          const p = polarToCartesian(cx, cy, radius + 20, ang);
          const value = clamp(Number(safeAxes[idx]?.value) || 0, 0, max);
          const pointP = polarToCartesian(cx, cy, radius * (value / max), ang);

          return (
            <g key={`interactive-${idx}`}>
              {/* Hover zone */}
              <circle
                cx={pointP.x}
                cy={pointP.y}
                r="20"
                fill="transparent"
                onMouseEnter={() => setHoveredIndex(idx)}
                onMouseLeave={() => setHoveredIndex(null)}
                className="cursor-pointer"
              />
              {/* Value point */}
              <circle
                cx={pointP.x}
                cy={pointP.y}
                r={hoveredIndex === idx ? "6" : "4"}
                fill={
                  hoveredIndex === idx ? "rgb(168 85 247)" : "rgb(34 197 94)"
                }
                stroke="rgb(0 0 0 / 0.1)"
                strokeWidth="1.5"
                className="transition-all duration-200"
                filter="url(#softGlow)"
              />
            </g>
          );
        })}

        {/* Labels */}
        {safeAxes.map((a, i) => {
          const labelDistance = radius + 80; // Increased distance significantly for larger chart
          const p = polarToCartesian(cx, cy, labelDistance, angles[i] || 0);
          const value = clamp(Number(a.value) || 0, 0, max);
          const isHovered = hoveredIndex === i;

          // Adjust text anchor based on position to prevent cutoff
          let textAnchor: "start" | "middle" | "end" = "middle";
          if (p.x < cx - 70) textAnchor = "end";
          else if (p.x > cx + 70) textAnchor = "start";

          return (
            <g key={`label-${a.key}`}>
              <text
                x={p.x}
                y={p.y}
                textAnchor={textAnchor}
                dominantBaseline="middle"
                className={`font-semibold transition-all duration-200 ${
                  isHovered ? "fill-purple-400" : "fill-green-400/90"
                }`}
                style={{
                  fontSize: isHovered ? "18px" : "16px",
                }}
              >
                {a.label}
              </text>
              <text
                x={p.x}
                y={p.y + 22}
                textAnchor={textAnchor}
                dominantBaseline="middle"
                className={`font-bold transition-all duration-200 ${
                  isHovered ? "fill-purple-300" : "fill-green-300/80"
                }`}
                style={{
                  fontSize: isHovered ? "16px" : "14px",
                }}
              >
                {Math.round(value)}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Hover tooltip */}
      {hoveredAxis && hoveredIndex !== null && (
        <div
          className="absolute bg-black/90 backdrop-blur-lg border border-green-500/30 rounded-lg px-3 py-2 shadow-2xl z-10 pointer-events-none transition-all duration-200"
          style={{
            left: `${valuePoints[hoveredIndex]?.x || 0}px`,
            top: `${(valuePoints[hoveredIndex]?.y || 0) - 40}px`,
            transform: "translateX(-50%)",
          }}
        >
          <div className="text-xs font-bold text-green-400">
            {hoveredAxis.label}
          </div>
          <div className="text-sm font-bold text-purple-400">
            {Math.round(Number(hoveredAxis.value) || 0)}/100
          </div>
        </div>
      )}
    </div>
  );
}
