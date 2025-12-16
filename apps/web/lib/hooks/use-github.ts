import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { githubApi, type GitHubReposParams } from "@/lib/api/github";
import { useToast } from "@repo/ui";
import { getContextualErrorMessage } from "@/lib/utils/error-messages";
import { useAuth } from "@/contexts/auth-context";

/**
 * Query keys for GitHub-related data
 *
 * Provides a consistent way to generate cache keys for GitHub API data.
 * This ensures proper cache invalidation and data consistency.
 */
export const githubKeys = {
  /** Base key for all GitHub-related queries */
  all: ["github"] as const,
  /** Key for repository-related queries */
  repos: () => [...githubKeys.all, "repos"] as const,
  /** Key for specific repository list with parameters */
  reposList: (params: GitHubReposParams) =>
    [...githubKeys.repos(), { params }] as const,
};

/**
 * Hook for fetching GitHub repositories with caching
 *
 * Provides a cached, optimized way to fetch user's GitHub repositories.
 * Includes automatic retry logic and proper error handling.
 *
 * @param params - Optional parameters for filtering and pagination
 * @param params.page - Page number for pagination (default: 1)
 * @param params.per_page - Number of items per page (default: 30)
 * @param params.sort - Sort order for repositories (default: "updated")
 *
 * @returns TanStack Query result with repository data
 *
 * @example
 * ```tsx
 * const { data, isLoading, error } = useGitHubRepositories({
 *   page: 1,
 *   per_page: 50,
 *   sort: "updated"
 * });
 * ```
 */
export function useGitHubRepositories(
  params?: GitHubReposParams,
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: githubKeys.reposList(params || {}),
    queryFn: () => githubApi.getRepositories(params),
    staleTime: 10 * 60 * 1000, // 10 minutes - GitHub data doesn't change frequently
    gcTime: 30 * 60 * 1000, // 30 minutes
    retry: 2,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
    enabled: options?.enabled !== false, // Default to enabled unless explicitly disabled
  });
}

/**
 * Hook for initiating GitHub OAuth connection
 *
 * Redirects the user to GitHub's OAuth flow to connect their account.
 * Shows error toast if the connection fails.
 *
 * @returns TanStack Query mutation for GitHub connection
 *
 * @example
 * ```tsx
 * const connectGitHub = useConnectGitHub();
 *
 * const handleConnect = () => {
 *   connectGitHub.mutate();
 * };
 * ```
 */
export function useConnectGitHub() {
  const { toast } = useToast();

  return useMutation({
    mutationFn: () => {
      githubApi.connectGitHub();
      return Promise.resolve();
    },
    onError: (error) => {
      const message = getContextualErrorMessage("connect_github", error);
      toast({
        title: "Connection Failed",
        description: message,
        variant: "error",
      });
    },
  });
}

// Disconnect GitHub Hook
export function useDisconnectGitHub() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { updateUser } = useAuth();

  return useMutation({
    mutationFn: () => githubApi.disconnectGitHub(),
    onMutate: async () => {
      // Optimistic update - update UI immediately
      updateUser({
        githubId: undefined,
        githubUsername: undefined,
      });

      // Clear GitHub cache immediately
      queryClient.removeQueries({ queryKey: githubKeys.all });
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "GitHub account disconnected successfully.",
      });
    },
    onError: (error) => {
      // Revert optimistic update on error and show user-friendly message
      const message = getContextualErrorMessage("disconnect_github", error);
      toast({
        title: "Disconnection Failed",
        description: message,
        variant: "error",
      });

      // Refresh user data to restore correct state
      window.location.reload();
    },
  });
}

// Prefetch GitHub Repositories
export function usePrefetchGitHubRepositories() {
  const queryClient = useQueryClient();

  return (params?: GitHubReposParams) => {
    queryClient.prefetchQuery({
      queryKey: githubKeys.reposList(params || {}),
      queryFn: () => githubApi.getRepositories(params),
      staleTime: 10 * 60 * 1000,
    });
  };
}
