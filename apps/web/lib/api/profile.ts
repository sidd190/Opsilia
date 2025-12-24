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
};
