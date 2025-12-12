import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  projectsApi,
  type CreateProjectRequest,
  type UpdateProjectRequest,
  type ImportGitHubProjectRequest,
} from "@/lib/api/projects";
import { useToast } from "@repo/ui";

// Query Keys
export const projectsKeys = {
  all: ["projects"] as const,
  lists: () => [...projectsKeys.all, "list"] as const,
  list: (filters: Record<string, unknown>) =>
    [...projectsKeys.lists(), { filters }] as const,
  details: () => [...projectsKeys.all, "detail"] as const,
  detail: (id: string) => [...projectsKeys.details(), id] as const,
};

// Get Projects Hook
export function useProjects(params?: {
  page?: number;
  limit?: number;
  userId?: string;
  status?: string;
}) {
  return useQuery({
    queryKey: projectsKeys.list(params || {}),
    queryFn: () => projectsApi.getProjects(params),
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
  });
}

// Get Single Project Hook
export function useProject(id: string) {
  return useQuery({
    queryKey: projectsKeys.detail(id),
    queryFn: () => projectsApi.getProject(id),
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
  });
}

// Create Project Hook
export function useCreateProject() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: (data: CreateProjectRequest) => projectsApi.createProject(data),
    onSuccess: (newProject) => {
      // Invalidate and refetch projects list
      queryClient.invalidateQueries({ queryKey: projectsKeys.lists() });

      // Add the new project to the cache
      queryClient.setQueryData(projectsKeys.detail(newProject.id), newProject);

      toast({
        title: "Success",
        description: "Project created successfully!",
      });
    },
    onError: (error: unknown) => {
      const message =
        error instanceof Error ? error.message : "Failed to create project";
      toast({
        title: "Error",
        description: message,
        variant: "error",
      });
    },
  });
}

// Update Project Hook
export function useUpdateProject() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateProjectRequest }) =>
      projectsApi.updateProject(id, data),
    onSuccess: (updatedProject) => {
      // Update the project in the cache
      queryClient.setQueryData(
        projectsKeys.detail(updatedProject.id),
        updatedProject,
      );

      // Invalidate lists to ensure consistency
      queryClient.invalidateQueries({ queryKey: projectsKeys.lists() });

      toast({
        title: "Success",
        description: "Project updated successfully!",
      });
    },
    onError: (error: unknown) => {
      const message =
        error instanceof Error ? error.message : "Failed to update project";
      toast({
        title: "Error",
        description: message,
        variant: "error",
      });
    },
  });
}

// Delete Project Hook
export function useDeleteProject() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: (id: string) => projectsApi.deleteProject(id),
    onSuccess: (_, deletedId) => {
      // Remove from cache
      queryClient.removeQueries({ queryKey: projectsKeys.detail(deletedId) });

      // Invalidate lists
      queryClient.invalidateQueries({ queryKey: projectsKeys.lists() });

      toast({
        title: "Success",
        description: "Project deleted successfully!",
      });
    },
    onError: (error: unknown) => {
      const message =
        error instanceof Error ? error.message : "Failed to delete project";
      toast({
        title: "Error",
        description: message,
        variant: "error",
      });
    },
  });
}

// Import from GitHub Hook
export function useImportFromGitHub() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: (data: ImportGitHubProjectRequest) =>
      projectsApi.importFromGitHub(data),
    onSuccess: (newProject) => {
      queryClient.invalidateQueries({ queryKey: projectsKeys.lists() });
      queryClient.setQueryData(projectsKeys.detail(newProject.id), newProject);

      toast({
        title: "Success",
        description: "Project imported from GitHub successfully!",
      });
    },
    onError: (error: unknown) => {
      const message =
        error instanceof Error
          ? error.message
          : "Failed to import project from GitHub";
      toast({
        title: "Error",
        description: message,
        variant: "error",
      });
    },
  });
}

// Bulk Import from GitHub Hook
export function useBulkImportFromGitHub() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: (repositories: ImportGitHubProjectRequest[]) =>
      projectsApi.importFromGitHubBulk(repositories),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: projectsKeys.lists() });

      toast({
        title: "Success",
        description: `Successfully imported ${result.imported || 0} projects from GitHub!`,
      });
    },
    onError: (error: unknown) => {
      const message =
        error instanceof Error
          ? error.message
          : "Failed to import projects from GitHub";
      toast({
        title: "Error",
        description: message,
        variant: "error",
      });
    },
  });
}
