import { apiClient } from "./client";

export interface UsernameStatus {
  username: string | null;
  source: "GITHUB" | "CUSTOM" | null;
  canSet: boolean;
  isImmutable: boolean;
  githubUsername: string | null;
}

export interface UsernameAvailability {
  available: boolean;
  username: string;
  error?: string;
  suggestions?: string[];
}

export interface SetUsernameRequest {
  username?: string;
  source?: "github" | "custom";
}

export interface SetUsernameResponse {
  success: boolean;
  username: string;
  source: string;
  message: string;
}

export const usernameApi = {
  async getStatus(): Promise<UsernameStatus> {
    const response = await apiClient.get<UsernameStatus>(
      "/users/username/status",
    );
    return response.data;
  },

  async checkAvailability(username: string): Promise<UsernameAvailability> {
    const response = await apiClient.get<UsernameAvailability>(
      "/users/username/check",
      {
        params: { username },
      },
    );
    return response.data;
  },

  async setUsername(
    username: string | undefined,
    source: "github" | "custom",
  ): Promise<SetUsernameResponse> {
    const response = await apiClient.post<SetUsernameResponse>(
      "/users/username",
      {
        username,
        source,
      },
    );
    return response.data;
  },
};
