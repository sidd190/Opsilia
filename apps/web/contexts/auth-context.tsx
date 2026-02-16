"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { authApi, type AuthResponse } from "@/lib/api/auth";
import { authStorage } from "@/lib/utils/auth-storage";
import { type User } from "@repo/types";

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (
    email: string,
    password: string,
    name: string,
    role?: "DEVELOPER" | "EMPLOYER",
  ) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updateUser: (updates: Partial<User>) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Check if user is already logged in
    const storedUser = localStorage.getItem("user");
    const accessToken = authStorage.getAccessToken();

    if (storedUser && accessToken) {
      try {
        const parsedUser = JSON.parse(storedUser);

        // Check for permanently stored username (immutable field)
        const permanentUsername = localStorage.getItem("username");
        if (permanentUsername && !parsedUser.username) {
          parsedUser.username = permanentUsername;
        }

        // Check for permanently stored leetcodeUsername
        const permanentLeetcodeUsername =
          localStorage.getItem("leetcodeUsername");
        if (permanentLeetcodeUsername && !parsedUser.leetcodeUsername) {
          parsedUser.leetcodeUsername = permanentLeetcodeUsername;
        }

        // Transform the stored user to match the User interface
        // Preserve all fields including social links and pronouns
        const fullUser: User = {
          id: parsedUser.id,
          email: parsedUser.email,
          name: parsedUser.name,
          role: parsedUser.role || "DEVELOPER",
          avatar: parsedUser.avatar,
          bio: parsedUser.bio,
          location: parsedUser.location,
          website: parsedUser.website,
          githubId: parsedUser.githubId,
          githubUsername: parsedUser.githubUsername,
          googleId: parsedUser.googleId,
          hasPassword: parsedUser.hasPassword,
          leetcodeUsername: parsedUser.leetcodeUsername,
          emailVerified: parsedUser.emailVerified || false,
          isActive: parsedUser.isActive || true,
          createdAt: parsedUser.createdAt
            ? new Date(parsedUser.createdAt)
            : new Date(),
          updatedAt: parsedUser.updatedAt
            ? new Date(parsedUser.updatedAt)
            : new Date(),
          // Preserve extended fields (they'll be merged into the user object)
          twitter: parsedUser.twitter,
          linkedin: parsedUser.linkedin,
          social3: parsedUser.social3,
          social4: parsedUser.social4,
          pronouns: parsedUser.pronouns,
          username: parsedUser.username,
          developerProfile: parsedUser.developerProfile,
        } as any;
        setUser(fullUser);

        // Fallback: If username or leetcodeUsername is missing from localStorage, fetch once
        const needsFetch =
          (!permanentUsername && !parsedUser.username) ||
          (!permanentLeetcodeUsername && !parsedUser.leetcodeUsername);

        if (needsFetch) {
          // Fetch user data once to get username and leetcodeUsername
          authApi
            .getCurrentUser()
            .then((userData) => {
              const apiUser = userData as Record<string, unknown>;

              // Store username permanently if it exists
              if (apiUser.username && !permanentUsername) {
                localStorage.setItem("username", apiUser.username as string);
              }

              // Store leetcodeUsername permanently if it exists
              if (apiUser.leetcodeUsername && !permanentLeetcodeUsername) {
                localStorage.setItem(
                  "leetcodeUsername",
                  apiUser.leetcodeUsername as string,
                );
              }

              // Update user state with fetched data
              const updatedUser = {
                ...fullUser,
                username: apiUser.username as string | undefined,
                leetcodeUsername: apiUser.leetcodeUsername as
                  | string
                  | undefined,
              };
              setUser(updatedUser);
              localStorage.setItem("user", JSON.stringify(userData));
            })
            .catch((error) => {
              console.error("Error fetching user data for fallback:", error);
            });
        }
      } catch (error) {
        console.error("Error parsing stored user:", error);
        localStorage.removeItem("user");
        authStorage.clearAuth();
      }
    }
    setIsLoading(false);
  }, []);

  const handleAuthResponse = async (response: AuthResponse) => {
    const { accessToken, refreshToken, user } = response;

    try {
      // Use secure auth storage (single source of truth for tokens)
      await authStorage.setTokens({ accessToken, refreshToken });
    } catch (error) {
      console.error("Failed to store authentication tokens:", error);
      // Re-throw to allow caller to handle (e.g., show error to user)
      throw new Error("Failed to complete authentication. Please try again.");
    }
    localStorage.setItem("user", JSON.stringify(user));

    // Transform the API response to match the User interface
    const apiUser = user as Record<string, unknown>;
    const fullUser: User = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: (apiUser.role as User["role"]) || "DEVELOPER",
      avatar: apiUser.avatar as string | undefined,
      bio: apiUser.bio as string | undefined,
      location: apiUser.location as string | undefined,
      website: apiUser.website as string | undefined,
      githubId: apiUser.githubId as string | undefined,
      githubUsername: apiUser.githubUsername as string | undefined,
      googleId: apiUser.googleId as string | undefined,
      hasPassword: (apiUser.hasPassword as boolean) || false,
      leetcodeUsername: apiUser.leetcodeUsername as string | undefined,
      emailVerified: (apiUser.emailVerified as boolean) || false,
      isActive: (apiUser.isActive as boolean) || true,
      createdAt: apiUser.createdAt
        ? new Date(apiUser.createdAt as string)
        : new Date(),
      updatedAt: apiUser.updatedAt
        ? new Date(apiUser.updatedAt as string)
        : new Date(),
      // Preserve extended fields
      twitter: apiUser.twitter as string | undefined,
      linkedin: apiUser.linkedin as string | undefined,
      social3: apiUser.social3 as string | undefined,
      social4: apiUser.social4 as string | undefined,
      pronouns: apiUser.pronouns as string | undefined,
      developerProfile: apiUser.developerProfile as any,
    } as any;

    setUser(fullUser);
  };

  const login = async (email: string, password: string) => {
    const response = await authApi.login({ email, password });
    await handleAuthResponse(response);
  };

  const signup = async (
    email: string,
    password: string,
    name: string,
    role: "DEVELOPER" | "EMPLOYER" = "DEVELOPER",
  ) => {
    const response = await authApi.signup({ email, password, name, role });
    await handleAuthResponse(response);
  };

  const refreshUser = async () => {
    try {
      const userData = await authApi.getCurrentUser();

      // Transform the API response to match the User interface
      const apiUser = userData as Record<string, unknown>;
      const fullUser: User = {
        id: apiUser.id as string,
        email: apiUser.email as string,
        name: apiUser.name as string | undefined,
        role: (apiUser.role as User["role"]) || "DEVELOPER",
        avatar: apiUser.avatar as string | undefined,
        bio: apiUser.bio as string | undefined,
        location: apiUser.location as string | undefined,
        website: apiUser.website as string | undefined,
        githubId: apiUser.githubId as string | undefined,
        githubUsername: apiUser.githubUsername as string | undefined,
        googleId: apiUser.googleId as string | undefined,
        hasPassword: (apiUser.hasPassword as boolean) || false,
        leetcodeUsername: apiUser.leetcodeUsername as string | undefined,
        emailVerified: (apiUser.emailVerified as boolean) || false,
        isActive: (apiUser.isActive as boolean) || true,
        createdAt: apiUser.createdAt
          ? new Date(apiUser.createdAt as string)
          : new Date(),
        updatedAt: apiUser.updatedAt
          ? new Date(apiUser.updatedAt as string)
          : new Date(),
        // Preserve extended fields
        twitter: apiUser.twitter as string | undefined,
        linkedin: apiUser.linkedin as string | undefined,
        social3: apiUser.social3 as string | undefined,
        social4: apiUser.social4 as string | undefined,
        pronouns: apiUser.pronouns as string | undefined,
        username: apiUser.username as string | undefined,
        developerProfile: apiUser.developerProfile as any,
      } as any;

      setUser(fullUser);

      // Update localStorage with fresh user data
      localStorage.setItem("user", JSON.stringify(userData));

      // If username is set, store it permanently in a separate key
      // This ensures username persists even if user data is cleared
      if (fullUser.username) {
        localStorage.setItem("username", fullUser.username);
      }

      // If leetcodeUsername is set, store it permanently in a separate key
      // This ensures leetcodeUsername persists even if user data is cleared
      if (fullUser.leetcodeUsername) {
        localStorage.setItem("leetcodeUsername", fullUser.leetcodeUsername);
      }
    } catch (error) {
      console.error("Error refreshing user:", error);
    }
  };

  const updateUser = (updates: Partial<User>) => {
    if (user) {
      const updatedUser = { ...user, ...updates };
      setUser(updatedUser);
      // Update localStorage as well
      localStorage.setItem("user", JSON.stringify(updatedUser));
    }
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } catch (error) {
      console.error("Logout error:", error);
    } finally {
      // Use secure auth storage (single source of truth for token clearing)
      authStorage.clearAuth();
      localStorage.removeItem("user");

      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: !!user,
        login,
        signup,
        logout,
        refreshUser,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
