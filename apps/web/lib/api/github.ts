import { apiClient } from "./client";

export interface GitHubRepository {
  id: number;
  name: string;
  fullName: string;
  description: string | null;
  url: string;
  language: string | null;
  stars: number;
  forks: number;
  isImported: boolean;
}

export interface GitHubReposResponse {
  repos: GitHubRepository[];
  pagination: {
    page: number;
    per_page: number;
    total: number;
    total_pages: number;
  };
}

export interface GitHubReposParams {
  page?: number;
  per_page?: number;
  sort?: "created" | "updated" | "pushed" | "full_name";
}

export const githubApi = {
  /**
   * Initiate GitHub OAuth connection
   * This will redirect to GitHub OAuth page
   */
  connectGitHub(): void {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
    window.location.href = `${apiUrl}/api/auth/github`;
  },

  /**
   * Disconnect GitHub account
   */
  async disconnectGitHub(): Promise<void> {
    const response = await apiClient.delete("/github/disconnect");
    return response.data;
  },

  /**
   * Get user's GitHub repositories
   */
  async getRepositories(
    params?: GitHubReposParams,
  ): Promise<GitHubReposResponse> {
    const searchParams = new URLSearchParams();
    if (params?.page) searchParams.append("page", params.page.toString());
    if (params?.per_page)
      searchParams.append("per_page", params.per_page.toString());
    if (params?.sort) searchParams.append("sort", params.sort);

    const url = `/github/repos${searchParams.toString() ? `?${searchParams.toString()}` : ""}`;
    const response = await apiClient.get<GitHubReposResponse>(url);
    return response.data;
  },
};
