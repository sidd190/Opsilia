"use client";

import { Skeleton } from "@repo/ui";

export function PublicProfileSkeleton() {
  return (
    <div
      className="min-h-screen bg-background"
      role="status"
      aria-label="Loading profile"
      aria-busy="true"
    >
      <span className="sr-only">Loading profile...</span>
      <div className="p-4 sm:p-6">
        <div className="max-w-7xl mx-auto flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-8">
          {/* Sidebar Skeleton */}
          <aside className="w-full lg:w-72 xl:w-80 flex-shrink-0">
            <div className="w-full max-w-sm mx-auto space-y-4">
              {/* Avatar */}
              <div className="flex items-center gap-3 sm:flex-col sm:items-center sm:gap-4">
                <Skeleton className="w-20 h-20 sm:w-28 sm:h-28 md:w-48 md:h-48 lg:w-64 lg:h-64 rounded-full" />
                <div className="space-y-1 text-left sm:text-center flex-1 sm:flex-none">
                  <Skeleton className="h-6 w-32 sm:w-40 mx-auto mb-2" />
                  <Skeleton className="h-4 w-24 sm:w-28 mx-auto" />
                </div>
              </div>

              {/* Bio */}
              <div className="space-y-2">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
                <Skeleton className="h-4 w-4/6" />
              </div>

              {/* Location */}
              <Skeleton className="h-4 w-32" />

              {/* Social Links */}
              <div className="flex gap-2">
                <Skeleton className="h-8 w-8 rounded" />
                <Skeleton className="h-8 w-8 rounded" />
                <Skeleton className="h-8 w-8 rounded" />
              </div>

              {/* Developer Profile Info */}
              <div className="space-y-3 pt-4 border-t border-border">
                <Skeleton className="h-5 w-24" />
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-4 w-28" />
              </div>

              {/* Leaderboard Card Skeleton */}
              <div className="space-y-4">
                <Skeleton className="h-6 w-28" />
                <div className="bg-gradient-to-br from-gray-900 to-gray-800 dark:from-gray-900 dark:to-gray-800 border border-gray-700 rounded-lg p-4">
                  <div className="space-y-3">
                    {/* Header with navigation */}
                    <div className="flex items-center justify-between">
                      <div className="space-y-2">
                        <Skeleton className="h-5 w-28" />
                        <Skeleton className="h-4 w-24" />
                      </div>
                      <div className="flex space-x-2">
                        <Skeleton className="w-8 h-8 rounded-full" />
                        <Skeleton className="w-8 h-8 rounded-full" />
                      </div>
                    </div>

                    {/* Rank and Score Display */}
                    <div className="flex items-center space-x-6 py-2">
                      <Skeleton className="w-10 h-10" />
                      <div className="space-y-2">
                        <Skeleton className="h-10 w-20" />
                        <Skeleton className="h-4 w-24" />
                      </div>
                    </div>

                    {/* Button */}
                    <Skeleton className="h-12 w-full rounded-lg" />
                  </div>
                </div>
              </div>
            </div>
          </aside>

          {/* Main Content Skeleton */}
          <main className="flex-1 min-w-0">
            <div className="space-y-6">
              {/* Skills Section */}
              <div>
                <Skeleton className="h-6 w-20 mb-3" />
                <div className="flex flex-wrap gap-2">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Skeleton key={i} className="h-8 w-20 rounded-full" />
                  ))}
                </div>
              </div>

              {/* Experience Section */}
              <div>
                <Skeleton className="h-6 w-24 mb-3" />
                <Skeleton className="h-4 w-16" />
              </div>

              {/* Activity Overview Combined Skeleton */}
              <div className="bg-[rgb(25,25,28)] border border-border rounded-md p-4">
                {/* Organization badges */}
                <div className="flex flex-wrap gap-2 mb-4">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-8 w-28 rounded-lg" />
                  ))}
                </div>

                <div className="flex gap-6">
                  {/* Left: Radar chart skeleton */}
                  <div className="flex-shrink-0">
                    <Skeleton className="h-5 w-32 mb-3" />
                    <Skeleton className="w-[350px] h-[350px] rounded-full" />
                  </div>

                  {/* Divider */}
                  <div className="w-px bg-gray-700" />

                  {/* Right: Organizations skeleton */}
                  <div className="flex-1 min-w-[300px]">
                    <Skeleton className="h-5 w-48 mb-3" />
                    <div className="space-y-3">
                      <Skeleton className="h-4 w-full" />
                      <div className="space-y-2">
                        {[1, 2, 3, 4, 5].map((i) => (
                          <Skeleton key={i} className="h-10 w-full rounded" />
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Projects Section */}
              <section className="mt-8">
                <div className="flex items-center justify-between mb-4">
                  <Skeleton className="h-6 w-24" />
                  <Skeleton className="h-4 w-20" />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {[1, 2, 3, 4, 5, 6].map((i) => (
                    <div
                      key={i}
                      className="bg-card border border-border rounded-lg p-4"
                    >
                      <Skeleton className="h-5 w-3/4 mb-3" />
                      <Skeleton className="h-4 w-full mb-2" />
                      <Skeleton className="h-4 w-5/6 mb-4" />
                      <div className="flex gap-2 mb-3">
                        <Skeleton className="h-5 w-16 rounded" />
                        <Skeleton className="h-5 w-16 rounded" />
                      </div>
                      <Skeleton className="h-9 w-full rounded" />
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
