import { apiClient } from "./client";
import { type Project } from "@repo/types";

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
  ): Promise<{ imported: number; failed: number }> {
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
): Promise<Project> {
  const API_URL =
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";

  try {
    const response = await fetch(
      `${API_URL}/projects/public/${encodeURIComponent(username)}/${encodeURIComponent(projectId)}`,
      {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
        },
        cache: "no-store", // Don't cache for dynamic content
      },
    );

    if (!response.ok) {
      if (response.status === 404) {
        const error = new Error("Project not found");
        (error as any).status = 404;
        throw error;
      }
      const error = new Error(
        `Failed to fetch project: ${response.statusText}`,
      );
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

/**
 * Get all public projects by username
 */
export async function getPublicProjectsByUsername(
  username: string,
  page: number = 1,
  limit: number = 20,
): Promise<ProjectsResponse> {
  const API_URL =
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";

  try {
    const response = await fetch(
      `${API_URL}/projects/public/${encodeURIComponent(username)}?page=${page}&limit=${limit}`,
      {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
        },
        cache: "no-store",
      },
    );

    if (!response.ok) {
      if (response.status === 404) {
        const error = new Error("User not found");
        (error as any).status = 404;
        throw error;
      }
      const error = new Error(
        `Failed to fetch projects: ${response.statusText}`,
      );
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
