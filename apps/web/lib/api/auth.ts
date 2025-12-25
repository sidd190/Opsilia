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

/**
 * Request payload for merging accounts
 */
export interface MergeAccountRequest {
  /** Secure merge token received from OAuth callback */
  mergeToken: string;
  /** User confirmation to proceed with merge */
  confirmed: boolean;
}

/**
 * Response from merge status check
 */
export interface MergeStatusResponse {
  /** Whether the merge token is valid and not expired */
  valid: boolean;
  /** Existing account information (if token is valid) */
  existingAccount?: {
    email: string;
    providers: string[];
    createdAt: string;
  };
  /** New provider being linked (if token is valid) */
  newProvider?: "google" | "github";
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

  /**
   * Merge OAuth account with existing account
   *
   * @param data - Merge request with token and confirmation
   * @returns Auth response with tokens and user data
   * @throws Error if merge fails (token invalid, email not verified, etc.)
   *
   * @example
   * ```typescript
   * const response = await authApi.mergeAccount({
   *   mergeToken: "abc123...",
   *   confirmed: true
   * });
   * // Store tokens and redirect to dashboard
   * ```
   */
  async mergeAccount(data: MergeAccountRequest): Promise<AuthResponse> {
    try {
      const response = await apiClient.post<AuthResponse>(
        "/auth/merge-account",
        data,
      );
      return response.data;
    } catch (error: any) {
      // Re-throw with more context if needed
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw error;
    }
  },

  /**
   * Get merge status for a merge token
   *
   * @param token - Merge token to check
   * @returns Merge status with account information if valid
   *
   * @example
   * ```typescript
   * const status = await authApi.getMergeStatus(token);
   * if (status.valid) {
   *   // Show merge dialog with status.existingAccount
   * }
   * ```
   */
  async getMergeStatus(token: string): Promise<MergeStatusResponse> {
    try {
      const response = await apiClient.post<MergeStatusResponse>(
        "/auth/merge-status",
        { token },
      );
      return response.data;
    } catch (error: unknown) {
      // If request fails, token is likely invalid
      // Return invalid status instead of throwing
      if (error && typeof error === "object" && "response" in error) {
        const axiosError = error as { response?: { status?: number } };
        if (
          axiosError.response?.status === 401 ||
          axiosError.response?.status === 404
        ) {
          return { valid: false };
        }
      }
      // Re-throw other errors (network issues, etc.)
      throw error;
    }
  },

  /**
   * Unlink an OAuth provider from the current user's account
   *
   * @param provider - Provider to unlink ('google' or 'github')
   * @returns Success message
   * @throws Error if unlink fails (provider not linked, only auth method, etc.)
   *
   * @example
   * ```typescript
   * await authApi.unlinkProvider('google');
   * ```
   */
  async unlinkProvider(
    provider: "google" | "github",
  ): Promise<{ message: string }> {
    const response = await apiClient.delete<{ message: string }>(
      `/auth/unlink-provider/${provider}`,
    );
    return response.data;
  },

  /**
   * Verify email address with token
   *
   * @param token - Verification token from email link
   * @returns Success message
   * @throws Error if token invalid/expired
   *
   * @example
   * ```typescript
   * await authApi.verifyEmail(token);
   * ```
   */
  async verifyEmail(token: string): Promise<{ message: string }> {
    const response = await apiClient.post<{ message: string }>(
      "/auth/verify-email",
      { token },
    );
    return response.data;
  },

  /**
   * Resend verification email
   *
   * @returns Success message
   * @throws Error if email already verified or rate limited
   *
   * @example
   * ```typescript
   * await authApi.resendVerificationEmail();
   * ```
   */
  async resendVerificationEmail(): Promise<{ message: string }> {
    const response = await apiClient.post<{ message: string }>(
      "/auth/resend-verification",
    );
    return response.data;
  },

  /**
   * Get email verification status
   *
   * @returns Verification status with email and canResend flag
   *
   * @example
   * ```typescript
   * const status = await authApi.getVerificationStatus();
   * if (!status.emailVerified) {
   *   // Show verification prompt
   * }
   * ```
   */
  async getVerificationStatus(): Promise<{
    emailVerified: boolean;
    email: string;
    canResend: boolean;
  }> {
    const response = await apiClient.get<{
      emailVerified: boolean;
      email: string;
      canResend: boolean;
    }>("/auth/verification-status");
    return response.data;
  },

  /**
   * Initiate email change process
   *
   * @param newEmail - New email address to change to
   * @returns Token and success message
   * @throws Error if email invalid or already exists
   *
   * @example
   * ```typescript
   * await authApi.initiateEmailChange("newemail@example.com");
   * ```
   */
  async initiateEmailChange(newEmail: string): Promise<{
    token: string;
    message: string;
  }> {
    const response = await apiClient.post<{
      token: string;
      message: string;
    }>("/auth/change-email", { newEmail });
    return response.data;
  },

  /**
   * Confirm email change with token
   *
   * @param token - Email change token from verification email
   * @returns Success message
   * @throws Error if token invalid/expired
   *
   * @example
   * ```typescript
   * await authApi.confirmEmailChange(token);
   * ```
   */
  async confirmEmailChange(token: string): Promise<{ message: string }> {
    const response = await apiClient.post<{ message: string }>(
      "/auth/confirm-email-change",
      { token },
    );
    return response.data;
  },
};
