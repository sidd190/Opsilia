import { apiClient } from "./client";

export interface CreateProjectData {
  title: string;
  tagline?: string;
  description: string;
  categories: string[];
  techStack: string[];
  websiteUrl?: string;
  githubUrl?: string;
}

export interface ProjectFeedProject {
  id: string;
  slug: string;
  title: string;
  tagline?: string;
  description: string;
  categories: string[];
  techStack: string[];
  websiteUrl?: string;
  githubUrl?: string;
  logoUrl: string;
  imageUrls: string[];
  weekYear: number;
  weekNumber: number;
  upvotesCount: number;
  weeklyRank?: number;
  votingEndsAt?: string;
  createdAt: string;
  userVote?: "upvote" | null; // User's vote state from backend
  user: {
    username?: string;
    name?: string;
  };
}

export interface WeeklyFeedResponse {
  projects: ProjectFeedProject[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
  isVotingEnded: boolean;
}

export interface VoteResponse {
  success: boolean;
  newCount: number;
  vote: any;
  isVotingEnded?: boolean;
  weeklyRank?: number;
}

export const projectFeedApi = {
  // Create a new project (asynchronous with queue)
  async createProject(
    data: CreateProjectData,
    files: { logo: File; screenshots: File[] },
  ): Promise<{ jobId: string; status: string }> {
    const formData = new FormData();

    // Add text data - send arrays as JSON strings
    formData.append("title", data.title);
    if (data.tagline) formData.append("tagline", data.tagline);
    formData.append("description", data.description);
    formData.append("categories", JSON.stringify(data.categories));
    formData.append("techStack", JSON.stringify(data.techStack));
    if (data.websiteUrl) formData.append("websiteUrl", data.websiteUrl);
    if (data.githubUrl) formData.append("githubUrl", data.githubUrl);

    // Add files with specific field names
    formData.append("logo", files.logo);
    files.screenshots.forEach((screenshot) => {
      formData.append("screenshots", screenshot);
    });

    // Let axios automatically set Content-Type with boundary for multipart/form-data
    const response = await apiClient.post(
      "/opsilia-project-feed/projects",
      formData,
      {
        timeout: 30000, // 30 seconds for initial submission
      },
    );

    return response.data;
  },

  // Poll submission status
  async getSubmissionStatus(jobId: string): Promise<{
    id: string;
    state: "waiting" | "active" | "completed" | "failed";
    progress: number;
    result?: {
      success: boolean;
      project: {
        id: string;
        slug: string;
        title: string;
        username: string;
      };
    };
    failedReason?: string;
  }> {
    const response = await apiClient.get(
      `/opsilia-project-feed/submission-status/${jobId}`,
    );
    return response.data;
  },

  // Submit project with polling
  async submitProjectWithPolling(
    data: CreateProjectData,
    files: { logo: File; screenshots: File[] },
    onProgress?: (progress: number, state: string) => void,
  ): Promise<any> {
    // 1. Submit project
    const { jobId } = await this.createProject(data, files);

    // 2. Poll for completion
    const maxAttempts = 60; // 60 seconds max wait
    const pollInterval = 1000; // Poll every 1 second

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, pollInterval));

      const status = await this.getSubmissionStatus(jobId);

      // Update progress callback
      if (onProgress) {
        onProgress(status.progress || 0, status.state);
      }

      if (status.state === "completed" && status.result) {
        return status.result;
      }

      if (status.state === "failed") {
        throw new Error(status.failedReason || "Project submission failed");
      }
    }

    throw new Error("Project submission timed out");
  },

  // Get weekly feed
  async getWeeklyFeed(
    year: number,
    week: number,
    page: number = 1,
    techStack?: string[],
  ): Promise<WeeklyFeedResponse> {
    const params = new URLSearchParams({
      page: page.toString(),
    });

    if (techStack && techStack.length > 0) {
      techStack.forEach((tech) => params.append("techStack", tech));
    }

    const response = await apiClient.get(
      `/opsilia-project-feed/feed/${year}/week/${week}?${params.toString()}`,
    );

    return response.data;
  },

  // Get current week feed
  async getCurrentWeekFeed(
    page: number = 1,
    techStack?: string[],
  ): Promise<WeeklyFeedResponse> {
    const params = new URLSearchParams({
      page: page.toString(),
    });

    if (techStack && techStack.length > 0) {
      techStack.forEach((tech) => params.append("techStack", tech));
    }

    const response = await apiClient.get(
      `/opsilia-project-feed/feed/current?${params.toString()}`,
    );
    return response.data;
  },

  // Get project details
  async getProject(projectId: string): Promise<ProjectFeedProject> {
    const response = await apiClient.get(
      `/opsilia-project-feed/projects/${projectId}`,
    );
    return response.data;
  },

  // Vote on a project
  async voteOnProject(projectId: string): Promise<VoteResponse> {
    const response = await apiClient.post(
      `/opsilia-project-feed/projects/${projectId}/vote`,
    );
    return response.data;
  },

  // Remove vote from a project
  async removeVoteFromProject(projectId: string): Promise<VoteResponse> {
    const response = await apiClient.delete(
      `/opsilia-project-feed/projects/${projectId}/vote`,
    );
    return response.data;
  },

  // Get vote status for a project
  async getVoteStatus(
    projectId: string,
  ): Promise<{ hasVoted: boolean; votedAt?: string }> {
    const response = await apiClient.get(
      `/opsilia-project-feed/projects/${projectId}/vote-status`,
    );
    return response.data;
  },

  // Search projects
  async searchProjects(
    query: string,
    filters: {
      techStack?: string[];
      weekYear?: number;
      weekNumber?: number;
      page?: number;
      limit?: number;
    } = {},
  ): Promise<{
    projects: ProjectFeedProject[];
    totalCount: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const params = new URLSearchParams();
    params.append("q", query);

    if (filters.techStack && filters.techStack.length > 0) {
      filters.techStack.forEach((tech) => params.append("techStack", tech));
    }

    if (filters.weekYear) {
      params.append("weekYear", filters.weekYear.toString());
    }

    if (filters.weekNumber) {
      params.append("weekNumber", filters.weekNumber.toString());
    }

    if (filters.page) {
      params.append("page", filters.page.toString());
    }

    if (filters.limit) {
      params.append("limit", filters.limit.toString());
    }

    const response = await apiClient.get(
      `/opsilia-project-feed/search?${params.toString()}`,
    );
    return response.data;
  },

  // Get project by username and slug
  async getProjectBySlug(
    username: string,
    slug: string,
  ): Promise<ProjectFeedProject> {
    const response = await apiClient.get(
      `/opsilia-project-feed/users/${username}/feed/${slug}`,
    );
    return response.data;
  },

  // Get user's own projects
  async getMyProjects(): Promise<ProjectFeedProject[]> {
    const response = await apiClient.get("/opsilia-project-feed/my-projects");
    return response.data;
  },

  // Update project
  async updateProject(
    projectId: string,
    data: Partial<CreateProjectData>,
  ): Promise<ProjectFeedProject> {
    const response = await apiClient.post(
      `/opsilia-project-feed/projects/${projectId}/update`,
      data,
    );
    return response.data;
  },

  // Delete project
  async deleteProject(projectId: string): Promise<{ success: boolean }> {
    const response = await apiClient.delete(
      `/opsilia-project-feed/projects/${projectId}`,
    );
    return response.data;
  },
};
