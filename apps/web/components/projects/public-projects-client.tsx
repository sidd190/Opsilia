"use client";

import Link from "next/link";
import { usePublicProjects } from "@/lib/hooks/use-public-data";
import { PublicProjectCard } from "./public-project-card";
import { Button, Skeleton } from "@repo/ui";
import { TopLoadingBar } from "@/components/ui/top-loading-bar";

interface PublicProjectsClientProps {
  username: string;
  currentPage: number;
}

export function PublicProjectsClient({
  username,
  currentPage,
}: PublicProjectsClientProps) {
  const {
    data: result,
    isLoading,
    error,
  } = usePublicProjects(username, currentPage, 20);

  // Loading state with skeleton
  if (isLoading) {
    return (
      <>
        <TopLoadingBar isLoading={isLoading} />
        <div className="min-h-screen bg-background">
          <div className="container mx-auto px-4 py-8">
            <div className="mb-6">
              <Skeleton className="h-6 w-32 mb-4" />
              <Skeleton className="h-8 w-48 mb-2" />
              <Skeleton className="h-4 w-32" />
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
        <div className="container mx-auto px-4 py-8">
          <div className="mb-6">
            <Link
              href={`/${username}`}
              className="inline-flex items-center text-muted-foreground hover:text-foreground transition-colors mb-4"
            >
              ← Back to Profile
            </Link>
            <h1 className="text-3xl font-bold text-foreground">
              Projects by {username}
            </h1>
            {result.meta.total > 0 && (
              <p className="text-muted-foreground mt-2">
                {result.meta.total} project{result.meta.total !== 1 ? "s" : ""}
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
                          currentPage - 1 > 1 ? `?page=${currentPage - 1}` : ""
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
        </div>
      </div>
    </>
  );
}
