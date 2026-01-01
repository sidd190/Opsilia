import { useQuery } from "@tanstack/react-query";
import { profileApi, type PublicProfile } from "@/lib/api/profile";
import {
  getPublicProjectsByUsername,
  type ProjectsResponse,
} from "@/lib/api/projects";

// Query Keys
export const publicDataKeys = {
  all: ["public"] as const,
  profiles: () => [...publicDataKeys.all, "profile"] as const,
  profile: (username: string) =>
    [...publicDataKeys.profiles(), username] as const,
  projects: () => [...publicDataKeys.all, "projects"] as const,
  projectsList: (username: string, page: number, limit: number) =>
    [...publicDataKeys.projects(), username, page, limit] as const,
};

/**
 * Hook to fetch public profile by username
 * @param username - The username to fetch profile for
 * @returns React Query result with profile data
 */
export function usePublicProfile(username: string) {
  return useQuery<PublicProfile | null, Error>({
    queryKey: publicDataKeys.profile(username),
    queryFn: () => profileApi.getPublicProfileByUsername(username),
    staleTime: 5 * 60 * 1000, // 5 minutes - data is fresh
    gcTime: 10 * 60 * 1000, // 10 minutes - keep in cache
    enabled: !!username, // Only fetch if username exists
  });
}

/**
 * Hook to fetch public projects by username
 * @param username - The username to fetch projects for
 * @param page - Page number (default: 1)
 * @param limit - Number of projects per page (default: 20)
 * @returns React Query result with projects data
 */
export function usePublicProjects(
  username: string,
  page: number = 1,
  limit: number = 20,
) {
  return useQuery<ProjectsResponse, Error>({
    queryKey: publicDataKeys.projectsList(username, page, limit),
    queryFn: () => getPublicProjectsByUsername(username, page, limit),
    staleTime: 2 * 60 * 1000, // 2 minutes - data is fresh
    gcTime: 5 * 60 * 1000, // 5 minutes - keep in cache
    enabled: !!username && username.trim().length > 0 && page > 0 && limit > 0,  });
}

