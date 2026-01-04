"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { usePublicProfile } from "@/lib/hooks/use-public-data";
import { PublicProfileView } from "./public-profile-view";
import { PublicProfileSkeleton } from "./public-profile-skeleton";
import { TopLoadingBar } from "@/components/ui/top-loading-bar";

interface PublicProfileClientProps {
  username: string;
}

function ProfileTabs({ username }: { username: string }) {
  const pathname = usePathname();
  const isProjectsPage = pathname?.includes("/projects");

  return (
    <div className="bg-black border-b border-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <nav className="flex gap-8 -mb-px">
          <Link
            href={`/${username}`}
            className={`flex items-center gap-2 py-2 px-1 border-b-2 transition-colors ${
              !isProjectsPage
                ? "border-[#00AA00] text-foreground font-medium"
                : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
            }`}
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
              />
            </svg>
            Profile
          </Link>
          <Link
            href={`/${username}/projects`}
            className={`flex items-center gap-2 py-2 px-1 border-b-2 transition-colors ${
              isProjectsPage
                ? "border-[#00AA00] text-foreground font-medium"
                : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
            }`}
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
              />
            </svg>
            Projects
          </Link>
        </nav>
      </div>
    </div>
  );
}

export function PublicProfileClient({ username }: PublicProfileClientProps) {
  const {
    data: profile,
    isLoading: profileLoading,
    error: profileError,
  } = usePublicProfile(username);

  const isLoading = profileLoading;

  // Loading state with skeleton
  if (isLoading) {
    return (
      <>
        <TopLoadingBar isLoading={isLoading} />
        <div className="min-h-screen bg-background">
          <ProfileTabs username={username} />
          <PublicProfileSkeleton />
        </div>
      </>
    );
  }

  // Error state
  if (profileError) {
    const errorMessage =
      profileError instanceof Error
        ? profileError.message
        : "Failed to load profile";
    const is404 =
      profileError &&
      typeof profileError === "object" &&
      "status" in profileError &&
      profileError.status === 404;

    if (is404) {
      return (
        <div className="min-h-screen bg-background flex items-center justify-center">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-foreground mb-2">
              Profile Not Found
            </h1>
            <p className="text-muted-foreground">
              The requested profile could not be found.
            </p>
          </div>
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-foreground mb-2">
            Error Loading Profile
          </h1>
          <p className="text-muted-foreground">{errorMessage}</p>
        </div>
      </div>
    );
  }

  // Profile not found
  if (!profile) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-foreground mb-2">
            Profile Not Found
          </h1>
          <p className="text-muted-foreground">
            The requested profile could not be found.
          </p>
        </div>
      </div>
    );
  }

  // Success state - show profile
  return (
    <>
      <TopLoadingBar isLoading={false} />
      <div className="min-h-screen bg-background">
        <ProfileTabs username={username} />
        <PublicProfileView profile={profile} />
      </div>
    </>
  );
}
