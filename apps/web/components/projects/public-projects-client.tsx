"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { usePublicProjects } from "@/lib/hooks/use-public-data";
import { useProfileContext } from "@/app/[username]/layout";
import { PublicProjectCard } from "./public-project-card";
import { PublicProfileSidebar } from "@/components/profile/public-profile-sidebar";
import { ProfileTabs } from "@/components/profile/profile-tabs";
import { Button, Skeleton } from "@repo/ui";
import { TopLoadingBar } from "@/components/ui/top-loading-bar";
import { useAuth } from "@/contexts/auth-context";

interface PublicProjectsClientProps {
  username: string;
  currentPage: number;
}

export function PublicProjectsClient({
  username,
  currentPage,
}: PublicProjectsClientProps) {
  const { user } = useAuth();
  const {
    data: result,
    isLoading,
    error,
  } = usePublicProjects(username, currentPage, 20);

  // Use shared profile context from layout
  const {
    profile,
    isLoading: profileLoading,
    error: profileError,
  } = useProfileContext();

  const isOwnProfile = user?.username === username;

  // Loading state with skeleton - only show loading for projects, not sidebar
  if (isLoading) {
    return (
      <>
        <TopLoadingBar isLoading={isLoading} />
        <div className="min-h-screen bg-background">
          <ProfileTabs username={username} />
          <div className="p-4 sm:p-6">
            <div className="max-w-7xl mx-auto">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-8">
                {/* Sidebar - show immediately if profile is loaded */}
                {profile && (
                  <aside className="w-full lg:w-72 xl:w-80 flex-shrink-0">
                    <PublicProfileSidebar
                      profile={profile}
                      showEditButton={isOwnProfile}
                    />
                  </aside>
                )}
                {/* Show skeleton only if profile is still loading */}
                {profileLoading && !profile && (
                  <aside className="w-full lg:w-72 xl:w-80 flex-shrink-0">
                    <Skeleton className="h-64 w-full mb-4" />
                  </aside>
                )}
                <div className="flex-1 min-w-0">
                  <div className="mb-6">
                    <Skeleton className="h-6 w-32 mb-4" />
                  </div>
                  <div className="divide-y divide-border">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <div key={i} className="py-6">
                        <Skeleton className="h-6 w-3/4 mb-2" />
                        <Skeleton className="h-4 w-full mb-2" />
                        <Skeleton className="h-4 w-5/6 mb-4" />
                        <div className="flex gap-2">
                          <Skeleton className="h-6 w-16 rounded" />
                          <Skeleton className="h-6 w-16 rounded" />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </>
    );
  }

  // Error state
  if (error) {
    const errorMessage =
      error instanceof Error ? error.message : "Failed to load projects";
    const is404 =
      error &&
      typeof error === "object" &&
      "status" in error &&
      error.status === 404;

    if (is404) {
      return (
        <div className="min-h-screen bg-background flex items-center justify-center">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-foreground mb-2">
              Projects Not Found
            </h1>
            <p className="text-muted-foreground">
              The requested projects could not be found.
            </p>
          </div>
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-foreground mb-2">
            Error Loading Projects
          </h1>
          <p className="text-muted-foreground">{errorMessage}</p>
        </div>
      </div>
    );
  }

  // Handle profile error (non-blocking - still show projects if available)
  // Profile errors are handled gracefully by not showing the sidebar
  // Log profile errors for debugging
  if (profileError && !profileLoading) {
    console.warn("Failed to load profile:", profileError);
  }

  // No result
  if (!result) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-foreground mb-2">
            Projects Not Found
          </h1>
          <p className="text-muted-foreground">
            The requested projects could not be found.
          </p>
        </div>
      </div>
    );
  }

  // Success state
  return (
    <>
      <TopLoadingBar isLoading={false} />
      <div className="min-h-screen bg-background">
        <ProfileTabs username={username} />
        <div className="p-4 sm:p-6">
          <div className="max-w-7xl mx-auto">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-8">
              {/* Sidebar - matches existing profile page layout */}
              {profile && (
                <aside className="w-full lg:w-72 xl:w-80 flex-shrink-0">
                  <PublicProfileSidebar
                    profile={profile}
                    showEditButton={isOwnProfile}
                  />
                </aside>
              )}

              {/* Main content */}
              <main className="flex-1 min-w-0">
                <div className="mb-6">
                  {result.meta.total > 0 && (
                    <p className="text-muted-foreground">
                      {result.meta.total} project
                      {result.meta.total !== 1 ? "s" : ""}
                    </p>
                  )}
                </div>

                {result.data.length > 0 ? (
                  <>
                    <div className="divide-y divide-border">
                      {result.data.map((project) => (
                        <PublicProjectCard
                          key={project.id}
                          project={project}
                          username={username}
                        />
                      ))}
                    </div>

                    {/* Pagination */}
                    {result.meta.totalPages > 1 && (
                      <div className="flex items-center justify-between mt-8 pt-6 border-t border-border">
                        <div className="text-sm text-muted-foreground">
                          Page {result.meta.page} of {result.meta.totalPages} (
                          {result.meta.total} total)
                        </div>

                        <div className="flex gap-2">
                          {currentPage > 1 && (
                            <Link
                              href={`/${username}/projects${
                                currentPage - 1 > 1
                                  ? `?page=${currentPage - 1}`
                                  : ""
                              }`}
                            >
                              <Button variant="outline">Previous</Button>
                            </Link>
                          )}
                          {currentPage < result.meta.totalPages && (
                            <Link
                              href={`/${username}/projects?page=${currentPage + 1}`}
                            >
                              <Button variant="outline">Next</Button>
                            </Link>
                          )}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="text-center py-12">
                    <p className="text-muted-foreground">
                      No projects found for {username}
                    </p>
                  </div>
                )}
              </main>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
