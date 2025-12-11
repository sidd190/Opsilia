import { apiClient } from "./client";
import type { User } from "@repo/types";

export interface UpdateUserRequest {
  name?: string;
  bio?: string;
  location?: string;
  website?: string;
  avatar?: string;
}

export const usersApi = {
  async getUser(id: string): Promise<User> {
    const response = await apiClient.get<User>(`/users/${id}`);
    return response.data;
  },

  async updateUser(id: string, data: UpdateUserRequest): Promise<User> {
    const response = await apiClient.patch<User>(`/users/${id}`, data);
    return response.data;
  },
};
