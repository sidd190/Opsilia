import {
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from "@nestjs/common";
import { EventEmitter2, OnEvent } from "@nestjs/event-emitter";
import { TypesenseService } from "../typesense/typesense.service";
import { QueryParserService, ParsedQuery } from "./query-parser.service";
import { PrismaService } from "../database/prisma.service";
import { RedisService } from "../redis/redis.service";
import {
  ProjectCreatedEvent,
  ProjectUpdatedEvent,
  ProjectDeletedEvent,
} from "../projects/events/project.events";
import { ProjectStatus } from "@prisma/client";
import { sanitizeHighlightHtml } from "./utils/html-sanitizer";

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
    name?: string;
    nameHighlighted?: string;
    stars?: number;
    forks?: number;
    languages?: string[];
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
  avatar?: string;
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
  userAvatar?: string;
  stars?: number;
  forks?: number;
  languages?: string[];
  repoUrl?: string;
  sourceType?: string;
  [key: string]: any;
}

@Injectable()
export class SearchService implements OnModuleInit {
  private readonly logger = new Logger(SearchService.name);

  // Pagination limits to prevent excessive over-fetching
  // For cross-collection searches (searchAll), we need to over-fetch results from each
  // collection to ensure correct global ranking after merging. This scales linearly with
  // page number, so we implement two strategies:
  // 1. Pages 1-10: Exact ordering (fetch page * perPage items per collection)
  // 2. Pages 11-20: Approximate ordering (fetch fixed window, ranking may be approximate)
  private static readonly MAX_PAGE = 20; // Maximum page number allowed
  private static readonly APPROXIMATE_ORDERING_THRESHOLD = 10; // Use approximate ordering after this page

