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

  async importFromGitHub(data: ImportGitHubProjectRequest): Promise<Project> {
    const response = await apiClient.post<Project>(
      "/projects/import-github",
      data,
    );
    return response.data;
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
