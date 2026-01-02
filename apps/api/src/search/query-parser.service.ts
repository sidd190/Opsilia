import { Injectable } from "@nestjs/common";

export interface ParsedQuery {
  baseQuery: string; // The search text (without qualifiers)
  filters: {
    type?: "profile" | "project" | "all";
    username?: string; // For profile:username queries
    projectName?: string; // For project:name queries
    projectId?: string; // For project:id queries
  };
}

@Injectable()
export class QueryParserService {
  /**
   * Parse search query to extract qualifiers and base query
   * Supports:
   * - profile:username - Direct profile lookup by Opsilia username
   * - project:name - Project search by name
   * - project:id - Project search by ID
   * - Normal text - Matches both profiles (name/username) and projects (name)
   */
  parse(query: string): ParsedQuery {
    if (!query || typeof query !== "string") {
      return {
        baseQuery: "",
        filters: { type: "all" },
      };
    }

    const trimmedQuery = query.trim();

    // Check for profile:username syntax
    const profileMatch = trimmedQuery.match(/^profile:(\S+)$/i);
    if (profileMatch) {
      return {
        baseQuery: "",
        filters: {
          type: "profile",
          username: profileMatch[1].trim(),
        },
      };
    }

    // Check for project:id syntax (MUST come before project:name to avoid regex precedence issue)
    const projectIdMatch = trimmedQuery.match(/^project:id:(\S+)$/i);
    if (projectIdMatch) {
      return {
        baseQuery: "",
        filters: {
          type: "project",
          projectId: projectIdMatch[1].trim(),
        },
      };
    }

    // Check for project:name syntax
    const projectNameMatch = trimmedQuery.match(/^project:(\S+)$/i);
    if (projectNameMatch) {
      return {
        baseQuery: "",
        filters: {
          type: "project",
          projectName: projectNameMatch[1].trim(),
        },
      };
    }

    // Normal text search - matches both profiles and projects
    return {
      baseQuery: trimmedQuery,
      filters: {
        type: "all",
      },
    };
  }

  /**
   * Check if query is a direct lookup (profile:username, project:name, project:id)
   */
  isDirectLookup(query: string): boolean {
    const parsed = this.parse(query);
    return (
      (parsed.filters.type === "profile" && !!parsed.filters.username) ||
      (parsed.filters.type === "project" &&
        (!!parsed.filters.projectName || !!parsed.filters.projectId))
    );
  }
}
