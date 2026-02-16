import {
  useQuery,
  useMutation,
  useQueryClient,
  useInfiniteQuery,
} from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  projectFeedApi,
  ProjectFeedProject,
  WeeklyFeedResponse,
  CreateProjectData,
} from "@/lib/api/project-feed";
import { getVoteStreamClient } from "@/lib/sse/vote-stream-client";

export function useWeeklyProjectFeed(
  year: number,
  week: number,
  page = 1,
  techStack?: string[],
) {
  // Weekly feed query
  const { data, isLoading, error } = useQuery({
    queryKey: ["feed", year, week, page, techStack],
    queryFn: () => projectFeedApi.getWeeklyFeed(year, week, page, techStack),
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Check if voting period has ended
  const isVotingEnded = data?.isVotingEnded ?? false;

  // Note: Real-time updates are handled by useVoteStream hook in the feed page
  // No polling needed - SSE provides instant updates

  return { data, isLoading, error, isVotingEnded };
}

// Infinite scroll version of weekly feed
export function useInfiniteWeeklyProjectFeed(
  year: number,
  week: number,
  techStack?: string[],
) {
  const {
    data,
    isLoading,
    error,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ["feed", "infinite", year, week, techStack],
    queryFn: ({ pageParam = 1 }) =>
      projectFeedApi.getWeeklyFeed(year, week, pageParam, techStack),
    getNextPageParam: (lastPage) => {
      const { page, pages } = lastPage.pagination;
      return page < pages ? page + 1 : undefined;
    },
    initialPageParam: 1,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Flatten all pages into single array and deduplicate by ID
  const allProjects = data?.pages.flatMap((page) => page.projects) ?? [];
  const seenIds = new Set<string>();
  const projects = allProjects.filter((project) => {
    if (seenIds.has(project.id)) {
      return false;
    }
    seenIds.add(project.id);
    return true;
  });

  const isVotingEnded = data?.pages[0]?.isVotingEnded ?? false;

  return {
    projects,
    isLoading,
    error,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isVotingEnded,
  };
}

export function useCastVote() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ projectId }: { projectId: string }) =>
      projectFeedApi.voteOnProject(projectId),

    onMutate: async ({ projectId }) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: ["feed"] });

      // Snapshot the current feed data for potential rollback
      const previousFeeds: Record<string, any> = {};
      const previousVoteStatus = queryClient.getQueryData([
        "feed",
        "vote-status",
        projectId,
      ]);

      // Get all feed-related queries and snapshot them
      const feedQueries = queryClient.getQueriesData({ queryKey: ["feed"] });
      feedQueries.forEach(([queryKey, data]) => {
        if (data) {
          previousFeeds[JSON.stringify(queryKey)] = data;
        }
      });

      // Optimistically update vote counts in all feed caches
      feedQueries.forEach(([queryKey, data]) => {
        if (data && Array.isArray(queryKey) && queryKey[0] === "feed") {
          // Handle infinite queries
          if (
            queryKey[1] === "infinite" &&
            data &&
            typeof data === "object" &&
            "pages" in data
          ) {
            queryClient.setQueryData(queryKey, (oldData: any) => {
              if (!oldData?.pages) return oldData;

              return {
                ...oldData,
                pages: oldData.pages.map((page: WeeklyFeedResponse) => ({
                  ...page,
                  projects: page.projects.map((project: ProjectFeedProject) =>
                    project.id === projectId
                      ? {
                          ...project,
                          upvotesCount: (project.upvotesCount || 0) + 1,
                          userVote: "upvote" as const,
                        }
                      : project,
                  ),
                })),
              };
            });
          }
          // Handle regular queries
          else {
            queryClient.setQueryData(
              queryKey,
              (oldData: WeeklyFeedResponse | undefined) => {
                if (!oldData?.projects) return oldData;

                return {
                  ...oldData,
                  projects: oldData.projects.map(
                    (project: ProjectFeedProject) =>
                      project.id === projectId
                        ? {
                            ...project,
                            upvotesCount: (project.upvotesCount || 0) + 1,
                            userVote: "upvote" as const,
                          }
                        : project,
                  ),
                };
              },
            );
          }
        }
      });

      // Optimistically update vote status
      queryClient.setQueryData(["feed", "vote-status", projectId], {
        hasVoted: true,
        votedAt: new Date(),
      });

      return { previousFeeds, previousVoteStatus, projectId };
    },

    onError: (_error, _variables, context) => {
      // Revert optimistic updates on error
      if (context?.previousFeeds) {
        Object.entries(context.previousFeeds).forEach(([queryKeyStr, data]) => {
          const queryKey = JSON.parse(queryKeyStr);
          queryClient.setQueryData(queryKey, data);
        });
      }
      // Revert vote status
      if (context?.projectId) {
        queryClient.setQueryData(
          ["feed", "vote-status", context.projectId],
          context.previousVoteStatus,
        );
      }
    },

    onSettled: (_data, _error, variables) => {
      // Only invalidate vote status for button state
      // Don't invalidate feed queries - let SSE handle the real count update
      queryClient.invalidateQueries({
        queryKey: ["feed", "vote-status", variables.projectId],
      });
    },
  });
}

