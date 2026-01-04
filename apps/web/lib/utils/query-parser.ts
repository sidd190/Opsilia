/**
 * Frontend query parser for search queries
 * Matches the backend QueryParserService functionality
 */

export interface ParsedQuery {
  baseQuery: string; // The search text (without qualifiers)
  filters: {
    type?: "profile" | "project" | "all";
    username?: string; // For profile:username queries
    projectUsername?: string; // For project:username/project-name queries
    projectName?: string; // For project:username/project-name queries
  };
  displayHint?: string; // User-friendly hint text
  isDirectLookup?: boolean; // Whether this is a direct lookup query
}

/**
 * Parse search query to extract qualifiers and base query
 * Supports:
 * - profile:username - Direct profile lookup by Opsilia username
 * - project:username/project-name - Direct project lookup by username and project name
 * - Normal text - Matches both profiles (name/username) and projects (name)
 */
export function parseQuery(query: string): ParsedQuery {
  if (!query || typeof query !== "string") {
    return {
      baseQuery: "",
      filters: { type: "all" },
      displayHint: "Start typing to search...",
      isDirectLookup: false,
    };
  }

  const trimmedQuery = query.trim();

  // Check for profile:username syntax
  const profileMatch = trimmedQuery.match(/^profile:(\S+)$/i);
  if (profileMatch && profileMatch[1]) {
    return {
      baseQuery: "",
      filters: {
        type: "profile",
        username: profileMatch[1].trim(),
      },
      displayHint: `Searching for profile: ${profileMatch[1]}`,
      isDirectLookup: true,
    };
  }

  // Check for project:username/project-name syntax
  const projectUserMatch = trimmedQuery.match(/^project:([^/]+)\/(.+)$/i);
  if (projectUserMatch && projectUserMatch[1] && projectUserMatch[2]) {
    return {
      baseQuery: "",
      filters: {
        type: "project",
        projectUsername: projectUserMatch[1].trim(),
        projectName: projectUserMatch[2].trim(),
      },
      displayHint: `Searching for project: ${projectUserMatch[1]}/${projectUserMatch[2]}`,
      isDirectLookup: true,
    };
  }

  // Normal text search - matches both profiles and projects
  return {
    baseQuery: trimmedQuery,
    filters: {
      type: "all",
    },
    displayHint: trimmedQuery
      ? `Searching profiles and projects for: ${trimmedQuery}`
      : "Start typing to search...",
    isDirectLookup: false,
  };
}

/**
 * Check if query is a direct lookup (profile:username, project:username/project-name)
 */
export function isDirectLookup(query: string): boolean {
  return parseQuery(query).isDirectLookup ?? false;
}

/**
 * Get query syntax hints for placeholder text
 */
export function getQuerySyntaxHints(): string[] {
  return [
    "profile:username - Search for a specific profile",
    "project:username/project-name - Search for a project by username and name",
  ];
}

/**
 * Get placeholder text based on context
 */
export function getPlaceholderText(context?: "modal" | "page"): string {
  if (context === "modal") {
    return "Search Opsilia... (e.g., profile:username, project:username/name)";
  }
  return "Search Opsilia...";
}

/**
 * Format query for display with syntax highlighting
 */
export function formatQueryForDisplay(query: string): {
  parts: Array<{ text: string; type: "qualifier" | "value" | "text" }>;
} {
  const parsed = parseQuery(query);
  const parts: Array<{ text: string; type: "qualifier" | "value" | "text" }> =
    [];

  if (parsed.filters.type === "profile" && parsed.filters.username) {
    parts.push({ text: "profile:", type: "qualifier" });
    parts.push({ text: parsed.filters.username, type: "value" });
  } else if (
    parsed.filters.type === "project" &&
    parsed.filters.projectUsername &&
    parsed.filters.projectName
  ) {
    parts.push({ text: "project:", type: "qualifier" });
    parts.push({
      text: `${parsed.filters.projectUsername}/${parsed.filters.projectName}`,
      type: "value",
    });
  } else {
    parts.push({ text: parsed.baseQuery, type: "text" });
  }

  return { parts };
}
