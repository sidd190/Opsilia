import { apiClient } from "./client";

export interface LoginRequest {
  email: string;
  password: string;
}

export interface SignupRequest {
  email: string;
  password: string;
  name: string;
  role: "DEVELOPER" | "EMPLOYER";
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    email: string;
    name: string;
    role?: string;
    avatar?: string;
    bio?: string;
    location?: string;
    website?: string;
    githubId?: string;
    githubUsername?: string;
    emailVerified?: boolean;
    isActive?: boolean;
    createdAt?: string;
    updatedAt?: string;
  };
}

export interface RefreshTokenRequest {
  refreshToken: string;
}

export const authApi = {
  async login(data: LoginRequest): Promise<AuthResponse> {
    const response = await apiClient.post<AuthResponse>("/auth/login", data);
    return response.data;
  },

  async signup(data: SignupRequest): Promise<AuthResponse> {
    const response = await apiClient.post<AuthResponse>("/auth/signup", data);
    return response.data;
  },

  async refreshToken(data: RefreshTokenRequest): Promise<AuthResponse> {
    const response = await apiClient.post<AuthResponse>("/auth/refresh", data);
    return response.data;
  },

  async getCurrentUser(): Promise<Record<string, unknown>> {
    const response = await apiClient.get("/auth/me");
    return response.data;
  },

  async logout(): Promise<void> {
    await apiClient.post("/auth/logout");
  },
};
