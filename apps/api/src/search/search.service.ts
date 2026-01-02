import { Injectable, Logger, NotFoundException } from "@nestjs/common";
import { TypesenseService } from "../typesense/typesense.service";
import { QueryParserService, ParsedQuery } from "./query-parser.service";
import { PrismaService } from "../database/prisma.service";
import { RedisService } from "../redis/redis.service";

interface SearchResult {
  id: string;
  type: "profile" | "project";
  title: string;
  titleHighlighted?: string;
  description?: string;
  descriptionHighlighted?: string;
  readmeSnippet?: string;
  readmeSnippetHighlighted?: string;
  url: string;
  relevanceScore?: number; // Typesense text_match score for sorting
  highlights?: Array<{
    field: string;
    snippet: string;
    matched_tokens: string[];
  }>;
  metadata: {
    username?: string;
    usernameHighlighted?: string;
    avatar?: string;
    location?: string;
    hireabilityScore?: number;
    skills?: string[];
    title?: string;
    name?: string;
    nameHighlighted?: string;
    stars?: number;
    forks?: number;
    languages?: string[];
    userName?: string;
    repoUrl?: string;
    sourceType?: string;
    hasReadme?: boolean;
  };
}

interface SearchResponse {
  results: SearchResult[];
  total: number;
  page: number;
  per_page: number;
  total_pages: number;
  query_time_ms: number;
}

// Typesense document types
interface UserDocument {
  id: string;
  name?: string;
  username?: string;
  bio?: string;
  title?: string;
  location?: string;
  hireabilityScore?: number;
  skills?: string[];
  [key: string]: any;
}

interface ProjectDocument {
  id: string;
  name?: string;
  description?: string;
  readme?: string;
  userId: string;
  stars?: number;
  forks?: number;
  languages?: string[];
  repoUrl?: string;
  sourceType?: string;
  [key: string]: any;
}

@Injectable()
export class SearchService {
  private readonly logger = new Logger(SearchService.name);

  constructor(
    private readonly typesenseService: TypesenseService,
    private readonly queryParser: QueryParserService,
    private readonly prisma: PrismaService,
    private readonly redisService: RedisService,
  ) {}

  async searchAll(
    query: string,
    filters: { type?: string },
    page: number = 1,
    perPage: number = 20,
  ): Promise<SearchResponse> {
    const startTime = Date.now();
    const parsed = this.queryParser.parse(query);

    // Direct profile lookup
    if (parsed.filters.type === "profile" && parsed.filters.username) {
      const result = await this.directProfileLookup(parsed.filters.username);
      return {
        results: result ? [result] : [],
        total: result ? 1 : 0,
        page: 1,
        per_page: 1,
        total_pages: result ? 1 : 0,
        query_time_ms: Date.now() - startTime,
      };
    }

    // Direct project lookup by ID
    if (parsed.filters.type === "project" && parsed.filters.projectId) {
      const result = await this.directProjectLookup(parsed.filters.projectId);
      return {
        results: result ? [result] : [],
        total: result ? 1 : 0,
        page: 1,
        per_page: 1,
        total_pages: result ? 1 : 0,
        query_time_ms: Date.now() - startTime,
      };
    }

    // Direct project lookup by name (search projects only)
    if (parsed.filters.type === "project" && parsed.filters.projectName) {
      return this.searchProjects(parsed.filters.projectName, filters, page, perPage).then(
        (results) => ({
          ...results,
          total_pages: Math.ceil(results.total / perPage),
          query_time_ms: Date.now() - startTime,
        }),
      );
    }

    // Filter by type if specified
    const searchType = filters.type || parsed.filters.type || "all";

    // Multi-collection search
    const [profiles, projects] = await Promise.all([
      searchType === "all" || searchType === "profiles"
        ? this.searchProfiles(parsed.baseQuery, filters, page, perPage)
        : { results: [], total: 0, page, per_page: perPage, query_time_ms: 0 },
      searchType === "all" || searchType === "projects"
        ? this.searchProjects(parsed.baseQuery, filters, page, perPage)
        : { results: [], total: 0, page, per_page: perPage, query_time_ms: 0 },
    ]);

    this.logger.debug(
      `Search aggregation: profiles=${profiles.results.length}/${profiles.total}, projects=${projects.results.length}/${projects.total} for query "${query}"`,
    );

    const aggregated = this.aggregateResults(profiles, projects, page, perPage);

    return {
      ...aggregated,
      query_time_ms: Date.now() - startTime,
    };
  }

