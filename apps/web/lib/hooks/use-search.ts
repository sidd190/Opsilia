import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import {
  searchAll,
  searchProfiles,
  searchProjects,
  type SearchQueryParams,
  type SearchResponse,
  type SearchOptions,
} from "@/lib/api/search";

// Query Keys Factory
export const searchKeys = {
  all: ["search"] as const,
  lists: () => [...searchKeys.all, "list"] as const,
  list: (params: SearchQueryParams) =>
    [...searchKeys.lists(), params] as const,
  profiles: () => [...searchKeys.all, "profiles"] as const,
  profileList: (params: Omit<SearchQueryParams, "type">) =>
    [...searchKeys.profiles(), params] as const,
  projects: () => [...searchKeys.all, "projects"] as const,
  projectList: (params: Omit<SearchQueryParams, "type">) =>
    [...searchKeys.projects(), params] as const,
};

/**
 * Hook to search across profiles and projects
 * Includes debouncing and error handling
 * 
 * @param query - Search query string
 * @param options - Optional search parameters (type, page, per_page)
 * @param debounceMs - Debounce delay in milliseconds (default: 300ms)
 * @returns React Query result with search data, loading, and error states
 * 
 * @example
 * ```typescript
 * const { data, isLoading, error } = useSearch("vikram", {
 *   type: "profiles",
 *   page: 1,
 *   per_page: 20
 * });
 * ```
 */
export function useSearch(
  query: string,
  options?: SearchOptions,
  debounceMs: number = 300,
) {
  // Debounce the query
  const [debouncedQuery, setDebouncedQuery] = React.useState(query);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
    }, debounceMs);

    return () => clearTimeout(timer);
  }, [query, debounceMs]);

  const params: SearchQueryParams = {
    q: debouncedQuery,
    ...options,
  };

  return useQuery<SearchResponse, Error>({
    queryKey: searchKeys.list(params),
    queryFn: () => searchAll(params),
    enabled: debouncedQuery.trim().length > 0,
    staleTime: 30 * 1000, // 30 seconds - search results are fresh for 30s
    gcTime: 5 * 60 * 1000, // 5 minutes - keep in cache
    retry: (failureCount, error: any) => {
      // Don't retry rate limit errors
      if (error?.response?.status === 429) return false;
      // Don't retry auth errors
      if (error?.response?.status === 401 || error?.response?.status === 403)
        return false;
      // Retry up to 2 times for other errors
      return failureCount < 2;
    },
    // Keep previous data while refetching to prevent UI flicker
    placeholderData: (previousData) => previousData,
  });
}

/**
 * Hook to search profiles only
 * Includes debouncing and error handling
 * 
 * @param query - Search query string
 * @param options - Optional search parameters (page, per_page)
 * @param debounceMs - Debounce delay in milliseconds (default: 300ms)
 * @returns React Query result with profile search data
 * 
 * @example
 * ```typescript
 * const { data, isLoading, error } = useSearchProfiles("vikram", {
 *   page: 1,
 *   per_page: 20
 * });
 * ```
 */
export function useSearchProfiles(
  query: string,
  options?: Omit<SearchOptions, "type">,
  debounceMs: number = 300,
) {
  // Debounce the query
  const [debouncedQuery, setDebouncedQuery] = React.useState(query);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
    }, debounceMs);

    return () => clearTimeout(timer);
  }, [query, debounceMs]);

  const params: Omit<SearchQueryParams, "type"> = {
    q: debouncedQuery,
    ...options,
  };

  return useQuery<SearchResponse, Error>({
    queryKey: searchKeys.profileList(params),
    queryFn: () => searchProfiles({ ...params, type: "profiles" }),
    enabled: debouncedQuery.trim().length > 0,
    staleTime: 30 * 1000, // 30 seconds
    gcTime: 5 * 60 * 1000, // 5 minutes
    retry: (failureCount, error: any) => {
      if (error?.response?.status === 429) return false;
      if (error?.response?.status === 401 || error?.response?.status === 403)
        return false;
      return failureCount < 2;
    },
    placeholderData: (previousData) => previousData,
  });
}

/**
 * Hook to search projects only
 * Includes debouncing and error handling
 * 
 * @param query - Search query string
 * @param options - Optional search parameters (page, per_page)
 * @param debounceMs - Debounce delay in milliseconds (default: 300ms)
 * @returns React Query result with project search data
 * 
 * @example
 * ```typescript
 * const { data, isLoading, error } = useSearchProjects("react", {
 *   page: 1,
 *   per_page: 20
 * });
 * ```
 */
export function useSearchProjects(
  query: string,
  options?: Omit<SearchOptions, "type">,
  debounceMs: number = 300,
) {
  // Debounce the query
  const [debouncedQuery, setDebouncedQuery] = React.useState(query);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
    }, debounceMs);

    return () => clearTimeout(timer);
  }, [query, debounceMs]);

  const params: Omit<SearchQueryParams, "type"> = {
    q: debouncedQuery,
    ...options,
  };

  return useQuery<SearchResponse, Error>({
    queryKey: searchKeys.projectList(params),
    queryFn: () => searchProjects({ ...params, type: "projects" }),
    enabled: debouncedQuery.trim().length > 0,
    staleTime: 30 * 1000, // 30 seconds
    gcTime: 5 * 60 * 1000, // 5 minutes
    retry: (failureCount, error: any) => {
      if (error?.response?.status === 429) return false;
      if (error?.response?.status === 401 || error?.response?.status === 403)
        return false;
      return failureCount < 2;
    },
    placeholderData: (previousData) => previousData,
  });
}