  constructor(
    private readonly typesenseService: TypesenseService,
    private readonly queryParser: QueryParserService,
    private readonly prisma: PrismaService,
    private readonly redisService: RedisService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  onModuleInit() {
    this.logger.log(
      "SearchService initialized and listening for project events",
    );
  }

  /**
   * Listen to project created events and invalidate search cache
   */
  @OnEvent("project.created")
  async handleProjectCreated(event: ProjectCreatedEvent) {
    this.logger.debug(
      `Project created event received: ${event.projectId} by user ${event.userId}`,
    );
    await this.invalidateProjectSearchCache(event.projectId).catch((error) => {
      this.logger.error(
        `Failed to invalidate search cache for new project ${event.projectId}: ${error.message}`,
      );
    });
  }

  /**
   * Listen to project updated events and invalidate search cache
   */
  @OnEvent("project.updated")
  async handleProjectUpdated(event: ProjectUpdatedEvent) {
    this.logger.debug(
      `Project updated event received: ${event.projectId} by user ${event.userId}`,
    );
    await this.invalidateProjectSearchCache(event.projectId).catch((error) => {
      this.logger.error(
        `Failed to invalidate search cache for project ${event.projectId}: ${error.message}`,
      );
    });
  }

  /**
   * Listen to project deleted events and invalidate search cache
   */
  @OnEvent("project.deleted")
  async handleProjectDeleted(event: ProjectDeletedEvent) {
    this.logger.debug(
      `Project deleted event received: ${event.projectId} by user ${event.userId}`,
    );
    await this.invalidateProjectSearchCache(event.projectId).catch((error) => {
      this.logger.error(
        `Failed to invalidate search cache for deleted project ${event.projectId}: ${error.message}`,
      );
    });
  }

  async searchAll(
    query: string,
    filters: { type?: string },
    page: number = 1,
    perPage: number = 20,
  ): Promise<SearchResponse> {
    const startTime = Date.now();
    const parsed = this.queryParser.parse(query);

    if (parsed.filters.type === "profile" && parsed.filters.username) {
      const result = await this.directProfileLookup(parsed.filters.username);
      return this.createDirectLookupResponse(result, startTime);
    }

    if (
      parsed.filters.type === "project" &&
      parsed.filters.projectUsername &&
      parsed.filters.projectName
    ) {
      const result = await this.directProjectLookupByUsernameAndName(
        parsed.filters.projectUsername,
        parsed.filters.projectName,
      );
      return this.createDirectLookupResponse(result, startTime);
    }

    // Enforce maximum page limit to prevent excessive over-fetching
    if (page > SearchService.MAX_PAGE) {
      this.logger.warn(
        `Page ${page} exceeds maximum allowed page ${SearchService.MAX_PAGE}. Returning empty results.`,
      );
      return {
        results: [],
        total: 0,
        page,
        per_page: perPage,
        total_pages: 0,
        query_time_ms: Date.now() - startTime,
      };
    }

    // Filter by type if specified
    const searchType = filters.type || parsed.filters.type || "all";

    // Over-fetch strategy:
    // - Pages 1-10: Fetch page * perPage items for exact global ranking
    // - Pages 11+: Use approximate ordering (fetch 2x perPage) for performance
    // This prevents fetching 1000+ items for deep pagination
    let overFetchPerPage: number;
    let useApproximateOrdering = false;

    if (page <= SearchService.APPROXIMATE_ORDERING_THRESHOLD) {
      // Exact ordering: fetch all items up to current page
      overFetchPerPage = page * perPage;
    } else {
      // Approximate ordering: fetch a larger window to approximate deep pagination
      // For pages 11-20, we fetch a fixed window (5x perPage) and return items
      // from that window. This trades perfect global ranking for performance.
      // Note: Results for pages 11-20 may not be perfectly ranked globally,
      // but will be approximately correct within the fetched window.
      useApproximateOrdering = true;
      // Fetch 5x perPage items to get a reasonable window for approximation
      // This limits over-fetching while still providing useful results
      overFetchPerPage = 5 * perPage;
      this.logger.debug(
        `Using approximate ordering for page ${page} (fetching ${overFetchPerPage} items per collection, ranking may be approximate)`,
      );
    }

    // Multi-collection search with over-fetching
    const [profiles, projects] = await Promise.all([
      searchType === "all" || searchType === "profiles"
        ? this.searchProfiles(parsed.baseQuery, filters, 1, overFetchPerPage)
        : {
            results: [],
            total: 0,
            page: 1,
            per_page: overFetchPerPage,
            query_time_ms: 0,
          },
      searchType === "all" || searchType === "projects"
        ? this.searchProjects(parsed.baseQuery, filters, 1, overFetchPerPage)
        : {
            results: [],
            total: 0,
            page: 1,
            per_page: overFetchPerPage,
            query_time_ms: 0,
          },
    ]);

    this.logger.debug(
      `Search aggregation: profiles=${profiles.results.length}/${profiles.total}, projects=${projects.results.length}/${projects.total} for query "${query}" (over-fetched ${overFetchPerPage} per collection for page ${page})`,
    );

    const aggregated = this.aggregateResults(
      profiles,
      projects,
      page,
      perPage,
      useApproximateOrdering,
    );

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
    const emptyResult = this.createEmptySearchResult(page, perPage, startTime);
    if (!query || query.trim() === "") {
      return emptyResult;
    }

    const typesenseClient = this.typesenseService.getClient();

    try {
      const searchParams: any = {
        q: query,
        query_by: "name,username,bio,skills",
        query_by_weights: "4,4,2,1", // name=4, username=4 (equal weight), bio=2, skills=1
        filter_by: "username:!=null", // CRITICAL: Only search users with username set
        highlight_fields: "name,username,bio",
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

        // Extract highlighted versions (Typesense returns HTML with <mark> tags)
        const nameHighlighted =
          this.extractHighlight(highlights, "name") || nameOriginal;
        const usernameHighlighted =
          this.extractHighlight(highlights, "username") || usernameOriginal;
        const bioHighlighted =
          this.extractHighlight(highlights, "bio") || bioOriginal;

        // Determine title (use name if available, otherwise username)
        const title = nameOriginal || usernameOriginal;
        const titleHighlightedValue = nameHighlighted || usernameHighlighted;

        // Extract relevance score from Typesense hit
        const textMatch = (hit as any).text_match || 0;
        const textMatchInfo = (hit as any).text_match_info || null;
        const relevanceScore =
          textMatchInfo?.best_field_score || textMatch || 0;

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
            snippet: sanitizeHighlightHtml(h.snippet || ""), // Sanitize snippet to prevent XSS
            matched_tokens: h.matched_tokens || [],
          })),
          metadata: {
            username: usernameOriginal, // Original value
            usernameHighlighted: usernameHighlighted, // Highlighted version
            avatar: doc.avatar || undefined, // From Typesense index (immediate)
            location: doc.location || undefined,
            hireabilityScore: doc.hireabilityScore || undefined,
            skills: doc.skills || [],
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
      return emptyResult;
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
    const parsed = this.queryParser.parse(query);

    if (
      parsed.filters.type === "project" &&
      parsed.filters.projectUsername &&
      parsed.filters.projectName
    ) {
      const result = await this.directProjectLookupByUsernameAndName(
        parsed.filters.projectUsername,
        parsed.filters.projectName,
      );
      return this.createDirectLookupResponse(result, startTime);
    }

    const emptyResult = this.createEmptySearchResult(page, perPage, startTime);
    if (!query || query.trim() === "") {
      return emptyResult;
    }

    const typesenseClient = this.typesenseService.getClient();

    try {
      // Only highlight README for meaningful queries (performance optimization)
      const shouldHighlightReadme = query.trim().length > 3;

      const searchParams: any = {
        q: query,
        query_by: "name,description,readme,userName",
        query_by_weights: "4,2,1,3", // name=4, description=2, readme=1, userName=3
        highlight_fields: shouldHighlightReadme
          ? "name,description,readme"
          : "name,description", // Skip README highlighting for short queries
        highlight_affix_num_tokens: 3, // Reduced from 4 for better performance
        highlight_full_fields: "name",
        per_page: perPage,
        page: page,
        sort_by: "_text_match:desc",
      };

      const typesenseStart = Date.now();
      const searchResults = await typesenseClient
        .collections("projects")
        .documents()
        .search(searchParams);
      const typesenseDuration = Date.now() - typesenseStart;

      this.logger.debug(
        `Typesense projects search: found ${searchResults.found || 0} results for query "${query}" (${typesenseDuration}ms)`,
      );

      const processingStart = Date.now();
      const results: SearchResult[] = [];

      this.logger.debug(
        `Processing ${searchResults.hits?.length || 0} project hits from Typesense`,
      );

      // Collect all unique userIds from hits to batch fetch usernames (if not in index)
      const userIds = [
        ...new Set(
          (searchResults.hits || [])
            .map((hit) => (hit.document as ProjectDocument).userId)
            .filter(Boolean),
        ),
      ];

      // Batch fetch usernames for projects that don't have userName in index
      // Note: userAvatar is now in Typesense index, so no need to fetch
      const users = await this.prisma.user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, username: true },
      });
      const userMap = new Map(users.map((u) => [u.id, u.username]));