  async searchProfiles(
    query: string,
    filters: any,
    page: number = 1,
    perPage: number = 20,
  ): Promise<{
    results: SearchResult[];
    total: number;
    page: number;
    per_page: number;
    query_time_ms: number;
  }> {
    const startTime = Date.now();
    if (!query || query.trim() === "") {
      return {
        results: [],
        total: 0,
        page,
        per_page: perPage,
        query_time_ms: Date.now() - startTime,
      };
    }

    const typesenseClient = this.typesenseService.getClient();

    try {
      const searchParams: any = {
        q: query,
        query_by: "name,username,bio,title,skills",
        query_by_weights: "4,4,2,2,1", // name=4, username=4 (equal weight), bio=2, title=2, skills=1
        filter_by: "username:!=null", // CRITICAL: Only search users with username set
        highlight_fields: "name,username,bio,title",
        highlight_affix_num_tokens: 4,
        highlight_full_fields: "name,username",
        per_page: perPage,
        page: page,
        sort_by: "_text_match:desc", // Sort by relevance
      };

      const searchResults = await typesenseClient
        .collections("users")
        .documents()
        .search(searchParams);

      const results: SearchResult[] = [];

      for (const hit of searchResults.hits || []) {
        const doc = hit.document as UserDocument;
        const highlights = hit.highlights || [];

        // Double-check username exists (safety check)
        if (!doc.username) {
          continue;
        }

        // Extract highlighted fields (preserve original values)
        const nameOriginal = doc.name || "";
        const usernameOriginal = doc.username || "";
        const bioOriginal = doc.bio || "";
        const titleOriginal = doc.title || "";

        // Extract highlighted versions (Typesense returns HTML with <mark> tags)
        const nameHighlighted = this.extractHighlight(highlights, "name") || nameOriginal;
        const usernameHighlighted = this.extractHighlight(highlights, "username") || usernameOriginal;
        const bioHighlighted = this.extractHighlight(highlights, "bio") || bioOriginal;
        const titleHighlighted = this.extractHighlight(highlights, "title") || titleOriginal;

        // Determine title (use name if available, otherwise username)
        const title = nameOriginal || usernameOriginal;
        const titleHighlightedValue = nameHighlighted || usernameHighlighted;

        // Extract relevance score from Typesense hit
        const textMatch = (hit as any).text_match || 0;
        const textMatchInfo = (hit as any).text_match_info || null;
        const relevanceScore = textMatchInfo?.best_field_score || textMatch || 0;

        results.push({
          id: doc.id,
          type: "profile",
          title: title,
          titleHighlighted: titleHighlightedValue, // Highlighted version
          description: bioOriginal || undefined,
          descriptionHighlighted: bioHighlighted || undefined,
          url: `/${doc.username}`,
          relevanceScore, // Preserve Typesense relevance score for aggregation
          highlights: highlights.map((h: any) => ({
            field: h.field,
            snippet: h.snippet,
            matched_tokens: h.matched_tokens || [],
          })),
          metadata: {
            username: usernameOriginal, // Original value
            usernameHighlighted: usernameHighlighted, // Highlighted version
            avatar: undefined, // Will be fetched from DB if needed
            location: doc.location || undefined,
            hireabilityScore: doc.hireabilityScore || undefined,
            skills: doc.skills || [],
            title: titleOriginal, // Original value
          },
        });
      }

      return {
        results,
        total: searchResults.found || 0,
        page,
        per_page: perPage,
        query_time_ms: Date.now() - startTime,
      };
    } catch (error) {
      this.logger.error(`Failed to search profiles: ${error}`, error);
      return {
        results: [],
        total: 0,
        page,
        per_page: perPage,
        query_time_ms: Date.now() - startTime,
      };
    }
  }