export function useRemoveVote() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ projectId }: { projectId: string }) =>
      projectFeedApi.removeVoteFromProject(projectId),

    onMutate: async ({ projectId }) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: ["feed"] });

      // Snapshot the current feed data for potential rollback
      const previousFeeds: Record<string, any> = {};
      const previousVoteStatus = queryClient.getQueryData([
        "feed",
        "vote-status",
        projectId,
      ]);

      // Get all feed-related queries and snapshot them
      const feedQueries = queryClient.getQueriesData({ queryKey: ["feed"] });
      feedQueries.forEach(([queryKey, data]) => {
        if (data) {
          previousFeeds[JSON.stringify(queryKey)] = data;
        }
      });

      // Optimistically update vote counts in all feed caches
      feedQueries.forEach(([queryKey, data]) => {
        if (data && Array.isArray(queryKey) && queryKey[0] === "feed") {
          // Handle infinite queries
          if (
            queryKey[1] === "infinite" &&
            data &&
            typeof data === "object" &&
            "pages" in data
          ) {
            queryClient.setQueryData(queryKey, (oldData: any) => {
              if (!oldData?.pages) return oldData;

              return {
                ...oldData,
                pages: oldData.pages.map((page: WeeklyFeedResponse) => ({
                  ...page,
                  projects: page.projects.map((project: ProjectFeedProject) =>
                    project.id === projectId
                      ? {
                          ...project,
                          upvotesCount: Math.max(
                            0,
                            (project.upvotesCount || 0) - 1,
                          ),
                          userVote: null,
                        }
                      : project,
                  ),
                })),
              };
            });
          }
          // Handle regular queries
          else {
            queryClient.setQueryData(
              queryKey,
              (oldData: WeeklyFeedResponse | undefined) => {
                if (!oldData?.projects) return oldData;

                return {
                  ...oldData,
                  projects: oldData.projects.map(
                    (project: ProjectFeedProject) =>
                      project.id === projectId
                        ? {
                            ...project,
                            upvotesCount: Math.max(
                              0,
                              (project.upvotesCount || 0) - 1,
                            ),
                            userVote: null,
                          }
                        : project,
                  ),
                };
              },
            );
          }
        }
      });

      // Optimistically update vote status
      queryClient.setQueryData(["feed", "vote-status", projectId], {
        hasVoted: false,
        votedAt: undefined,
      });

      return { previousFeeds, previousVoteStatus, projectId };
    },

    onError: (error, variables, context) => {
      // Revert optimistic updates on error
      if (context?.previousFeeds) {
        Object.entries(context.previousFeeds).forEach(([queryKeyStr, data]) => {
          const queryKey = JSON.parse(queryKeyStr);
          queryClient.setQueryData(queryKey, data);
        });
      }
      // Revert vote status
      if (context?.projectId) {
        queryClient.setQueryData(
          ["feed", "vote-status", context.projectId],
          context.previousVoteStatus,
        );
      }
    },

    onSettled: (data, error, variables) => {
      // Only invalidate vote status for button state
      // Don't invalidate feed queries - let SSE handle the real count update
      queryClient.invalidateQueries({
        queryKey: ["feed", "vote-status", variables.projectId],
      });
    },
  });
}

export function useProjectSearch(query: string, filters: any = {}) {
  return useQuery({
    queryKey: ["feed", "search", query, filters],
    queryFn: async () => {
      const { projectFeedApi } = await import("@/lib/api/project-feed");
      return projectFeedApi.searchProjects(query, filters);
    },
    enabled: query.length > 0 || Object.keys(filters).length > 0,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

export function useCreateProject() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      title: string;
      tagline?: string;
      description: string;
      categories: string[];
      techStack: string[];
      websiteUrl?: string;
      githubUrl?: string;
      logo: File;
      screenshots: File[];
    }) => {
      // Prepare form data for backend
      const projectData: CreateProjectData = {
        title: data.title,
        tagline: data.tagline,
        description: data.description,
        categories: data.categories,
        techStack: data.techStack,
        websiteUrl: data.websiteUrl,
        githubUrl: data.githubUrl,
      };

      const files = {
        logo: data.logo,
        screenshots: data.screenshots,
      };

      return projectFeedApi.createProject(projectData, files);
    },
    onSuccess: () => {
      // Invalidate and refetch feed data
      queryClient.invalidateQueries({ queryKey: ["feed"] });
    },
  });
}

