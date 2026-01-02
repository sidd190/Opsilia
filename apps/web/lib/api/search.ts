import { apiClient } from "./client";
import { logError } from "@/lib/error-handler";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";

/**
 * Search result metadata
 */
export interface SearchResultMetadata {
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
}

/**
 * Search result highlight information
 */
export interface SearchHighlight {
  field: string;
  snippet: string;
  matched_tokens: string[];
}

/**
 * Individual search result
 */
export interface SearchResult {
  id: string;
  type: "profile" | "project";
  title: string;
  titleHighlighted?: string;
  description?: string;
  descriptionHighlighted?: string;
  readmeSnippet?: string;
  readmeSnippetHighlighted?: string;
  url: string;
  relevanceScore?: number;
  highlights?: SearchHighlight[];
  metadata: SearchResultMetadata;
}

/**
 * Search API response
 */
export interface SearchResponse {
  results: SearchResult[];
  total: number;
  page: number;
  per_page: number;
  total_pages: number;
  query_time_ms: number;
}

/**
 * Search query parameters
 */
export interface SearchQueryParams {
  q: string;
  type?: "profiles" | "projects";
  page?: number;
  per_page?: number;
}

/**
 * Search options for building URLs
 */
export interface SearchOptions {
  type?: "profiles" | "projects";
  page?: number;
  per_page?: number;
}

/**
 * Build search URL with query parameters
 * Matches GitHub's URL structure: /search?q={query}&type={type}&page={page}
 */
export function buildSearchUrl(query: string, options?: SearchOptions): string {
  const params = new URLSearchParams({ q: query });
  
  if (options?.type) params.set("type", options.type);
  if (options?.page && options.page > 1) params.set("page", options.page.toString());
  if (options?.per_page && options.per_page !== 20) params.set("per_page", options.per_page.toString());
  
  return `/search?${params.toString()}`;
}

/**
 * Search across profiles and projects
 * 
 * @param params - Search query parameters
 * @returns Search response with results, pagination, and metadata
 * @throws Error if search fails
 * 
 * @example
 * ```typescript
 * const results = await searchAll({
 *   q: "vikram",
 *   type: "profiles",
 *   page: 1,
 *   per_page: 20
 * });
 * ```
 */
export async function searchAll(
  params: SearchQueryParams,
): Promise<SearchResponse> {
  try {
    const queryParams = new URLSearchParams({
      q: params.q,
    });

    if (params.type) queryParams.append("type", params.type);
    if (params.page) queryParams.append("page", params.page.toString());
    if (params.per_page) queryParams.append("per_page", params.per_page.toString());

    const response = await apiClient.get<SearchResponse>(
      `/search?${queryParams.toString()}`,
    );
    return response.data;
  } catch (error) {
    logError("Search API Error", error, {
      query: params.q,
      type: params.type,
      page: params.page,
    });
    throw error;
  }
}

/**
 * Search profiles only
 * 
 * @param params - Search query parameters (type is automatically set to "profiles")
 * @returns Search response with profile results
 * @throws Error if search fails
 * 
 * @example
 * ```typescript
 * const results = await searchProfiles({
 *   q: "vikram",
 *   page: 1,
 *   per_page: 20
 * });
 * ```
 */
export async function searchProfiles(
  params: SearchQueryParams,
): Promise<SearchResponse> {
  try {
    const queryParams = new URLSearchParams({
      q: params.q,
    });

    if (params.page) queryParams.append("page", params.page.toString());
    if (params.per_page) queryParams.append("per_page", params.per_page.toString());

    const response = await apiClient.get<SearchResponse>(
      `/search/profiles?${queryParams.toString()}`,
    );
    return response.data;
  } catch (error) {
    logError("Search Profiles API Error", error, {
      query: params.q,
      page: params.page,
    });
    throw error;
  }
}

/**
 * Search projects only
 * 
 * @param params - Search query parameters (type is automatically set to "projects")
 * @returns Search response with project results
 * @throws Error if search fails
 * 
 * @example
 * ```typescript
 * const results = await searchProjects({
 *   q: "react",
 *   page: 1,
 *   per_page: 20
 * });
 * ```
 */
export async function searchProjects(
  params: SearchQueryParams,
): Promise<SearchResponse> {
  try {
    const queryParams = new URLSearchParams({
      q: params.q,
    });

    if (params.page) queryParams.append("page", params.page.toString());
    if (params.per_page) queryParams.append("per_page", params.per_page.toString());

    const response = await apiClient.get<SearchResponse>(
      `/search/projects?${queryParams.toString()}`,
    );
    return response.data;
  } catch (error) {
    logError("Search Projects API Error", error, {
      query: params.q,
      page: params.page,
    });
    throw error;
  }
}

/**
 * Main search function (alternative API matching GitHub's structure)
 * 
 * @param query - Search query string
 * @param options - Optional search parameters
 * @returns Search response with results
 * @throws Error if search fails
 * 
 * @example
 * ```typescript
 * const results = await search("vikram", {
 *   type: "profiles",
 *   page: 1,
 *   per_page: 20
 * });
 * ```
 */
export async function search(
  query: string,
  options?: SearchOptions,
): Promise<SearchResponse> {
  return searchAll({
    q: query,
    ...options,
  });
}