  async searchProjects(
    query: string,
    filters: any,
    page: number = 1,
    perPage: number = 20,
  ): Promise<{
    results: SearchResult[];
    total: number;
    page: number;
    per_page: number;
    query_time_ms: number;
  }> {
    const startTime = Date.now();
    if (!query || query.trim() === "") {
      return {
        results: [],
        total: 0,
        page,
        per_page: perPage,
        query_time_ms: Date.now() - startTime,
      };
    }

    const typesenseClient = this.typesenseService.getClient();

    try {
      const searchParams: any = {
        q: query,
        query_by: "name,description,readme,userName",
        query_by_weights: "4,2,1,3", // name=4, description=2, readme=1, userName=3
        highlight_fields: "name,description,readme", // CRITICAL: README for discoverability
        highlight_affix_num_tokens: 4, // Context tokens around highlights
        highlight_full_fields: "name", // Always highlight full project name
        per_page: perPage,
        page: page,
        sort_by: "_text_match:desc", // Sort by relevance
      };

      const searchResults = await typesenseClient
        .collections("projects")
        .documents()
        .search(searchParams);

      this.logger.debug(
        `Typesense projects search: found ${searchResults.found || 0} results for query "${query}"`,
      );

      const results: SearchResult[] = [];

      this.logger.debug(
        `Processing ${searchResults.hits?.length || 0} project hits from Typesense`,
      );

      for (const hit of searchResults.hits || []) {
        const doc = hit.document as ProjectDocument;
        const highlights = hit.highlights || [];

        // Extract highlighted fields (preserve original values)
        const nameOriginal = doc.name || "";
        const descriptionOriginal = doc.description || "";
        const readmeOriginal = doc.readme || "";

        // Extract highlighted versions (Typesense returns HTML with <mark> tags)
        const nameHighlighted = this.extractHighlight(highlights, "name") || nameOriginal;
        const descriptionHighlighted =
          this.extractHighlight(highlights, "description") || descriptionOriginal;
        const readmeHighlighted = this.extractHighlight(highlights, "readme") || "";

        // Get username from database for navigation URL
        const user = await this.prisma.user.findUnique({
          where: { id: doc.userId },
          select: { username: true },
        });

        if (!user || !user.username) {
          this.logger.debug(
            `Skipping project ${doc.id} (${nameOriginal}) - user ${doc.userId} has no username`,
          );
          continue; // Skip projects from users without username
        }

        this.logger.debug(
          `Processing project ${doc.id} (${nameOriginal}) for user ${user.username}`,
        );

        // Process README snippet if README matches search OR if project has README and matches
        let readmeSnippet: string | undefined;
        let readmeSnippetHighlighted: string | undefined;
        if (readmeHighlighted) {
          // README matched - extract and format snippet with highlights
          const snippet = this.extractReadmeSnippet(readmeHighlighted, 200);
          readmeSnippet = this.stripHtmlTags(snippet); // Plain text version
          readmeSnippetHighlighted = snippet; // HTML version with highlights
        } else if (readmeOriginal && readmeOriginal.length > 0) {
          // Project has README but it didn't match - show snippet without highlights
          const snippet = this.extractReadmeSnippet(readmeOriginal, 200);
          readmeSnippet = this.stripHtmlTags(snippet); // Plain text version
          readmeSnippetHighlighted = undefined; // No highlights since README didn't match
        }

        // Extract relevance score from Typesense hit
        const textMatch = (hit as any).text_match || 0;
        const textMatchInfo = (hit as any).text_match_info || null;
        const relevanceScore = textMatchInfo?.best_field_score || textMatch || 0;

        results.push({
          id: doc.id,
          type: "project",
          title: nameOriginal, // Original project name
          titleHighlighted: nameHighlighted, // Highlighted version
          description: descriptionOriginal || undefined, // Original description
          descriptionHighlighted: descriptionHighlighted || undefined, // Highlighted version
          readmeSnippet: readmeSnippet, // Plain text README snippet (when README matches)
          readmeSnippetHighlighted: readmeSnippetHighlighted, // HTML README snippet with highlights
          url: `/${user.username}/projects/${doc.id}`,
          relevanceScore, // Preserve Typesense relevance score for aggregation
          highlights: highlights.map((h: any) => ({
            field: h.field,
            snippet: h.snippet,
            matched_tokens: h.matched_tokens || [],
          })),
          metadata: {
            name: nameOriginal, // Original project name
            nameHighlighted: nameHighlighted, // Highlighted project name
            stars: doc.stars || 0,
            forks: doc.forks || 0,
            languages: doc.languages || [],
            userName: user.username,
            repoUrl: doc.repoUrl || undefined,
            sourceType: doc.sourceType || undefined,
            hasReadme: !!readmeOriginal,
          },
        });
      }

      return {
        results,
        total: searchResults.found || 0,
        page,
        per_page: perPage,
        query_time_ms: Date.now() - startTime,
      };
    } catch (error) {
      this.logger.error(`Failed to search projects: ${error}`, error);
      return {
        results: [],
        total: 0,
        page,
        per_page: perPage,
        query_time_ms: Date.now() - startTime,
      };
    }
  }

