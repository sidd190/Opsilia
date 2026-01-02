"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  searchAll,
  searchProfiles,
  searchProjects,
  type SearchResult,
} from "@/lib/api/search";
import { Button } from "@repo/ui";
import { Skeleton } from "@repo/ui";
import { TopLoadingBar } from "@/components/ui/top-loading-bar";
import { SearchResultCard } from "./search-result-card";
import { SearchFilters } from "./search-filters";
import { PublicProfileSidebar } from "@/components/profile/public-profile-sidebar";
import { parseQuery, isDirectLookup } from "@/lib/utils/query-parser";
import { useAuth } from "@/contexts/auth-context";
import { profileApi } from "@/lib/api/profile";

interface SearchResultsClientProps {
  query: string;
  type?: "profiles" | "projects";
  page: number;
  perPage: number;
}

export function SearchResultsClient({
  query,
  type,
  page,
  perPage,
}: SearchResultsClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();

  // Fetch current user's public profile for sidebar
  const { data: userProfile } = useQuery({
    queryKey: ["publicProfile", user?.username],
    queryFn: () => {
      if (!user?.username) return null;
      return profileApi.getPublicProfileByUsername(user.username);
    },
    enabled: !!user?.username,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Fetch search results
  const {
    data: searchData,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["search", query, type, page, perPage],
    queryFn: () =>
      searchAll({
        q: query,
        type,
        page,
        per_page: perPage,
      }),
    staleTime: 30000, // 30 seconds
  });

  // Fetch separate counts for profiles and projects when type is "all"
  const { data: profilesData } = useQuery({
    queryKey: ["search", "profiles", query],
    queryFn: () =>
      searchProfiles({
        q: query,
        page: 1,
        per_page: 1, // Just need the total count
      }),
    enabled: !type, // Only fetch when type is "all"
    staleTime: 30000,
  });

  const { data: projectsData } = useQuery({
    queryKey: ["search", "projects", query],
    queryFn: () =>
      searchProjects({
        q: query,
        page: 1,
        per_page: 1, // Just need the total count
      }),
    enabled: !type, // Only fetch when type is "all"
    staleTime: 30000,
  });

  const results = searchData?.results || [];
  const total = searchData?.total || 0;
  const totalPages = searchData?.total_pages || 0;
  const queryTime = searchData?.query_time_ms || 0;

  // Get counts for filter sidebar
  const totalProfiles = type === "profiles" ? total : profilesData?.total || 0;
  const totalProjects = type === "projects" ? total : projectsData?.total || 0;
  const totalAll = !type ? total : 0;

  // Check if this is a direct profile lookup (profile:username)
  useEffect(() => {
    if (isDirectLookup(query)) {
      const parsed = parseQuery(query);
      if (
        parsed.filters.type === "profile" &&
        parsed.filters.username &&
        results.length === 1 &&
        results[0]?.type === "profile"
      ) {
        // Redirect to profile page - validate URL to prevent open redirect vulnerability
        const url = results[0].url;
        // Only redirect to internal paths (relative paths starting with '/')
        // This prevents open redirect attacks if the API ever returns external URLs
        if (url && url.startsWith("/") && !url.startsWith("//")) {
          router.push(url);
        } else {
          console.warn(
            `Invalid redirect URL detected: ${url}. Only internal paths are allowed.`,
          );
        }
      }
    }
  }, [query, results, router]);

  // Update URL when filters change (without page reload)
  const updateURL = (updates: {
    type?: "profiles" | "projects" | null;
    page?: number;
  }) => {
    const params = new URLSearchParams();
    params.set("q", query);

    // Determine the effective type: use updates.type if provided, otherwise preserve current
    const effectiveType = updates.type === null ? null : (updates.type ?? type);
    if (effectiveType) {
      params.set("type", effectiveType);
    }

    if (updates.page !== undefined) {
      if (updates.page === 1) {
        params.delete("page");
      } else {
        params.set("page", updates.page.toString());
      }
    } else if (page > 1) {
      // Preserve current page when only type changes (if not resetting to page 1)
      params.set("page", page.toString());
    }

    router.push(`/search?${params.toString()}`, { scroll: false });
  };

  const handlePageChange = (newPage: number) => {
    updateURL({ page: newPage });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Format result count
  const formatResultCount = (count: number) => {
    if (count >= 1000) {
      return `${(count / 1000).toFixed(1)}k`;
    }
    return count.toLocaleString();
  };

  return (
    <>
      <TopLoadingBar isLoading={isLoading} />
      <div className="min-h-screen bg-background">
        <div className="container mx-auto px-4 py-6 max-w-7xl">
          <div className="flex gap-6">
            {/* Profile Sidebar - Left */}
            {userProfile && (
              <aside className="w-full lg:w-72 xl:w-80 flex-shrink-0">
                <PublicProfileSidebar
                  profile={userProfile}
                  showEditButton={false}
                />
              </aside>
            )}

            {/* Results Section - Middle */}
            <main className="flex-1 min-w-0">
              {/* Header with count */}
              <div className="flex items-center justify-between mb-4">
                <div className="text-sm text-muted-foreground">
                  {isLoading ? (
                    <span>Searching...</span>
                  ) : error ? (
                    <span>Error loading results</span>
                  ) : (
                    <span>
                      {formatResultCount(total)} result{total !== 1 ? "s" : ""}
                      {queryTime > 0 && ` (${queryTime} ms)`}
                    </span>
                  )}
                </div>
              </div>

              {/* Loading State */}
              {isLoading && (
                <div className="space-y-4">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div
                      key={i}
                      className="border border-border rounded-lg p-4"
                    >
                      <Skeleton className="h-6 w-3/4 mb-2" />
                      <Skeleton className="h-4 w-full mb-2" />
                      <Skeleton className="h-4 w-5/6" />
                    </div>
                  ))}
                </div>
              )}

              {/* Error State */}
              {error && (
                <div className="text-center py-12">
                  <p className="text-destructive mb-4">
                    Failed to load search results. Please try again.
                  </p>
                  <Button
                    onClick={() => window.location.reload()}
                    variant="outline"
                  >
                    Retry
                  </Button>
                </div>
              )}

              {/* Empty State */}
              {!isLoading && !error && results.length === 0 && (
                <div className="text-center py-12">
                  <p className="text-muted-foreground text-lg mb-2">
                    No results found for &quot;{query}&quot;
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Try adjusting your search query or filters
                  </p>
                </div>
              )}

              {/* Results List */}
              {!isLoading && !error && results.length > 0 && (
                <>
                  <div className="space-y-3 mb-6">
                    {results.map((result) => (
                      <SearchResultCard
                        key={`${result.type}-${result.id}`}
                        result={result}
                      />
                    ))}
                  </div>

                  {/* Pagination - GitHub style */}
                  {totalPages > 1 && (
                    <div className="flex items-center justify-between pt-6 border-t border-border">
                      {/* Result count and page info */}
                      <div className="text-sm text-muted-foreground">
                        <span className="font-medium">
                          {formatResultCount(total)} result
                          {total !== 1 ? "s" : ""}
                        </span>
                        {queryTime > 0 && (
                          <span className="ml-2">({queryTime} ms)</span>
                        )}
                        <span className="mx-2">•</span>
                        <span>
                          Page {page} of {totalPages}
                        </span>
                      </div>

                      {/* Pagination controls */}
                      <div className="flex items-center gap-1">
                        {/* Previous button */}
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handlePageChange(page - 1)}
                          disabled={page === 1}
                          className="h-8 px-3 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          Previous
                        </Button>

                        {/* Page numbers */}
                        <div className="flex items-center gap-1">
                          {(() => {
                            const pages: (number | string)[] = [];
                            const maxVisible = 7; // Show up to 7 page numbers
                            let startPage = 1;
                            let endPage = totalPages;

                            if (totalPages <= maxVisible) {
                              // Show all pages if total is less than max visible
                              for (let i = 1; i <= totalPages; i++) {
                                pages.push(i);
                              }
                            } else {
                              // Show first page
                              pages.push(1);

                              if (page <= 3) {
                                // Near the beginning
                                for (let i = 2; i <= 4; i++) {
                                  pages.push(i);
                                }
                                pages.push("ellipsis-end");
                                pages.push(totalPages);
                              } else if (page >= totalPages - 2) {
                                // Near the end
                                pages.push("ellipsis-start");
                                for (
                                  let i = totalPages - 3;
                                  i <= totalPages;
                                  i++
                                ) {
                                  pages.push(i);
                                }
                              } else {
                                // In the middle
                                pages.push("ellipsis-start");
                                for (let i = page - 1; i <= page + 1; i++) {
                                  pages.push(i);
                                }
                                pages.push("ellipsis-end");
                                pages.push(totalPages);
                              }
                            }

                            return pages.map((pageNum, index) => {
                              if (
                                pageNum === "ellipsis-start" ||
                                pageNum === "ellipsis-end"
                              ) {
                                return (
                                  <span
                                    key={`ellipsis-${index}`}
                                    className="px-2 text-muted-foreground"
                                  >
                                    ...
                                  </span>
                                );
                              }

                              const pageNumber = pageNum as number;
                              const isActive = pageNumber === page;

                              return (
                                <Button
                                  key={pageNumber}
                                  variant={isActive ? "primary" : "outline"}
                                  size="sm"
                                  onClick={() => handlePageChange(pageNumber)}
                                  className={`h-8 min-w-[32px] px-2 text-sm ${
                                    isActive
                                      ? "bg-[#00AA00] text-white hover:bg-[#00AA00]/90"
                                      : "hover:bg-muted"
                                  }`}
                                >
                                  {pageNumber}
                                </Button>
                              );
                            });
                          })()}
                        </div>

                        {/* Next button */}
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handlePageChange(page + 1)}
                          disabled={page >= totalPages}
                          className="h-8 px-3 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          Next
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </main>

            {/* Filter Sidebar - Right */}
            <aside className="w-64 flex-shrink-0">
              <div className="sticky top-6">
                <SearchFilters
                  query={query}
                  type={type}
                  totalProfiles={totalProfiles}
                  totalProjects={totalProjects}
                  totalAll={totalAll}
                  onFilterChange={updateURL}
                />
              </div>
            </aside>
          </div>
        </div>
      </div>
    </>
  );
}
