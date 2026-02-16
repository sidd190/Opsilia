"use client";

import { use } from "react";
import { useAuth } from "@/contexts/auth-context";
import { Header } from "@/components/dashboard/header";
import { LandingHeader } from "@/components/landing/header";
import { EmailVerificationBanner } from "@/components/auth/email-verification-banner";
import { usePublicProfile } from "@/lib/hooks/use-public-data";
import { createContext, useContext } from "react";
import type { PublicProfile } from "@/lib/api/profile";

// Create a context to share profile data across pages
interface ProfileContextType {
  profile: PublicProfile | null;
  isLoading: boolean;
  error: Error | null;
}

const ProfileContext = createContext<ProfileContextType | null>(null);

export function useProfileContext() {
  const context = useContext(ProfileContext);
  if (!context) {
    throw new Error(
      "useProfileContext must be used within ProfileContext.Provider",
    );
  }
  return context;
}

export default function UsernameLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ username: string }>;
}) {
  const { user, isLoading: authLoading } = useAuth();

  // Unwrap the params promise
  const { username } = use(params);

  // Fetch profile data once at layout level
  const {
    data: profile,
    isLoading: profileLoading,
    error: profileError,
  } = usePublicProfile(username);

  // Show loading state to prevent flash of wrong header
  if (authLoading) {
    return (
      <div className="min-h-screen bg-background">
        <div className="flex items-center justify-center min-h-screen">
          <div className="text-muted-foreground">Loading...</div>
        </div>
      </div>
    );
  }

  // Provide profile data to all child pages
  const profileContextValue: ProfileContextType = {
    profile: profile || null,
    isLoading: profileLoading,
    error: profileError as Error | null,
  };

  // Show dashboard header if user is logged in (regardless of whose profile they're viewing)
  if (user) {
    return (
      <ProfileContext.Provider value={profileContextValue}>
        <div className="h-screen bg-background flex flex-col overflow-hidden">
          <Header />
          <EmailVerificationBanner />
          <main className="flex-1 overflow-auto">{children}</main>
        </div>
      </ProfileContext.Provider>
    );
  }

  // Show landing header only when user is NOT logged in (for public profiles)
  return (
    <ProfileContext.Provider value={profileContextValue}>
      <div className="min-h-screen flex flex-col" data-landing-header>
        <LandingHeader />
        <main className="flex-1">{children}</main>
      </div>
    </ProfileContext.Provider>
  );
}
