import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import {
  searchAll,
  searchProfiles,
  searchProjects,
  type SearchQueryParams,
  type SearchResponse,
} from "@/lib/api/search";
import { searchKeys } from "./use-search";

/**
 * Hook for search results page with pagination
 * Does not include debouncing (for immediate results on page load)
 *
 * @param query - Search query string
 * @param type - Result type filter (profiles, projects, or undefined for all)
 * @param page - Page number (default: 1)
 * @param perPage - Results per page (default: 20)
 * @returns React Query result with search data, loading, error, and pagination info
 *
 * @example
 * ```typescript
 * const { data, isLoading, error } = useSearchResults(
 *   "vikram",
 *   "profiles",
 *   1,
 *   20
 * );
 * ```
 */
export function useSearchResults(
  query: string,
  type?: "profiles" | "projects",
  page: number = 1,
  perPage: number = 20,
) {
  const params: SearchQueryParams = {
    q: query,
    type,
    page,
    per_page: perPage,
  };

  const queryResult = useQuery<SearchResponse, Error>({
    queryKey: searchKeys.list(params),
    queryFn: () => searchAll(params),
    enabled: query.trim().length > 0,
    staleTime: 30 * 1000, // 30 seconds
    gcTime: 5 * 60 * 1000, // 5 minutes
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

  // Extract pagination info
  const pagination = React.useMemo(() => {
    if (!queryResult.data) {
      return {
        page: 1,
        perPage: 20,
        total: 0,
        totalPages: 0,
        hasNextPage: false,
        hasPrevPage: false,
      };
    }

    const {
      page: currentPage,
      per_page,
      total,
      total_pages,
    } = queryResult.data;

    return {
      page: currentPage,
      perPage: per_page,
      total,
      totalPages: total_pages,
      hasNextPage: currentPage < total_pages,
      hasPrevPage: currentPage > 1,
    };
  }, [queryResult.data]);

  return {
    ...queryResult,
    pagination,
  };
}

/**
 * Hook to fetch separate counts for profiles and projects
 * Used for filter sidebar counts when type is "all"
 *
 * @param query - Search query string
 * @returns Object with profiles and projects query results
 */
export function useSearchCounts(query: string) {
  const profilesQuery = useQuery<SearchResponse, Error>({
    queryKey: searchKeys.profileList({ q: query, page: 1, per_page: 1 }),
    queryFn: () => searchProfiles({ q: query, page: 1, per_page: 1 }),
    enabled: query.trim().length > 0,
    staleTime: 30 * 1000,
    gcTime: 5 * 60 * 1000,
    retry: false, // Don't retry for counts
  });

  const projectsQuery = useQuery<SearchResponse, Error>({
    queryKey: searchKeys.projectList({ q: query, page: 1, per_page: 1 }),
    queryFn: () => searchProjects({ q: query, page: 1, per_page: 1 }),
    enabled: query.trim().length > 0,
    staleTime: 30 * 1000,
    gcTime: 5 * 60 * 1000,
    retry: false, // Don't retry for counts
  });

  return {
    profiles: {
      total: profilesQuery.data?.total || 0,
      isLoading: profilesQuery.isLoading,
      error: profilesQuery.error,
    },
    projects: {
      total: projectsQuery.data?.total || 0,
      isLoading: projectsQuery.isLoading,
      error: projectsQuery.error,
    },
  };
}
