"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import { Button, useToast } from "@repo/ui";
import {
  useInfiniteWeeklyProjectFeed,
  useCastVote,
  useRemoveVote,
  useVoteStream,
} from "@/lib/hooks/use-project-feed";
import { useAuth } from "@/contexts/auth-context";
import { FeedProjectRow } from "@/components/project-feed/feed-project-row";
import { WeekCountdown } from "@/components/project-feed/week-countdown";
import { InlineSidebar } from "@/components/dashboard/sidebar";
import { Header } from "@/components/dashboard/header";
import {
  getCurrentWeek,
  getWeekDateRange,
  generateWeekNavigation,
} from "@repo/utils";

interface PageParams {
  year: string;
  week: string;
  [key: string]: string | string[];
}

export default function PublicWeeklyFeedPage() {
  const router = useRouter();
  const params = useParams<PageParams>();
  const { user, isLoading: authLoading } = useAuth();
  const { toast } = useToast();

  const year = parseInt(params.year);
  const week = parseInt(params.week);

  const { year: currentYear, week: currentWeek } = getCurrentWeek();
  const [selectedYear, setSelectedYear] = useState(year);
  const [selectedWeek, setSelectedWeek] = useState(week);

  const weekDateRange = getWeekDateRange(selectedYear, selectedWeek);

  // Fetch data with infinite scroll
  const {
    projects,
    isLoading,
    error,
    isVotingEnded,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteWeeklyProjectFeed(selectedYear, selectedWeek);

  const castVoteMutation = useCastVote();
  const removeVoteMutation = useRemoveVote();

  // Intersection observer for infinite scroll
  const loadMoreRef = useRef<HTMLDivElement>(null);

  const handleObserver = useCallback(
    (entries: IntersectionObserverEntry[]) => {
      const target = entries[0];
      if (
        target &&
        target.isIntersecting &&
        hasNextPage &&
        !isFetchingNextPage
      ) {
        fetchNextPage();
      }
    },
    [fetchNextPage, hasNextPage, isFetchingNextPage],
  );

  useEffect(() => {
    const element = loadMoreRef.current;
    if (!element) return;

    const option = { threshold: 0.5 };
    const observer = new IntersectionObserver(handleObserver, option);
    observer.observe(element);

    return () => observer.disconnect();
  }, [handleObserver]);

  // Show toast on vote error
  useEffect(() => {
    if (castVoteMutation.isError) {
      toast({
        title: "Vote failed",
        description:
          castVoteMutation.error?.message || "Please try again later.",
        variant: "error",
      });
    }
  }, [castVoteMutation.isError, castVoteMutation.error, toast]);

  useEffect(() => {
    if (removeVoteMutation.isError) {
      toast({
        title: "Failed to remove vote",
        description:
          removeVoteMutation.error?.message || "Please try again later.",
        variant: "error",
      });
    }
  }, [removeVoteMutation.isError, removeVoteMutation.error, toast]);

  // Real-time vote streaming
  const projectIds = projects?.map((p) => p.id) || [];
  const { voteUpdates, connectionState } = useVoteStream(
    projectIds,
    !isVotingEnded,
    user?.id,
  );

  const weeks = generateWeekNavigation(selectedYear, selectedWeek);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const handleWeekChange = (
    newYear: number,
    newWeek: number,
    isFuture: boolean,
  ) => {
    if (isFuture) return; // Don't allow clicking future weeks

    setSelectedYear(newYear);
    setSelectedWeek(newWeek);
    router.push(`/feed/${newYear}/week/${newWeek}`);
  };

  const scrollWeeks = (direction: "left" | "right") => {
    if (scrollContainerRef.current) {
      const scrollAmount = 300;
      scrollContainerRef.current.scrollBy({
        left: direction === "left" ? -scrollAmount : scrollAmount,
        behavior: "smooth",
      });
    }
  };

  const handleVote = async (projectId: string, hasVoted: boolean) => {
    if (!user) {
      router.push("/auth/login");
      return;
    }

    try {
      if (hasVoted) {
        await removeVoteMutation.mutateAsync({ projectId });
      } else {
        await castVoteMutation.mutateAsync({ projectId });
      }
    } catch (error: any) {
      console.error("Failed to toggle vote:", error);

      // If project not found, refresh the feed to show current state
      if (
        error?.response?.status === 404 ||
        error?.message?.includes("no longer exists")
      ) {
        window.location.reload();
      }
    }
  };

  // Show loading state while auth is being checked
  if (authLoading) {
    return (
      <div className="h-screen bg-background flex items-center justify-center">
        <div className="text-center text-gray-400 py-8">Loading...</div>
      </div>
    );
  }

  return (
    <>
      {user ? (
        <div className="h-screen bg-background flex flex-col overflow-hidden">
          <Header />
          <div className="flex flex-1 overflow-hidden">
            <div className="hidden lg:block lg:w-[265px] lg:overflow-y-auto">
              <InlineSidebar />
            </div>
            <main className="flex-1 overflow-y-auto">
              {/* Header */}
              <div className="bg-background border-b border-border px-6 py-4">
                <div className="flex items-center justify-between">
                  <h1 className="text-2xl font-bold text-foreground">
                    Project Feed
                  </h1>
                  <div className="flex items-center gap-3">
                    <a
                      href="/feed/categories"
                      className="text-foreground hover:underline flex items-center gap-1"
                    >
                      <span>Categories</span>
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
                          d="M9 5l7 7-7 7"
                        />
                      </svg>
                    </a>
                  </div>
                </div>
              </div>

              {/* Week Navigation */}
              <div className="bg-background border-b border-border px-6 py-1.5">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => scrollWeeks("left")}
                    className="p-2 hover:bg-muted rounded flex-shrink-0"
                    aria-label="Scroll left"
                  >
                    <svg
                      className="w-5 h-5 text-gray-400"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M15 19l-7-7 7-7"
                      />
                    </svg>
                  </button>

                  <div
                    ref={scrollContainerRef}
                    className="flex items-center gap-2 overflow-x-auto flex-1 scrollbar-hide scroll-smooth"
                    style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
                  >
                    {weeks.map((week, index) => (
                      <button
                        key={`${week.year}-${week.id}`}
                        data-week={week.id}
                        data-year={week.year}
                        onClick={() =>
                          handleWeekChange(week.year, week.id, week.isFuture)
                        }
                        {...(week.isSelected &&
                        index === weeks.findIndex((w) => w.isSelected)
                          ? { autoFocus: true }
                          : {})}
                        className={`px-3 py-1 rounded-lg whitespace-nowrap transition-colors flex-shrink-0 focus:outline-none ${
                          week.isFuture
                            ? "text-gray-600 opacity-50 cursor-default"
                            : week.isSelected && week.isCurrent
                              ? "dark:bg-[rgb(16,66,37)] dark:text-[rgb(112,207,151)] bg-[rgb(228,245,234)] text-[rgb(34,139,34)]"
                              : week.isSelected && !week.isCurrent
                                ? "dark:bg-[rgb(64,64,64)] bg-[rgb(225,232,240)] text-foreground dark:text-slate-200"
                                : week.isCurrent
                                  ? "text-[rgb(112,207,151)]"
                                  : "text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
                        }`}
                      >
                        {week.label}
                      </button>
                    ))}
                  </div>

                  <button
                    onClick={() => scrollWeeks("right")}
                    className="p-2 hover:bg-muted rounded flex-shrink-0"
                    aria-label="Scroll right"
                  >
                    <svg
                      className="w-5 h-5 text-gray-400"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 5l7 7-7 7"
                      />
                    </svg>
                  </button>
                </div>
              </div>

              {/* Content */}
              <div className="bg-background min-h-screen p-6">
                {/* Week Header */}
                <div className="flex items-start justify-between mb-6">
                  <div>
                    <h2 className="text-4xl font-instrument-serif text-foreground mb-2">
                      {weekDateRange}
                      {selectedYear !== currentYear && (
                        <span className="text-3xl ml-2">({selectedYear})</span>
                      )}
                    </h2>
                    {selectedYear === currentYear &&
                      selectedWeek === currentWeek && <WeekCountdown />}
                  </div>
                  <div className="flex gap-3">
                    <Button
                      variant="outline"
                      className="border-border text-foreground hover:bg-muted"
                      onClick={() =>
                        router.push("/dashboard/developer/feed-projects")
                      }
                    >
                      Manage Your Projects
                    </Button>
                    <Button
                      className="bg-transparent border-2 border-[#00AA00] text-[#00AA00] hover:bg-[#00AA00] hover:text-foreground px-6 py-2 rounded-lg"
                      onClick={() =>
                        router.push("/dashboard/developer/project-feed/submit")
                      }
                    >
                      Submit Project →
                    </Button>
                  </div>
                </div>

                {/* Projects List */}
                <div className="space-y-4">
                  {isLoading ? (
                    <div className="text-center text-gray-400 py-8">
                      Loading projects...
                    </div>
                  ) : error ? (
                    <div className="text-center text-red-400 py-8">
                      Error loading projects
                    </div>
                  ) : !projects ? (
                    <div className="text-center text-gray-400 py-8">
                      Loading projects...
                    </div>
                  ) : projects.length > 0 ? (
                    <>
                      {projects.map((project) => {
                        const hasVoted = project.userVote === "upvote";

                        return (
                          <FeedProjectRow
                            key={project.id}
                            project={project}
                            hasVoted={hasVoted}
                            onVote={handleVote}
                          />
                        );
                      })}

                      {/* Infinite scroll trigger */}
                      {hasNextPage && (
                        <div
                          ref={loadMoreRef}
                          className="py-8 flex justify-center"
                        >
                          {isFetchingNextPage && (
                            <div className="flex items-center gap-2 text-gray-400">
                              <svg
                                className="animate-spin h-5 w-5"
                                xmlns="http://www.w3.org/2000/svg"
                                fill="none"
                                viewBox="0 0 24 24"
                              >
                                <circle
                                  className="opacity-25"
                                  cx="12"
                                  cy="12"
                                  r="10"
                                  stroke="currentColor"
                                  strokeWidth="4"
                                ></circle>
                                <path
                                  className="opacity-75"
                                  fill="currentColor"
                                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                                ></path>
                              </svg>
                              <span>Loading...</span>
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="text-center">
                      {selectedYear === currentYear &&
                      selectedWeek === currentWeek ? (
                        <div className="py-20">
                          <Button
                            className="bg-[#00AA00] text-foreground hover:bg-[#00AA00]/90 text-lg px-8 py-6"
                            onClick={() =>
                              router.push(
                                "/dashboard/developer/project-feed/submit",
                              )
                            }
                          >
                            Be the first to submit a project!
                          </Button>
                        </div>
                      ) : (
                        <div className="flex justify-center -mt-48 select-none pointer-events-none">
                          <img
                            src="/images/whitebug.png"
                            alt="No projects"
                            draggable="false"
                            className="w-[40rem] h-[40rem] object-contain dark:block hidden select-none"
                          />
                          <img
                            src="/images/darkbug.png"
                            alt="No projects"
                            draggable="false"
                            className="w-[40rem] h-[40rem] object-contain dark:hidden block select-none"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </main>
          </div>
        </div>
      ) : (
        <div className="min-h-screen bg-background text-foreground">
          {/* Header */}
          <div className="bg-background border-b border-border px-6 py-4">
            <div className="max-w-7xl mx-auto">
              <div className="flex items-center justify-between">
                <h1 className="text-2xl font-bold text-foreground">
                  Project Feed
                </h1>
                <div className="flex items-center gap-3">
                  <a
                    href="/feed/categories"
                    className="text-foreground hover:underline flex items-center gap-1"
                  >
                    <span>Categories</span>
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
                        d="M9 5l7 7-7 7"
                      />
                    </svg>
                  </a>
                </div>
              </div>
            </div>
          </div>

          {/* Week Navigation */}
          <div className="bg-background border-b border-border px-6 py-1.5">
            <div className="max-w-7xl mx-auto">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => scrollWeeks("left")}
                  className="p-2 hover:bg-muted rounded flex-shrink-0"
                  aria-label="Scroll left"
                >
                  <svg
                    className="w-5 h-5 text-muted-foreground"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M15 19l-7-7 7-7"
                    />
                  </svg>
                </button>

                <div
                  ref={scrollContainerRef}
                  className="flex items-center gap-2 overflow-x-auto flex-1 scrollbar-hide scroll-smooth"
                  style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
                >
                  {weeks.map((week, index) => (
                    <button
                      key={`${week.year}-${week.id}`}
                      data-week={week.id}
                      data-year={week.year}
                      onClick={() =>
                        handleWeekChange(week.year, week.id, week.isFuture)
                      }
                      {...(week.isSelected &&
                      index === weeks.findIndex((w) => w.isSelected)
                        ? { autoFocus: true }
                        : {})}
                      className={`px-3 py-1 rounded-lg whitespace-nowrap transition-colors flex-shrink-0 focus:outline-none ${
                        week.isFuture
                          ? "text-muted-foreground opacity-50 cursor-default"
                          : week.isSelected && week.isCurrent
                            ? "dark:bg-[rgb(16,66,37)] dark:text-[rgb(112,207,151)] bg-[rgb(228,245,234)] text-[rgb(34,139,34)]"
                            : week.isSelected && !week.isCurrent
                              ? "dark:bg-[rgb(64,64,64)] bg-[rgb(225,232,240)] text-foreground dark:text-slate-200"
                              : week.isCurrent
                                ? "text-[rgb(112,207,151)]"
                                : "text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
                      }`}
                    >
                      {week.label}
                    </button>
                  ))}
                </div>

                <button
                  onClick={() => scrollWeeks("right")}
                  className="p-2 hover:bg-muted rounded flex-shrink-0"
                  aria-label="Scroll right"
                >
                  <svg
                    className="w-5 h-5 text-muted-foreground"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M9 5l7 7-7 7"
                    />
                  </svg>
                </button>
              </div>
            </div>
          </div>

          {/* Content */}
          <div className="max-w-7xl mx-auto p-6">
            {/* Week Header */}
            <div className="flex items-start justify-between mb-6">
              <div>
                <h2 className="text-4xl font-instrument-serif text-foreground mb-2">
                  {weekDateRange}
                  {selectedYear !== currentYear && (
                    <span className="text-3xl ml-2">({selectedYear})</span>
                  )}
                </h2>
                {selectedYear === currentYear &&
                  selectedWeek === currentWeek && <WeekCountdown />}
              </div>
            </div>

            {/* Projects List */}
            <div className="space-y-4">
              {isLoading ? (
                <div className="text-center text-gray-400 py-8">
                  Loading projects...
                </div>
              ) : error ? (
                <div className="text-center text-red-400 py-8">
                  Error loading projects
                </div>
              ) : !projects ? (
                <div className="text-center text-gray-400 py-8">
                  Loading projects...
                </div>
              ) : projects.length > 0 ? (
                <>
                  {projects.map((project) => {
                    const hasVoted = project.userVote === "upvote";

                    return (
                      <FeedProjectRow
                        key={project.id}
                        project={project}
                        hasVoted={hasVoted}
                        onVote={handleVote}
                      />
                    );
                  })}

                  {/* Infinite scroll trigger */}
                  {hasNextPage && (
                    <div ref={loadMoreRef} className="py-8 flex justify-center">
                      {isFetchingNextPage && (
                        <div className="flex items-center gap-2 text-gray-400">
                          <svg
                            className="animate-spin h-5 w-5"
                            xmlns="http://www.w3.org/2000/svg"
                            fill="none"
                            viewBox="0 0 24 24"
                          >
                            <circle
                              className="opacity-25"
                              cx="12"
                              cy="12"
                              r="10"
                              stroke="currentColor"
                              strokeWidth="4"
                            ></circle>
                            <path
                              className="opacity-75"
                              fill="currentColor"
                              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                            ></path>
                          </svg>
                          <span>Loading...</span>
                        </div>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <div className="text-center">
                  {selectedYear === currentYear &&
                  selectedWeek === currentWeek ? (
                    <div className="py-20">
                      <Button
                        className="bg-[#00AA00] text-foreground hover:bg-[#00AA00]/90 text-lg px-8 py-6"
                        onClick={() => router.push("/auth/login")}
                      >
                        Sign in to submit a project
                      </Button>
                    </div>
                  ) : (
                    <div className="flex justify-center -mt-48 select-none pointer-events-none">
                      <img
                        src="/images/whitebug.png"
                        alt="No projects"
                        draggable="false"
                        className="w-[40rem] h-[40rem] object-contain dark:block hidden select-none"
                      />
                      <img
                        src="/images/darkbug.png"
                        alt="No projects"
                        draggable="false"
                        className="w-[40rem] h-[40rem] object-contain dark:hidden block select-none"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
