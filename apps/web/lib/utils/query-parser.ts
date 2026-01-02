/**
 * Frontend query parser for search queries
 * Matches the backend QueryParserService functionality
 */

export interface ParsedQuery {
  baseQuery: string; // The search text (without qualifiers)
  filters: {
    type?: "profile" | "project" | "all";
    username?: string; // For profile:username queries
    projectName?: string; // For project:name queries
    projectId?: string; // For project:id queries
  };
  displayHint?: string; // User-friendly hint text
  isDirectLookup?: boolean; // Whether this is a direct lookup query
}

/**
 * Parse search query to extract qualifiers and base query
 * Supports:
 * - profile:username - Direct profile lookup by Opsilia username
 * - project:name - Project search by name
 * - project:id:clx123abc - Project search by ID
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

  // Check for project:id:clx123abc syntax
  const projectIdMatch = trimmedQuery.match(/^project:id:(\S+)$/i);
  if (projectIdMatch && projectIdMatch[1]) {
    return {
      baseQuery: "",
      filters: {
        type: "project",
        projectId: projectIdMatch[1].trim(),
      },
      displayHint: `Searching for project with ID: ${projectIdMatch[1]}`,
      isDirectLookup: true,
    };
  }

  // Check for project:name syntax
  const projectNameMatch = trimmedQuery.match(/^project:(\S+)$/i);
  if (projectNameMatch && projectNameMatch[1]) {
    return {
      baseQuery: "",
      filters: {
        type: "project",
        projectName: projectNameMatch[1].trim(),
      },
      displayHint: `Searching for project: ${projectNameMatch[1]}`,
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
 * Check if query is a direct lookup (profile:username, project:name, project:id)
 */
export function isDirectLookup(query: string): boolean {
  const parsed = parseQuery(query);
  return parsed.isDirectLookup || false;
}

/**
 * Get query syntax hints for placeholder text
 */
export function getQuerySyntaxHints(): string[] {
  return [
    "profile:username - Search for a specific profile",
    "project:name - Search for a project by name",
    "project:id:clx123abc - Search for a project by ID",
  ];
}

/**
 * Get placeholder text based on context
 */
export function getPlaceholderText(context?: "modal" | "page"): string {
  if (context === "modal") {
    return "Search Opsilia... (e.g., profile:username, project:name)";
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
  } else if (parsed.filters.type === "project" && parsed.filters.projectId) {
    parts.push({ text: "project:id:", type: "qualifier" });
    parts.push({ text: parsed.filters.projectId, type: "value" });
  } else if (parsed.filters.type === "project" && parsed.filters.projectName) {
    parts.push({ text: "project:", type: "qualifier" });
    parts.push({ text: parsed.filters.projectName, type: "value" });
  } else {
    parts.push({ text: parsed.baseQuery, type: "text" });
  }

  return { parts };
}
