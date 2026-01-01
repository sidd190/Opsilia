"use client";

import {
  usePublicProfile,
  usePublicProjects,
} from "@/lib/hooks/use-public-data";
import { PublicProfileView } from "./public-profile-view";
import { PublicProfileSkeleton } from "./public-profile-skeleton";
import { TopLoadingBar } from "@/components/ui/top-loading-bar";

interface PublicProfileClientProps {
  username: string;
}

export function PublicProfileClient({ username }: PublicProfileClientProps) {
  const {
    data: profile,
    isLoading: profileLoading,
    error: profileError,
  } = usePublicProfile(username);

  const {
    data: projectsResult,
    isLoading: projectsLoading,
    error: projectsError,
  } = usePublicProjects(username, 1, 6);

  const isLoading = profileLoading || projectsLoading;

  // Loading state with skeleton
  if (isLoading) {
    return (
      <>
        <TopLoadingBar isLoading={isLoading} />
        <PublicProfileSkeleton />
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

  // Success state - show profile with projects
  return (
    <>
      <TopLoadingBar isLoading={false} />
      <PublicProfileView
        profile={profile}
        projects={projectsResult?.data || []}
        totalProjects={projectsResult?.meta.total || 0}
        projectsError={projectsError}
      />
    </>
  );
}