      for (const hit of searchResults.hits || []) {
        const doc = hit.document as ProjectDocument;
        const highlights = hit.highlights || [];

        // Extract highlighted fields (preserve original values)
        const nameOriginal = doc.name || "";
        const descriptionOriginal = doc.description || "";
        const readmeOriginal = doc.readme || "";

        // Extract highlighted versions (Typesense returns HTML with <mark> tags)
        const nameHighlighted =
          this.extractHighlight(highlights, "name") || nameOriginal;
        const descriptionHighlighted =
          this.extractHighlight(highlights, "description") ||
          descriptionOriginal;
        const readmeHighlighted =
          this.extractHighlight(highlights, "readme") || "";

        // Get username from batched lookup
        const username = userMap.get(doc.userId);
        if (!username) {
          this.logger.debug(
            `Skipping project ${doc.id} (${nameOriginal}) - user ${doc.userId} has no username`,
          );
          continue; // Skip projects from users without username
        }

        this.logger.debug(
          `Processing project ${doc.id} (${nameOriginal}) for user ${username}`,
        );

        // Only process README if it matched the search query (lazy processing)
        let readmeSnippet: string | undefined;
        let readmeSnippetHighlighted: string | undefined;
        if (readmeHighlighted) {
          // README matched - extract and format snippet with highlights
          const snippet = this.extractReadmeSnippet(readmeHighlighted, 200);
          readmeSnippet = this.stripHtmlTags(snippet);
          readmeSnippetHighlighted = snippet;
        }
        // Removed: Processing README when it didn't match (performance optimization)

        // Extract relevance score from Typesense hit
        const textMatch = (hit as any).text_match || 0;
        const textMatchInfo = (hit as any).text_match_info || null;
        const relevanceScore =
          textMatchInfo?.best_field_score || textMatch || 0;

        results.push({
          id: doc.id,
          type: "project",
          title: nameOriginal, // Original project name
          titleHighlighted: nameHighlighted, // Highlighted version
          description: descriptionOriginal || undefined, // Original description
          descriptionHighlighted: descriptionHighlighted || undefined, // Highlighted version
          readmeSnippet: readmeSnippet, // Plain text README snippet (when README matches)
          readmeSnippetHighlighted: readmeSnippetHighlighted, // HTML README snippet with highlights
          url: `/${username}/projects/${doc.id}`,
          relevanceScore, // Preserve Typesense relevance score for aggregation
          highlights: highlights.map((h: any) => ({
            field: h.field,
            snippet: sanitizeHighlightHtml(h.snippet || ""), // Sanitize snippet to prevent XSS
            matched_tokens: h.matched_tokens || [],
          })),
          metadata: {
            name: nameOriginal, // Original project name
            nameHighlighted: nameHighlighted, // Highlighted project name
            username: username, // Project owner's username (consistent with profile results)
            avatar: doc.userAvatar || undefined, // From Typesense index (immediate)
            repoUrl: doc.repoUrl || undefined,
            sourceType: doc.sourceType || undefined,
            hasReadme: !!readmeOriginal,
          },
        });
      }

