"use client";

import { Separator } from "@repo/ui";

interface SearchFiltersProps {
  query: string;
  type: "profiles" | "projects";
  totalProfiles?: number;
  totalProjects?: number;
  onFilterChange: (updates: { type: "profiles" | "projects" }) => void;
}

export function SearchFilters({
  query,
  type,
  totalProfiles = 0,
  totalProjects = 0,
  onFilterChange,
}: SearchFiltersProps) {
  const handleTypeChange = (newType: "profiles" | "projects") => {
    onFilterChange({ type: newType });
  };

  const formatCount = (count: number) => {
    if (count >= 1000) {
      return `${(count / 1000).toFixed(1)}k`;
    }
    return count.toLocaleString();
  };

  return (
    <div className="space-y-6">
      {/* Type Filter */}
      <div>
        <h3 className="text-sm font-semibold text-foreground mb-3">
          Filter By
        </h3>
        <div className="space-y-1">
          <button
            onClick={() => handleTypeChange("profiles")}
            className={`relative flex items-center space-x-2 sm:space-x-3 px-2 sm:px-3 py-2 sm:py-2.5 rounded-lg text-xs sm:text-sm font-medium transition-colors w-full ${
              type === "profiles"
                ? "bg-muted text-foreground"
                : "text-foreground hover:text-foreground hover:bg-muted"
            }`}
          >
            {/* Blue vertical bar indicator - exact match from sidebar */}
            {type === "profiles" && (
              <span
                aria-hidden="true"
                className="absolute left-0 top-1/2 -translate-y-1/2 h-7 w-1.5 rounded-full bg-[#2563eb]"
              />
            )}
            {/* Profile icon SVG */}
            <svg
              className="w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
              />
            </svg>
            <div className="flex items-center justify-between flex-1 min-w-0">
              <span className="truncate">Profiles</span>
              <span className="text-xs text-muted-foreground ml-2 flex-shrink-0">
                {formatCount(totalProfiles)}
              </span>
            </div>
          </button>
          <button
            onClick={() => handleTypeChange("projects")}
            className={`relative flex items-center space-x-2 sm:space-x-3 px-2 sm:px-3 py-2 sm:py-2.5 rounded-lg text-xs sm:text-sm font-medium transition-colors w-full ${
              type === "projects"
                ? "bg-muted text-foreground"
                : "text-foreground hover:text-foreground hover:bg-muted"
            }`}
          >
            {/* Blue vertical bar indicator - exact match from sidebar */}
            {type === "projects" && (
              <span
                aria-hidden="true"
                className="absolute left-0 top-1/2 -translate-y-1/2 h-7 w-1.5 rounded-full bg-[#2563eb]"
              />
            )}
            {/* Project icon SVG */}
            <svg
              className="w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
              />
            </svg>
            <div className="flex items-center justify-between flex-1 min-w-0">
              <span className="truncate">Projects</span>
              <span className="text-xs text-muted-foreground ml-2 flex-shrink-0">
                {formatCount(totalProjects)}
              </span>
            </div>
          </button>
        </div>
      </div>

      {/* Divider */}
      <Separator />

      {/* Query-based Search Explanation */}
      <div>
        <h3 className="text-sm font-semibold text-foreground mb-3">
          Advanced Search
        </h3>
        <div className="space-y-3 text-xs text-muted-foreground">
          <p className="leading-relaxed">
            Use query qualifiers to perform targeted searches and navigate
            directly to specific profiles or projects.
          </p>
          <div className="space-y-2.5">
            <div className="flex flex-col gap-1">
              <code className="text-[#00AA00] font-mono text-xs bg-muted/50 px-2 py-1 rounded border border-border/50">
                profile:username
              </code>
              <span className="text-xs text-muted-foreground">
                Navigate directly to a user profile
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <code className="text-[#00AA00] font-mono text-xs bg-muted/50 px-2 py-1 rounded border border-border/50">
                project:username/project-name
              </code>
              <span className="text-xs text-muted-foreground">
                Navigate directly to a specific project
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
