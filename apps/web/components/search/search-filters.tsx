"use client";

interface SearchFiltersProps {
  query: string;
  type?: "profiles" | "projects";
  totalProfiles?: number;
  totalProjects?: number;
  totalAll?: number;
  onFilterChange: (updates: {
    type?: "profiles" | "projects" | null;
  }) => void;
}

export function SearchFilters({
  query,
  type,
  totalProfiles = 0,
  totalProjects = 0,
  totalAll = 0,
  onFilterChange,
}: SearchFiltersProps) {
  const handleTypeChange = (newType: "profiles" | "projects" | null) => {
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
        <h3 className="text-sm font-semibold text-foreground mb-3">Type</h3>
        <div className="space-y-1">
          <button
            onClick={() => handleTypeChange(null)}
            className={`w-full text-left px-3 py-2 rounded-md text-sm transition-colors ${
              !type
                ? "bg-muted text-foreground font-medium"
                : "text-muted-foreground hover:bg-muted/50"
            }`}
          >
            <div className="flex items-center justify-between">
              <span>All</span>
              {!type && totalAll > 0 && (
                <span className="text-xs text-muted-foreground">
                  {formatCount(totalAll)}
                </span>
              )}
            </div>
          </button>
          <button
            onClick={() => handleTypeChange("profiles")}
            className={`w-full text-left px-3 py-2 rounded-md text-sm transition-colors ${
              type === "profiles"
                ? "bg-muted text-foreground font-medium"
                : "text-muted-foreground hover:bg-muted/50"
            }`}
          >
            <div className="flex items-center justify-between">
              <span>Profiles</span>
              {type === "profiles" && totalProfiles > 0 && (
                <span className="text-xs text-muted-foreground">
                  {formatCount(totalProfiles)}
                </span>
              )}
            </div>
          </button>
          <button
            onClick={() => handleTypeChange("projects")}
            className={`w-full text-left px-3 py-2 rounded-md text-sm transition-colors ${
              type === "projects"
                ? "bg-muted text-foreground font-medium"
                : "text-muted-foreground hover:bg-muted/50"
            }`}
          >
            <div className="flex items-center justify-between">
              <span>Projects</span>
              {type === "projects" && totalProjects > 0 && (
                <span className="text-xs text-muted-foreground">
                  {formatCount(totalProjects)}
                </span>
              )}
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}

