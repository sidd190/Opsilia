import { apiClient } from "./client";

export interface Profile {
  id: string;
  userId: string;
  title?: string;
  experience?: number;
  skills: string[];
  targetRoles: string[];
  availability?: string;
  expectedSalary?: number;
  portfolioUrl?: string;
  jobSeekingStatus?: string;
  resumeUrl?: string;
  hireabilityScore: number;
  githubScore: number;
  leetcodeScore: number;
  combinedScore: number;
  githubDataSource: string;
  leetcodeUsername?: string;
  isPremium: boolean;
  user: {
    id: string;
    name?: string;
    email: string;
    avatar?: string;
    bio?: string;
    location?: string;
    website?: string;
    githubUsername?: string;
    leetcodeUsername?: string;
    twitter?: string;
    linkedin?: string;
    social3?: string;
    social4?: string;
    pronouns?: string;
  };
}

export interface UpdateProfileRequest {
  // User fields
  name?: string;
  avatar?: string;
  bio?: string;
  location?: string;
  website?: string;
  twitter?: string;
  linkedin?: string;
  social3?: string;
  social4?: string;
  pronouns?: string;
  githubUsername?: string;
  leetcodeUsername?: string;
  // Developer profile fields
  title?: string;
  experience?: number;
  skills?: string[];
  targetRoles?: string[];
  availability?: string;
  expectedSalary?: number;
  portfolioUrl?: string;
  jobSeekingStatus?: string;
  resumeUrl?: string;
}

export interface UpdateTargetRolesRequest {
  targetRoles: string[];
}

export interface PublicProfile {
  id: string;
  username: string;
  name: string | null;
  avatar: string | null;
  bio: string | null;
  location: string | null;
  website: string | null;
  githubUsername: string | null;
  leetcodeUsername: string | null;
  twitter: string | null;
  linkedin: string | null;
  pronouns: string | null;
  developerProfile: {
    title: string | null;
    experience: number | null;
    skills: string[];
    availability: string | null;
    portfolioUrl: string | null;
    resume: string | null;
    jobSeekingStatus: string | null;
    githubContributions?: {
      totalContributions: number;
      data: Array<{ date: string; count: number; level: number }>;
      streaks: { current: number; longest: number };
      accountCreatedAt: string;
      years: number[];
      organizations?: Array<{
        name: string;
        avatarUrl: string;
        url: string;
        totalContributions: number;
        repositories: Array<{
          name: string;
          url: string;
          contributions: number;
          breakdown?: {
            commits: number;
            prs: number;
            issues: number;
            reviews: number;
          };
        }>;
      }>;
    } | null;
    githubContributionsLastSynced?: Date | null;
    githubStats?: {
      totalCommits: number;
      totalPRs: number;
      totalIssues: number;
      totalReviews: number;
      publicRepos?: number;
      totalStars?: number;
      followers?: number;
      topLanguages?: Array<{ name: string; percentage: number }>;
      topRepos?: Array<{ name: string; stars: number; language: string }>;
    } | null;
    // Leaderboard data (public, non-sensitive)
    combinedScore?: number;
    githubScore?: number;
    leetcodeScore?: number;
    leaderboardRank?: number | null;
    githubRank?: number | null;
    leetcodeRank?: number | null;
    leaderboardPercentile?: number | null;
    githubPercentile?: number | null;
    leetcodePercentile?: number | null;
  } | null;
}

export const profileApi = {
  async getMyProfile(): Promise<Profile> {
    const response = await apiClient.get<Profile>("/profile/me");
    return response.data;
  },

  async getProfile(userId: string): Promise<Profile> {
    const response = await apiClient.get<Profile>(`/profile/${userId}`);
    return response.data;
  },

  async updateProfile(data: UpdateProfileRequest): Promise<Profile> {
    const response = await apiClient.post<Profile>("/profile", data);
    return response.data;
  },

  async updateTargetRoles(data: UpdateTargetRolesRequest): Promise<Profile> {
    const response = await apiClient.patch<Profile>(
      "/profile/target-roles",
      data,
    );
    return response.data;
  },

  async getPublicProfileByUsername(
    username: string,
  ): Promise<PublicProfile | null> {
    const API_URL =
      process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
    try {
      const response = await fetch(
        `${API_URL}/profile/public/${encodeURIComponent(username)}`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
            // No Authorization header - public endpoint
          },
          // Use no-store for dynamic content to avoid caching deleted users
          // This ensures 404s are not cached when users delete their accounts
          cache: "no-store",
        },
      );

      if (!response.ok) {
        if (response.status === 404) {
          return null;
        }
        // Create error with status information
        const error = new Error(
          `Failed to fetch profile: ${response.statusText}`,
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
  },
};
