import { apiClient } from "./client";
import { type Project } from "@repo/types";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";

/**
 * Public project with additional user and readme fields
 * This matches what the API returns for public project endpoints
 */
export type PublicProject = Project & {
  user?: {
    id: string;
    name: string | null;
    username: string | null;
    avatar: string | null;
  };
  readme?: string | null;
};

/**
 * Shared helper function for fetching public API endpoints with consistent error handling
 */
async function fetchPublicAPI<T>(
  endpoint: string,
  notFoundMessage: string,
): Promise<T> {
  try {
    const response = await fetch(`${API_URL}${endpoint}`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
      cache: "no-store",
    });

    if (!response.ok) {
      if (response.status === 404) {
        const error = new Error(notFoundMessage);
        (error as any).status = 404;
        throw error;
      }
      const error = new Error(`Failed to fetch: ${response.statusText}`);
      (error as any).status = response.status;
      throw error;
    }

    return await response.json();
  } catch (error) {
    // Re-throw with status if it's a fetch error
    if (error instanceof Error && !("status" in error)) {
      // Network or other fetch errors (including JSON parsing errors)
      (error as any).status = 0; // 0 indicates network error
    }
    throw error;
  }
}

export interface ProjectsResponse {
  data: Project[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface CreateProjectRequest {
  name: string;
  description?: string;
  url?: string;
  repoUrl?: string;
  demoUrl?: string;
  languages?: string[];
  technologies?: string[];
  images?: string[];
  videoUrl?: string;
}

export interface UpdateProjectRequest {
  name?: string;
  description?: string;
  url?: string;
  repoUrl?: string;
  demoUrl?: string;
  languages?: string[];
  technologies?: string[];
  status?: "ACTIVE" | "COMPLETED" | "ARCHIVED";
}

export interface ImportGitHubProjectRequest {
  repositoryId: number;
  repositoryName: string;
  owner: string;
  customName?: string;
  customDescription?: string;
  importReadme?: boolean;
}

export const projectsApi = {
  async getProjects(params?: {
    page?: number;
    limit?: number;
    userId?: string;
    status?: string;
  }): Promise<ProjectsResponse> {
    const response = await apiClient.get<ProjectsResponse>("/projects", {
      params,
    });
    return response.data;
  },

  async getProject(id: string): Promise<Project> {
    const response = await apiClient.get<Project>(`/projects/${id}`);
    return response.data;
  },

  async createProject(data: CreateProjectRequest): Promise<Project> {
    const response = await apiClient.post<Project>("/projects", data);
    return response.data;
  },

  async updateProject(
    id: string,
    data: UpdateProjectRequest,
  ): Promise<Project> {
    const response = await apiClient.put<Project>(`/projects/${id}`, data);
    return response.data;
  },

  async deleteProject(id: string): Promise<void> {
    await apiClient.delete(`/projects/${id}`);
  },

  async importFromGitHubBulk(
    repositories: ImportGitHubProjectRequest[],
  ): Promise<{ 
    imported: Project[]; 
    failed: Array<{ repositoryId: number; error: string }>;
    summary: { total: number; successful: number; failed: number };
  }> {
    const response = await apiClient.post("/projects/import-github/bulk", {
      repositories,
    });
    return response.data;
  },
};

/**
 * Get public project by username and project ID
 */
export async function getPublicProjectByUsernameAndId(
  username: string,
  projectId: string,
): Promise<PublicProject> {
  return fetchPublicAPI<PublicProject>(
    `/projects/public/${encodeURIComponent(username)}/${encodeURIComponent(projectId)}`,
    "Project not found",
  );
}

/**
 * Get all public projects by username
 */
export async function getPublicProjectsByUsername(
  username: string,
  page: number = 1,
  limit: number = 20,
): Promise<ProjectsResponse> {
  return fetchPublicAPI<ProjectsResponse>(
    `/projects/public/${encodeURIComponent(username)}?page=${page}&limit=${limit}`,
    "User not found",
  );
}
