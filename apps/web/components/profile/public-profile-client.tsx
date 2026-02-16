"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useProfileContext } from "@/app/[username]/layout";
import { PublicProfileView } from "./public-profile-view";
import { PublicProfileSkeleton } from "./public-profile-skeleton";
import { TopLoadingBar } from "@/components/ui/top-loading-bar";
import { ProfileTabs } from "./profile-tabs";

interface PublicProfileClientProps {
  username: string;
}

export function PublicProfileClient({ username }: PublicProfileClientProps) {
  // Use shared profile context from layout
  const { profile, isLoading, error: profileError } = useProfileContext();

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
