"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  usePublicProjects,
  usePublicProfile,
} from "@/lib/hooks/use-public-data";
import { PublicProjectCard } from "./public-project-card";
import { PublicProfileSidebar } from "@/components/profile/public-profile-sidebar";
import { Button, Skeleton } from "@repo/ui";
import { TopLoadingBar } from "@/components/ui/top-loading-bar";
import { useAuth } from "@/contexts/auth-context";

interface PublicProjectsClientProps {
  username: string;
  currentPage: number;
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

  const {
    data: profile,
    isLoading: profileLoading,
    error: profileError,
  } = usePublicProfile(username);

  const isOwnProfile = user?.username === username;

  // Loading state with skeleton
  if (isLoading || profileLoading) {
    return (
      <>
        <TopLoadingBar isLoading={isLoading || profileLoading} />
        <div className="min-h-screen bg-background">
          <ProfileTabs username={username} />
          <div className="p-4 sm:p-6">
            <div className="max-w-7xl mx-auto">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-8">
                <aside className="w-full lg:w-72 xl:w-80 flex-shrink-0">
                  <Skeleton className="h-64 w-full mb-4" />
                </aside>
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
