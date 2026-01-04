import { Injectable } from "@nestjs/common";

export interface ParsedQuery {
  baseQuery: string; // The search text (without qualifiers)
  filters: {
    type?: "profile" | "project" | "all";
    username?: string; // For profile:username queries
    projectUsername?: string; // For project:username/project-name queries
    projectName?: string; // For project:username/project-name queries
  };
}

@Injectable()
export class QueryParserService {
  /**
   * Parse search query to extract qualifiers and base query
   * Supports:
   * - profile:username - Direct profile lookup by Opsilia username
   * - project:username/project-name - Direct project lookup by username and project name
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

    // Check for project:username/project-name syntax
    const projectUserMatch = trimmedQuery.match(/^project:([^/]+)\/(.+)$/i);
    const projectUsername = projectUserMatch?.[1]?.trim();
    const projectName = projectUserMatch?.[2]?.trim();
    if (projectUsername && projectName) {
      return {
        baseQuery: "",
        filters: {
          type: "project",
          projectUsername,
          projectName,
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
   * Check if query is a direct lookup (profile:username, project:username/name)
   */
  isDirectLookup(query: string): boolean {
    const parsed = this.parse(query);
    return (
      (parsed.filters.type === "profile" && !!parsed.filters.username) ||
      (parsed.filters.type === "project" &&
        !!parsed.filters.projectUsername &&
        !!parsed.filters.projectName)
    );
  }
}