  private async directProfileLookup(username: string): Promise<SearchResult | null> {
    try {
      const user = await this.prisma.user.findUnique({
        where: { username: username.toLowerCase() },
        select: {
          id: true,
          username: true,
          name: true,
          bio: true,
          location: true,
          avatar: true,
          developerProfile: {
            select: {
              title: true,
              skills: true,
              hireabilityScore: true,
            },
          },
        },
      });

      if (!user || !user.username) {
        return null;
      }

      return {
        id: user.id,
        type: "profile",
        title: user.name || user.username,
        description: user.bio || undefined,
        url: `/${user.username}`,
        metadata: {
          username: user.username,
          avatar: user.avatar || undefined,
          location: user.location || undefined,
          hireabilityScore: user.developerProfile?.hireabilityScore || undefined,
          skills: user.developerProfile?.skills || [],
          title: user.developerProfile?.title || undefined,
        },
      };
    } catch (error) {
      this.logger.error(`Failed to lookup profile: ${error}`, error);
      return null;
    }
  }

  private async directProjectLookup(projectId: string): Promise<SearchResult | null> {
    try {
      const project = await this.prisma.project.findUnique({
        where: { id: projectId },
        select: {
          id: true,
          name: true,
          description: true,
          readme: true,
          stars: true,
          forks: true,
          languages: true,
          repoUrl: true,
          sourceType: true,
          userId: true,
          user: {
            select: {
              username: true,
            },
          },
        },
      });

      if (!project || !project.user?.username) {
        return null;
      }

      return {
        id: project.id,
        type: "project",
        title: project.name,
        description: project.description || undefined,
        url: `/${project.user.username}/projects/${project.id}`,
        metadata: {
          name: project.name,
          stars: project.stars || 0,
          forks: project.forks || 0,
          languages: project.languages || [],
          userName: project.user.username,
          repoUrl: project.repoUrl || undefined,
          sourceType: project.sourceType || undefined,
          hasReadme: !!project.readme,
        },
      };
    } catch (error) {
      this.logger.error(`Failed to lookup project: ${error}`, error);
      return null;
    }
  }

  /**
   * Aggregate results from multiple collections (profiles and projects)
   * - Sorts by relevance score (Typesense text_match)
   * - Handles empty results gracefully
   * - Calculates total count across all types
   * - Results are interleaved by relevance (not grouped by type)
   */
  private aggregateResults(
    profiles: { results: SearchResult[]; total: number },
    projects: { results: SearchResult[]; total: number },
    page: number,
    perPage: number,
  ): SearchResponse {
    // Handle empty results gracefully
    if (profiles.results.length === 0 && projects.results.length === 0) {
      return {
        results: [],
        total: 0,
        page,
        per_page: perPage,
        total_pages: 0,
        query_time_ms: 0,
      };
    }

    // Merge results from both collections
    const allResults: SearchResult[] = [...profiles.results, ...projects.results];

    this.logger.debug(
      `Aggregated ${allResults.length} total results (${profiles.results.length} profiles + ${projects.results.length} projects)`,
    );

    // Sort by relevance score (descending) - Typesense provides text_match scores
    // Results with higher relevance scores appear first
    allResults.sort((a, b) => {
      const scoreA = a.relevanceScore || 0;
      const scoreB = b.relevanceScore || 0;
      return scoreB - scoreA; // Descending order (highest relevance first)
    });

    // Calculate total count across profiles and projects
    const total = profiles.total + projects.total;
    const totalPages = Math.ceil(total / perPage);

    // Apply pagination to aggregated results
    // Note: Typesense already paginated each collection separately,
    // but we're re-aggregating here, so we need to handle pagination at this level
    // For now, we return all aggregated results (pagination is handled per collection)
    // In a future enhancement, we could implement cross-collection pagination

    // Apply pagination to merged results
    const startIndex = (page - 1) * perPage;
    const endIndex = startIndex + perPage;
    const paginatedResults = allResults.slice(startIndex, endIndex);

    this.logger.debug(
      `Pagination: page ${page}, perPage ${perPage}, showing ${paginatedResults.length} of ${allResults.length} results`,
    );

    return {
      results: paginatedResults,
      total,
      page,
      per_page: perPage,
      total_pages: totalPages,
      query_time_ms: 0, // Will be set by caller
    };
  }

