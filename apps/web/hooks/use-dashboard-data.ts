import { useQuery, useInfiniteQuery } from "@tanstack/react-query";
import {
  dashboardApi,
  type DashboardOverview,
  type ActivitySummary,
  type RecentActivity,
} from "@/lib/api/dashboard";
import { useAuth } from "@/contexts/auth-context";
import { queryKeys } from "@/lib/query-client";

export interface UseDashboardDataReturn {
  overview: DashboardOverview | null;
  activitySummary: ActivitySummary | null;
  recentActivities: RecentActivity[];
  isLoading: boolean;
  error: string | null;
  refetch: () => void;
  loadMoreActivities: () => void;
  hasMoreActivities: boolean;
  isFetchingMore: boolean;
}

export function useDashboardData(options?: {
  activitiesLimit?: number;
}): UseDashboardDataReturn {
  const { isAuthenticated } = useAuth();
  const activitiesLimit = options?.activitiesLimit ?? 20;

  // Dashboard overview query
  const {
    data: overview,
    isLoading: overviewLoading,
    error: overviewError,
    refetch: refetchOverview,
  } = useQuery({
    queryKey: queryKeys.dashboard.overview(),
    queryFn: () => dashboardApi.getOverview(),
    enabled: isAuthenticated,
    staleTime: 2 * 60 * 1000, // 2 minutes
    refetchInterval: 2 * 60 * 1000, // Refetch every 2 minutes
    placeholderData: (previousData) => previousData, // Keep previous data during background updates
  });

  // Activity summary query
  const {
    data: activitySummary,
    isLoading: summaryLoading,
    error: summaryError,
    refetch: refetchSummary,
  } = useQuery({
    queryKey: queryKeys.dashboard.activities("summary"),
    queryFn: () => dashboardApi.getActivitySummary(),
    enabled: isAuthenticated,
    staleTime: 5 * 60 * 1000, // 5 minutes
    placeholderData: (previousData) => previousData, // Keep previous data during background updates
  });

  // Infinite query for activities with pagination
  const {
    data: activitiesData,
    isLoading: activitiesLoading,
    error: activitiesError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    refetch: refetchActivities,
  } = useInfiniteQuery({
    queryKey: queryKeys.dashboard.activities({ limit: activitiesLimit }),
    queryFn: ({ pageParam = 0 }) =>
      dashboardApi.getRecentActivities({
        limit: activitiesLimit,
        offset: pageParam,
      }),
    enabled: isAuthenticated,
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      const totalFetched = allPages.reduce(
        (sum, page) => sum + page.activities.length,
        0,
      );
      return lastPage.activities.length === activitiesLimit
        ? totalFetched
        : undefined;
    },
    staleTime: 1 * 60 * 1000, // 1 minute
  });

  // Flatten activities from all pages
  const recentActivities =
    activitiesData?.pages.flatMap((page) => page.activities) ?? [];

  const isLoading = overviewLoading || summaryLoading || activitiesLoading;
  const error =
    overviewError?.message ||
    summaryError?.message ||
    activitiesError?.message ||
    null;

  const refetch = () => {
    refetchOverview();
    refetchSummary();
    refetchActivities();
  };

  const loadMoreActivities = () => {
    if (hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  };

  return {
    overview: overview || null,
    activitySummary: activitySummary || null,
    recentActivities,
    isLoading,
    error,
    refetch,
    loadMoreActivities,
    hasMoreActivities: hasNextPage || false,
    isFetchingMore: isFetchingNextPage,
  };
}