export function useProject(projectId: string) {
  return useQuery({
    queryKey: ["feed", "project", projectId],
    queryFn: async () => {
      const { projectFeedApi } = await import("@/lib/api/project-feed");
      return projectFeedApi.getProject(projectId);
    },
    enabled: !!projectId,
    staleTime: 10 * 60 * 1000, // 10 minutes
  });
}

export function useVoteStatus(projectId: string, enabled = true) {
  return useQuery({
    queryKey: ["feed", "vote-status", projectId],
    queryFn: () => projectFeedApi.getVoteStatus(projectId),
    enabled: enabled && !!projectId,
    staleTime: 30 * 1000, // 30 seconds
  });
}

// Real-time vote streaming hook
export function useVoteStream(
  projectIds: string[],
  enabled = true,
  currentUserId?: string,
) {
  const [voteUpdates, setVoteUpdates] = useState<Record<string, number>>({});
  const [connectionState, setConnectionState] = useState<
    "connecting" | "open" | "closed"
  >("closed");
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!enabled || projectIds.length === 0) {
      return;
    }

    const client = getVoteStreamClient();
    setConnectionState("connecting");

    const unsubscribe = client.subscribe(
      { projectIds },
      (update) => {
        // Update local state
        setVoteUpdates((prev) => ({
          ...prev,
          [update.projectId]: update.voteCount,
        }));

        // Check if this update is from the current user
        const isCurrentUser = currentUserId && update.userId === currentUserId;

        // Determine the new userVote status based on the action
        let newUserVote: "upvote" | null = null;
        if (isCurrentUser) {
          if (update.action === "vote") {
            newUserVote = "upvote";
          } else if (update.action === "unvote") {
            newUserVote = null;
          }
        }

        // Update React Query cache for all feed queries
        const feedQueries = queryClient.getQueriesData({ queryKey: ["feed"] });

        feedQueries.forEach(([queryKey, data]) => {
          if (data && Array.isArray(queryKey) && queryKey[0] === "feed") {
            // Handle infinite queries
            if (
              queryKey[1] === "infinite" &&
              data &&
              typeof data === "object" &&
              "pages" in data
            ) {
              queryClient.setQueryData(queryKey, (oldData: any) => {
                if (!oldData?.pages) return oldData;

                return {
                  ...oldData,
                  pages: oldData.pages.map((page: WeeklyFeedResponse) => ({
                    ...page,
                    projects: page.projects.map(
                      (project: ProjectFeedProject) => {
                        if (project.id === update.projectId) {
                          // Update vote count for everyone
                          const updatedProject = {
                            ...project,
                            upvotesCount: update.voteCount,
                          };

                          // Update userVote status only if this is the current user's action
                          if (isCurrentUser) {
                            updatedProject.userVote = newUserVote;
                          }

                          return updatedProject;
                        }
                        return project;
                      },
                    ),
                  })),
                };
              });
            }
            // Handle regular queries
            else if (data && typeof data === "object" && "projects" in data) {
              queryClient.setQueryData(
                queryKey,
                (oldData: WeeklyFeedResponse | undefined) => {
                  if (!oldData?.projects) return oldData;

                  return {
                    ...oldData,
                    projects: oldData.projects.map(
                      (project: ProjectFeedProject) => {
                        if (project.id === update.projectId) {
                          // Update vote count for everyone
                          const updatedProject = {
                            ...project,
                            upvotesCount: update.voteCount,
                          };

                          // Update userVote status only if this is the current user's action
                          if (isCurrentUser) {
                            updatedProject.userVote = newUserVote;
                          }

                          return updatedProject;
                        }
                        return project;
                      },
                    ),
                  };
                },
              );
            }
          }
        });
      },
      (error) => {
        console.error("Vote stream error:", error);
        setConnectionState("closed");
      },
    );

    // Update connection state
    const checkState = setInterval(() => {
      setConnectionState(client.getState());
    }, 1000);

    return () => {
      unsubscribe();
      clearInterval(checkState);
      setConnectionState("closed");
    };
  }, [projectIds.join(","), enabled, currentUserId, queryClient]);

  return { voteUpdates, connectionState };
}