  /**
   * Extract highlighted snippet for a specific field
   * Typesense returns highlights with <mark> tags by default
   * Handles multiple highlight matches per field
   */
  private extractHighlight(highlights: any[], field: string): string | null {
    const fieldHighlights = highlights.filter((h: any) => h.field === field);
    if (fieldHighlights.length === 0) {
      return null;
    }

    // If multiple highlights for same field, combine them
    if (fieldHighlights.length > 1) {
      // Combine snippets, removing duplicates
      const snippets = fieldHighlights.map((h: any) => h.snippet).filter(Boolean);
      return snippets.join(" ... ");
    }

    // Single highlight
    return fieldHighlights[0]?.snippet || null;
  }

  /**
   * Extract and format README snippet from highlighted text
   * Preserves <mark> tags for highlighting
   */
  private extractReadmeSnippet(highlightedText: string, maxLength: number): string {
    if (!highlightedText) return "";

    // Remove HTML tags except <mark> tags (for highlighting)
    const cleaned = highlightedText.replace(/<(?!mark\b)[^>]*>/gi, "");

    if (cleaned.length <= maxLength) {
      return cleaned.trim();
    }

    // Find the first <mark> tag to preserve context
    const firstMarkIndex = cleaned.indexOf("<mark>");
    if (firstMarkIndex >= 0 && firstMarkIndex < maxLength) {
      // Start from beginning, include the highlighted section
      const snippet = cleaned.substring(0, maxLength);
      // Ensure we close any open <mark> tags
      const openMarks = (snippet.match(/<mark>/g) || []).length;
      const closeMarks = (snippet.match(/<\/mark>/g) || []).length;
      let result = snippet.trim();
      // Add closing tags if needed
      for (let i = 0; i < openMarks - closeMarks; i++) {
        result += "</mark>";
      }
      return result + "...";
    }

    // No mark tags found, simple truncation
    return cleaned.substring(0, maxLength).trim() + "...";
  }

  /**
   * Strip HTML tags from text (for plain text version)
   */
  private stripHtmlTags(html: string): string {
    return html.replace(/<[^>]*>/g, "").trim();
  }

  /**
   * Truncate text to max length (simple version)
   */
  private truncateSnippet(text: string, maxLength: number): string {
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength).trim() + "...";
  }


  /**
   * Invalidate all search cache entries
   * Called when profiles or projects are updated
   */
  async invalidateSearchCache(): Promise<number> {
    try {
      const pattern = "search:*";
      const deleted = await this.redisService.deleteByPattern(pattern);
      this.logger.debug(`Invalidated ${deleted} search cache entries`);
      return deleted;
    } catch (error) {
      this.logger.error(`Failed to invalidate search cache: ${error}`, error);
      return 0;
    }
  }

  /**
   * Invalidate search cache for a specific user (when profile is updated)
   * This invalidates all search results that might include this user
   */
  async invalidateUserSearchCache(userId: string): Promise<number> {
    try {
      // Invalidate all search cache entries (since user might appear in any search)
      // For more granular invalidation, we could track which queries include this user,
      // but that would require additional complexity. For now, invalidate all.
      return await this.invalidateSearchCache();
    } catch (error) {
      this.logger.error(
        `Failed to invalidate search cache for user ${userId}: ${error}`,
        error,
      );
      return 0;
    }
  }

  /**
   * Invalidate search cache for a specific project (when project is updated)
   * This invalidates all search results that might include this project
   */
  async invalidateProjectSearchCache(projectId: string): Promise<number> {
    try {
      // Invalidate all search cache entries (since project might appear in any search)
      // For more granular invalidation, we could track which queries include this project,
      // but that would require additional complexity. For now, invalidate all.
      return await this.invalidateSearchCache();
    } catch (error) {
      this.logger.error(
        `Failed to invalidate search cache for project ${projectId}: ${error}`,
        error,
      );
      return 0;
    }
  }
}
