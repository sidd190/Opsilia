"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  searchProfiles,
  searchProjects,
  type SearchResult,
} from "@/lib/api/search";
import { Button, Separator } from "@repo/ui";
import { Skeleton } from "@repo/ui";
import { TopLoadingBar } from "@/components/ui/top-loading-bar";
import { SearchResultCard } from "./search-result-card";
import { SearchFilters } from "./search-filters";
import { ProfileSidebar } from "@/components/profile/profile-sidebar";
import { parseQuery, isDirectLookup } from "@/lib/utils/query-parser";
import { useAuth } from "@/contexts/auth-context";

interface SearchResultsClientProps {
  query: string;
  type: "profiles" | "projects";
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

  // Determine effective type (auto-detect for direct lookups)
  const parsed = parseQuery(query);
  const effectiveType =
    isDirectLookup(query) && parsed.filters.type === "project"
      ? "projects"
      : isDirectLookup(query) && parsed.filters.type === "profile"
        ? "profiles"
        : type;

  // Ensure type parameter is always in URL and matches query type
  useEffect(() => {
    const currentType = searchParams.get("type");
    if (!currentType || currentType !== effectiveType) {
      const params = new URLSearchParams(searchParams.toString());
      params.set("type", effectiveType);
      router.replace(`/search?${params.toString()}`, { scroll: false });
    }
  }, [searchParams, effectiveType, router]);

  // Fetch search results based on effective type
  const {
    data: searchData,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["search", effectiveType, query, page, perPage],
    queryFn: () =>
      effectiveType === "profiles"
        ? searchProfiles({ q: query, page, per_page: perPage })
        : searchProjects({ q: query, page, per_page: perPage }),
    staleTime: 30000,
  });

  // Fetch counts for the other type (for filter sidebar)
  const otherType = effectiveType === "profiles" ? "projects" : "profiles";
  const { data: otherTypeData } = useQuery({
    queryKey: ["search", otherType, query],
    queryFn: () =>
      otherType === "profiles"
        ? searchProfiles({ q: query, page: 1, per_page: 1 })
        : searchProjects({ q: query, page: 1, per_page: 1 }),
    staleTime: 30000,
  });

  const results = searchData?.results || [];
  const total = searchData?.total || 0;
  const totalPages = searchData?.total_pages || 0;
  const queryTime = searchData?.query_time_ms || 0;

  // Get counts for filter sidebar
  const totalProfiles =
    effectiveType === "profiles" ? total : otherTypeData?.total || 0;
  const totalProjects =
    effectiveType === "projects" ? total : otherTypeData?.total || 0;

  // Check if this is a direct lookup (profile:username or project:name/id)
  useEffect(() => {
    if (isDirectLookup(query) && !isLoading && results.length === 1) {
      const result = results[0];
      if (!result) return;

      const url = result.url;
      if (url?.startsWith("/") && !url.startsWith("//")) {
        if (
          (parsed.filters.type === "profile" &&
            parsed.filters.username &&
            result.type === "profile") ||
          (parsed.filters.type === "project" &&
            parsed.filters.projectUsername &&
            parsed.filters.projectName &&
            result.type === "project")
        ) {
          router.push(url);
        }
      } else if (url) {
        console.warn(
          `Invalid redirect URL detected: ${url}. Only internal paths are allowed.`,
        );
      }
    }
  }, [query, results, isLoading, router, parsed]);

  // Update URL when filters change (without page reload)
  const updateURL = (updates: {
    type?: "profiles" | "projects";
    page?: number;
  }) => {
    const params = new URLSearchParams();
    params.set("q", query);

    // Determine the new type: use updates.type if provided, otherwise preserve current effective type
    const newType = updates.type ?? effectiveType;
    params.set("type", newType);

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

  // Wrapper for SearchFilters onFilterChange - ensures type is always provided
  const handleFilterChange = (updates: { type: "profiles" | "projects" }) => {
    updateURL(updates);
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
            {user && (
              <aside className="w-full lg:w-72 xl:w-80 flex-shrink-0">
                <ProfileSidebar showEditButton={false} />
              </aside>
            )}

            {/* Results Section - Middle */}
            <main className="flex-1 min-w-0">
              {/* Header with count */}
              <div className="flex items-center justify-between mb-4">
                <div>
                  {isLoading ? (
                    <span className="text-sm text-muted-foreground">
                      Searching...
                    </span>
                  ) : error ? (
                    <span className="text-sm text-muted-foreground">
                      Error loading results
                    </span>
                  ) : (
                    <span>
                      <span className="text-base text-white font-medium">
                        {formatResultCount(total)} result
                        {total !== 1 ? "s" : ""}
                      </span>
                      {queryTime > 0 && (
                        <span className="text-sm text-muted-foreground">
                          {" "}
                          ({queryTime} ms)
                        </span>
                      )}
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
                      <div>
                        <span className="text-base text-white font-medium">
                          {formatResultCount(total)} result
                          {total !== 1 ? "s" : ""}
                        </span>
                        {queryTime > 0 && (
                          <span className="text-sm text-muted-foreground ml-2">
                            ({queryTime} ms)
                          </span>
                        )}
                        <span className="text-sm text-muted-foreground mx-2">
                          •
                        </span>
                        <span className="text-sm text-muted-foreground">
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

            {/* Vertical Divider */}
            <Separator orientation="vertical" className="h-auto mx-2" />

            {/* Filter Sidebar - Right */}
            <aside className="w-64 flex-shrink-0">
              <div className="sticky top-6">
                <SearchFilters
                  query={query}
                  type={effectiveType}
                  totalProfiles={totalProfiles}
                  totalProjects={totalProjects}
                  onFilterChange={handleFilterChange}
                />
              </div>
            </aside>
          </div>
        </div>
      </div>
    </>
  );
}