      const processingDuration = Date.now() - processingStart;
      const totalDuration = Date.now() - startTime;

      this.logger.log(
        `[PERF] Project search completed in ${totalDuration}ms (Typesense: ${typesenseDuration}ms, Processing: ${processingDuration}ms) for query "${query}"`,
      );

      return {
        results,
        total: searchResults.found || 0,
        page,
        per_page: perPage,
        query_time_ms: totalDuration,
      };
    } catch (error) {
      this.logger.error(`Failed to search projects: ${error}`, error);
      return emptyResult;
    }
  }

  private async directProfileLookup(
    username: string,
  ): Promise<SearchResult | null> {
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
          hireabilityScore:
            user.developerProfile?.hireabilityScore || undefined,
          skills: user.developerProfile?.skills || [],
        },
      };
    } catch (error) {
      this.logger.error(`Failed to lookup profile: ${error}`, error);
      return null;
    }
  }

  private async directProjectLookupByUsernameAndName(
    username: string,
    projectName: string,
  ): Promise<SearchResult | null> {
    try {
      // First, find the user by username
      const user = await this.prisma.user.findUnique({
        where: { username: username.toLowerCase() },
        select: { id: true, username: true, avatar: true },
      });

      if (!user || !user.username) {
        return null;
      }

      // Find the project by userId and name
      const project = await this.prisma.project.findFirst({
        where: {
          userId: user.id,
          name: {
            equals: projectName,
            mode: "insensitive", // Case-insensitive match
          },
          status: {
            in: ["ACTIVE", "COMPLETED"], // Only active or completed projects
          },
        },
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
        },
      });

      if (!project) {
        return null;
      }

      return {
        id: project.id,
        type: "project",
        title: project.name,
        description: project.description || undefined,
        url: `/${user.username}/projects/${project.id}`,
        metadata: {
          name: project.name,
          username: user.username,
          avatar: user.avatar || undefined,
          repoUrl: project.repoUrl || undefined,
          sourceType: project.sourceType || undefined,
          hasReadme: !!project.readme,
        },
      };
    } catch (error) {
      this.logger.error(
        `Failed to lookup project by username and name: ${error}`,
        error,
      );
      return null;
    }
  }

  /**
   * Aggregate results from multiple collections (profiles and projects)
   * - Sorts by relevance score (Typesense text_match)
   * - Handles empty results gracefully
   * - Calculates total count across all types
   * - Results are interleaved by relevance (not grouped by type)
   * - Correctly paginates after global sorting (requires over-fetching from each collection)
   */
  private aggregateResults(
    profiles: { results: SearchResult[]; total: number },
    projects: { results: SearchResult[]; total: number },
    page: number,
    perPage: number,
    useApproximateOrdering: boolean = false,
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
    const allResults: SearchResult[] = [
      ...profiles.results,
      ...projects.results,
    ];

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

    // Apply pagination to merged and sorted results
    let paginatedResults: SearchResult[];

    if (useApproximateOrdering) {
      // For approximate ordering, we have a window of results (5x perPage)
      // For pages 11-20, we approximate by taking items from different parts of the window
      // This is not perfect but provides reasonable results without fetching 1000+ items
      const windowSize = allResults.length;
      // Linear progression through the window for pages 11-20
      // Map page 11-20 to positions 0 through windowSize-perPage
      const pageOffset =
        page - SearchService.APPROXIMATE_ORDERING_THRESHOLD - 1; // 0-9 for pages 11-20
      const maxOffset = Math.max(0, windowSize - perPage);
      const progressionRatio =
        pageOffset /
        (SearchService.MAX_PAGE -
          SearchService.APPROXIMATE_ORDERING_THRESHOLD -
          1);
      const startIndex = Math.floor(progressionRatio * maxOffset);
      const endIndex = startIndex + perPage;
      paginatedResults = allResults.slice(startIndex, endIndex);
      this.logger.debug(
        `Approximate pagination: page ${page}, showing items ${startIndex}-${endIndex} of ${allResults.length} merged results (ranking is approximate for deep pages)`,
      );
    } else {
      // Exact ordering: we have enough results to correctly paginate
      const startIndex = (page - 1) * perPage;
      const endIndex = startIndex + perPage;
      paginatedResults = allResults.slice(startIndex, endIndex);
      this.logger.debug(
        `Exact pagination: page ${page}, perPage ${perPage}, showing ${paginatedResults.length} of ${allResults.length} merged results (total available: ${total})`,
      );
    }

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
   * Sanitizes HTML to only allow <mark> tags to prevent XSS
   */
  private extractHighlight(highlights: any[], field: string): string | null {
    const fieldHighlights = highlights.filter((h: any) => h.field === field);
    if (fieldHighlights.length === 0) {
      return null;
    }

    // If multiple highlights for same field, combine them
    if (fieldHighlights.length > 1) {
      // Combine snippets, removing duplicates, and sanitize each
      const snippets = fieldHighlights
        .map((h: any) => h.snippet)
        .filter(Boolean)
        .map((snippet: string) => sanitizeHighlightHtml(snippet));
      return snippets.join(" ... ");
    }

    // Single highlight - sanitize before returning
    const rawSnippet = fieldHighlights[0]?.snippet;
    return rawSnippet ? sanitizeHighlightHtml(rawSnippet) : null;
  }

  /**
   * Extract and format README snippet from highlighted text
   * Preserves <mark> tags for highlighting
   * Sanitizes HTML to only allow <mark> tags to prevent XSS
   */
  private extractReadmeSnippet(
    highlightedText: string,
    maxLength: number,
  ): string {
    if (!highlightedText) return "";

    // Sanitize HTML first to only allow <mark> tags
    const sanitized = sanitizeHighlightHtml(highlightedText);

    // Remove HTML tags except <mark> tags (for highlighting)
    const cleaned = sanitized.replace(/<(?!mark\b)[^>]*>/gi, "");

    if (cleaned.length <= maxLength) {
      return cleaned.trim();
    }

    // Find the first <mark> tag to preserve context
    const firstMarkIndex = cleaned.indexOf("<mark>");
    if (firstMarkIndex >= 0 && firstMarkIndex < maxLength) {
      // Start from beginning, include the highlighted section
      const snippet = cleaned.substring(0, maxLength);

      // Properly balance mark tags using a stack-based approach
      // This handles nested tags correctly (e.g., <mark>foo <mark>bar</mark> baz</mark>)
      let result = "";
      let openTagStack: number[] = []; // Stack to track positions of open tags
      let i = 0;

      while (i < snippet.length) {
        if (snippet.substring(i).startsWith("<mark>")) {
          // Opening tag - push position to stack
          openTagStack.push(result.length);
          result += "<mark>";
          i += 6; // "<mark>".length
        } else if (snippet.substring(i).startsWith("</mark>")) {
          // Closing tag - pop from stack if there's a matching open tag
          if (openTagStack.length > 0) {
            openTagStack.pop();
            result += "</mark>";
          }
          // If stack is empty, ignore the closing tag (it's closing a tag outside our snippet)
          i += 7; // "</mark>".length
        } else {
          // Regular character
          result += snippet[i];
          i++;
        }
      }

      // Close any remaining open tags in reverse order
      while (openTagStack.length > 0) {
        result += "</mark>";
        openTagStack.pop();
      }

      return result.trim() + "...";
    }

    // No mark tags found, simple truncation
    return cleaned.substring(0, maxLength).trim() + "...";
  }

  /**
   * Create empty search result response
   */
  private createEmptySearchResult(
    page: number,
    perPage: number,
    startTime: number,
  ): {
    results: SearchResult[];
    total: number;
    page: number;
    per_page: number;
    query_time_ms: number;
  } {
    return {
      results: [],
      total: 0,
      page,
      per_page: perPage,
      query_time_ms: Date.now() - startTime,
    };
  }

  /**
   * Create direct lookup response
   */
  private createDirectLookupResponse(
    result: SearchResult | null,
    startTime: number,
  ): SearchResponse {
    return {
      results: result ? [result] : [],
      total: result ? 1 : 0,
      page: 1,
      per_page: 1,
      total_pages: result ? 1 : 0,
      query_time_ms: Date.now() - startTime,
    };
  }

  /**
   * Strip HTML tags from text (for plain text version)
   */
  private stripHtmlTags(html: string): string {
    return html.replace(/<[^>]*>/g, "").trim();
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
