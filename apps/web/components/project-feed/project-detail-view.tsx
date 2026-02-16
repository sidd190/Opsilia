"use client";

import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";
import {
  Button,
  useToast,
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui";
import { useCastVote, useRemoveVote } from "@/lib/hooks/use-project-feed";
import { useEffect, useState, useRef } from "react";
import { getVoteStreamClient } from "@/lib/sse/vote-stream-client";
import {
  getCurrentWeek,
  isCurrentWeek as checkIsCurrentWeek,
} from "@repo/utils";
import styles from "@/styles/upvote-animation.module.css";

export default function ProjectDetailView({
  project: initialProject,
  prevProject,
  nextProject,
}: {
  project: any;
  prevProject?: { username: string; slug: string } | null;
  nextProject?: { username: string; slug: string } | null;
}) {
  const router = useRouter();
  const { user } = useAuth();
  const { toast } = useToast();
  const castVoteMutation = useCastVote();
  const removeVoteMutation = useRemoveVote();

  // Local state to track real-time updates
  const [project, setProject] = useState(initialProject);

  // Update project state when initialProject changes (on refetch)
  useEffect(() => {
    setProject(initialProject);
  }, [initialProject]);

  const [selectedImageIndex, setSelectedImageIndex] = useState<number | null>(
    null,
  );
  const [showFullDescription, setShowFullDescription] = useState(false);
  const [isDescriptionClamped, setIsDescriptionClamped] = useState(false);
  const [showPrevTooltip, setShowPrevTooltip] = useState(false);
  const [showNextTooltip, setShowNextTooltip] = useState(false);
  const [showVoteAnimation, setShowVoteAnimation] = useState(false);
  const descriptionRef = useRef<HTMLParagraphElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const imageRefs = useRef<(HTMLDivElement | null)[]>([]);
  const touchStartX = useRef<number>(0);
  const touchEndX = useRef<number>(0);

  // Check if description is clamped
  useEffect(() => {
    const checkClamped = () => {
      if (descriptionRef.current) {
        const isClamped =
          descriptionRef.current.scrollHeight >
          descriptionRef.current.clientHeight;
        setIsDescriptionClamped(isClamped);
      }
    };

    checkClamped();
    window.addEventListener("resize", checkClamped);
    return () => window.removeEventListener("resize", checkClamped);
  }, [project.description]);

  const isOwner = user?.id === project.userId;
  const hasVoted = project.userVote === "upvote";

  // Check if project is from current week
  const isCurrentWeek = () => {
    if (!project.weekYear || !project.weekNumber) return false;
    return checkIsCurrentWeek(project.weekYear, project.weekNumber);
  };

  // Calculate week date range (matching feed page logic)
  const getWeekDateRange = () => {
    if (!project.weekYear || !project.weekNumber) {
      return { label: "Day Rank", isCurrentWeek: false };
    }

    const current = getCurrentWeek();
    const isCurrentWeek =
      project.weekYear === current.year && project.weekNumber === current.week;

    if (isCurrentWeek) {
      return { label: "This Week's Rank", isCurrentWeek: true };
    }

    // Calculate week start (Monday) and end (Sunday)
    const firstDayOfYear = new Date(project.weekYear, 0, 1);
    const daysOffset = (project.weekNumber - 1) * 7;
    const weekStart = new Date(
      firstDayOfYear.getTime() + daysOffset * 24 * 60 * 60 * 1000,
    );

    // Adjust to Monday (start of week)
    const dayOfWeek = weekStart.getDay();
    const diff = dayOfWeek === 0 ? -6 : 1 - dayOfWeek; // If Sunday, go back 6 days, else go to Monday
    weekStart.setDate(weekStart.getDate() + diff);

    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6); // Sunday

    const formatDate = (date: Date) => {
      const months = [
        "Jan",
        "Feb",
        "Mar",
        "Apr",
        "May",
        "Jun",
        "Jul",
        "Aug",
        "Sep",
        "Oct",
        "Nov",
        "Dec",
      ];
      return `${months[date.getMonth()]} ${date.getDate()}`;
    };

    return {
      label: `Ranking from ${formatDate(weekStart)} - ${formatDate(weekEnd)}`,
      isCurrentWeek: false,
    };
  };

  const weekInfo = getWeekDateRange();

  // Handle swipe gestures in modal
  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    if (touch) touchStartX.current = touch.clientX;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    if (touch) touchEndX.current = touch.clientX;
  };

  const handleTouchEnd = () => {
    if (!project.imageUrls || selectedImageIndex === null) return;

    const swipeThreshold = 50;
    const diff = touchStartX.current - touchEndX.current;

    if (Math.abs(diff) > swipeThreshold) {
      if (diff > 0 && selectedImageIndex < project.imageUrls.length - 1) {
        // Swipe left - next image
        setSelectedImageIndex(selectedImageIndex + 1);
      } else if (diff < 0 && selectedImageIndex > 0) {
        // Swipe right - previous image
        setSelectedImageIndex(selectedImageIndex - 1);
      }
    }
  };

  // Track visible image on scroll (for future pagination dots if needed)
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container || !project.imageUrls || project.imageUrls.length === 0)
      return;

    const handleScroll = () => {
      // Find which image is most centered in the viewport
      let closestIndex = 0;
      let minDistance = Infinity;

      imageRefs.current.forEach((ref, index) => {
        if (ref) {
          const rect = ref.getBoundingClientRect();
          const containerRect = container.getBoundingClientRect();
          const imageCenter = rect.left + rect.width / 2;
          const containerCenter = containerRect.left + containerRect.width / 2;
          const distance = Math.abs(imageCenter - containerCenter);

          if (distance < minDistance) {
            minDistance = distance;
            closestIndex = index;
          }
        }
      });
    };

    container.addEventListener("scroll", handleScroll);
    handleScroll(); // Initial call
    return () => container.removeEventListener("scroll", handleScroll);
  }, [project.imageUrls]);

  // Real-time vote streaming for this project
  useEffect(() => {
    const client = getVoteStreamClient();

    const unsubscribe = client.subscribe(
      { projectIds: [project.id] },
      (update) => {
        // Update vote count and user vote status
        setProject((prev: any) => {
          const newProject = {
            ...prev,
            upvotesCount: update.voteCount,
          };

          // Update userVote status if this is the current user's action
          if (user?.id && update.userId === user.id) {
            newProject.userVote = update.action === "vote" ? "upvote" : null;
          }

          return newProject;
        });
      },
      (error) => {
        console.error("Vote stream error:", error);
      },
    );

    return () => unsubscribe();
  }, [project.id, user?.id]);

  // Show error toast if vote fails
  useEffect(() => {
    if (castVoteMutation.error) {
      toast({
        title: "Vote failed",
        description:
          castVoteMutation.error instanceof Error
            ? castVoteMutation.error.message
            : "Failed to cast vote",
        variant: "error",
      });
    }
  }, [castVoteMutation.error, toast]);

  useEffect(() => {
    if (removeVoteMutation.error) {
      toast({
        title: "Unvote failed",
        description:
          removeVoteMutation.error instanceof Error
            ? removeVoteMutation.error.message
            : "Failed to remove vote",
        variant: "error",
      });
    }
  }, [removeVoteMutation.error, toast]);

  const handleVote = async () => {
    if (!user) {
      router.push("/auth/login");
      return;
    }

    // Optimistic update
    const previousProject = { ...project };
    const wasVoted = hasVoted;

    setProject((prev: any) => ({
      ...prev,
      userVote: hasVoted ? null : "upvote",
      upvotesCount: hasVoted
        ? (prev.upvotesCount || 1) - 1
        : (prev.upvotesCount || 0) + 1,
    }));

    // Trigger animation only when voting (not unvoting)
    if (!wasVoted) {
      setShowVoteAnimation(true);
      setTimeout(() => setShowVoteAnimation(false), 1000);
    }

    try {
      if (hasVoted) {
        await removeVoteMutation.mutateAsync({ projectId: project.id });
      } else {
        await castVoteMutation.mutateAsync({ projectId: project.id });
      }
    } catch (error: any) {
      console.error("Failed to toggle vote:", error);

      // Rollback on error
      setProject(previousProject);
      setShowVoteAnimation(false);

      // If project not found, refresh to show current state
      if (
        error?.response?.status === 404 ||
        error?.message?.includes("no longer exists")
      ) {
        window.location.reload();
      }
    }
  };

  const tabs = [
    "Overview",
    "Reviews",
    "Alternatives",
    "Built with",
    "Team",
    "Awards",
    "More",
  ];

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Image Modal */}
      {selectedImageIndex !== null && project.imageUrls && (
        <div
          className="fixed inset-0 bg-black/90 z-50 flex flex-col items-center justify-center p-4"
          onClick={() => setSelectedImageIndex(null)}
        >
          <button
            className="absolute top-4 right-4 text-white hover:text-gray-300 z-10"
            onClick={() => setSelectedImageIndex(null)}
          >
            <svg
              className="w-8 h-8"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>

          {/* Navigation Arrows - Outside Image (Hidden on Mobile) */}
          {project.imageUrls.length > 1 && (
            <>
              {selectedImageIndex > 0 && (
                <button
                  className="hidden md:block absolute left-8 top-1/2 -translate-y-1/2 text-white hover:text-gray-300 transition-colors z-10"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedImageIndex(selectedImageIndex - 1);
                  }}
                >
                  <svg
                    className="w-10 h-10"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M15 19l-7-7 7-7"
                    />
                  </svg>
                </button>
              )}

              {selectedImageIndex < project.imageUrls.length - 1 && (
                <button
                  className="hidden md:block absolute right-8 top-1/2 -translate-y-1/2 text-white hover:text-gray-300 transition-colors z-10"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedImageIndex(selectedImageIndex + 1);
                  }}
                >
                  <svg
                    className="w-10 h-10"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M9 5l7 7-7 7"
                    />
                  </svg>
                </button>
              )}
            </>
          )}

          <div
            className="relative max-w-4xl w-full max-h-[80vh]"
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
          >
            <img
              src={project.imageUrls[selectedImageIndex]}
              alt={`Screenshot ${selectedImageIndex + 1}`}
              className="w-full h-auto max-h-[80vh] object-contain rounded-lg"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        </div>
      )}

      {/* Header Section */}
      <div className="px-6 py-4 md:py-6">
        <div className="flex flex-col md:flex-row md:items-start gap-6">
          {/* Left: Logo + Title & Tagline grouped */}
          <div className="flex flex-col min-w-0">
            <div className="flex gap-4 items-center">
              {project.logoUrl && (
                <img
                  src={project.logoUrl}
                  alt={project.title}
                  className="w-16 h-16 md:w-20 md:h-20 rounded-xl object-cover flex-shrink-0"
                />
              )}
              <div className="min-w-0 flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2 gap-y-1">
                  <h1 className="text-2xl md:text-3xl font-bold text-foreground">
                    {project.title}
                  </h1>
                  {isCurrentWeek() && (
                    <span className="px-2 py-1 bg-pink-500 text-white text-xs rounded whitespace-nowrap">
                      Launched this week
                    </span>
                  )}
                </div>
                {project.tagline && (
                  <p className="text-lg md:text-xl text-muted-foreground font-medium">
                    {project.tagline}
                  </p>
                )}
              </div>
            </div>

            {/* Categories below logo + title row */}
            {project.categories && project.categories.length > 0 && (
              <div className="flex items-center gap-2 mt-6">
                <svg
                  className="w-4 h-4 text-muted-foreground flex-shrink-0"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z"
                  />
                </svg>
                <span className="text-sm text-muted-foreground">
                  {project.categories.slice(0, 3).join(" • ")}
                </span>
              </div>
            )}

            {/* Description */}
            {project.description && (
              <div className="mt-5 overflow-hidden">
                <p
                  ref={descriptionRef}
                  className={`text-base text-muted-foreground leading-relaxed break-words overflow-wrap-anywhere ${!showFullDescription ? "line-clamp-2" : ""}`}
                >
                  {project.description}
                </p>
                {isDescriptionClamped && (
                  <button
                    onClick={() => setShowFullDescription(!showFullDescription)}
                    className="text-sm text-foreground hover:underline mt-2"
                  >
                    {showFullDescription ? "see less" : "see more"}
                  </button>
                )}
              </div>
            )}

            {/* Visit Website Button - Below Description */}
            {project.websiteUrl && (
              <div className="mt-4">
                <Button
                  variant="outline"
                  className="border-border text-foreground hover:bg-muted text-sm"
                  onClick={() => window.open(project.websiteUrl, "_blank")}
                >
                  <svg
                    className="w-4 h-4 mr-2"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                    />
                  </svg>
                  Visit website
                </Button>
              </div>
            )}

            {/* Screenshots Gallery - Horizontal Scroll (left of sidebar) */}
            {project.imageUrls && project.imageUrls.length > 0 && (
              <div className="mt-6 relative">
                <div
                  ref={scrollContainerRef}
                  className="flex gap-3 overflow-x-auto pb-4 scrollbar-hide snap-x snap-mandatory"
                >
                  {project.imageUrls.map((url: string, index: number) => (
                    <div
                      key={index}
                      ref={(el) => {
                        imageRefs.current[index] = el;
                      }}
                      className="flex-shrink-0 snap-start"
                    >
                      <img
                        src={url}
                        alt={`Screenshot ${index + 1}`}
                        className="w-[280px] sm:w-[350px] md:w-[420px] h-auto rounded-xl object-cover cursor-pointer hover:opacity-90 transition-opacity"
                        onClick={() => setSelectedImageIndex(index)}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right: Rank & Actions Card + Sidebar Info */}
          <div className="flex-shrink-0 md:ml-auto w-full md:w-[260px]">
            <div className="space-y-4">
              <div className="bg-muted/30 rounded-2xl p-4">
                {/* Rank Display with Share Button */}
                <div className="mb-4 flex items-start justify-between">
                  <div>
                    <div className="text-4xl font-bold text-foreground mb-1">
                      #{project.weeklyRank || "--"}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {weekInfo.label}
                    </div>
                  </div>

                  {/* Share Button - Small Icon */}
                  <button className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-background border border-border transition-colors">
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
                        d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"
                      />
                    </svg>
                  </button>
                </div>

                {/* Navigation Arrows */}
                <div className="flex gap-2 mb-4">
                  <div className="relative flex-1">
                    <button
                      disabled={!prevProject}
                      className={`w-full flex items-center justify-center py-2.5 rounded-xl transition-colors border border-border ${
                        prevProject
                          ? "bg-background hover:bg-muted text-foreground cursor-pointer"
                          : "bg-muted text-muted-foreground cursor-not-allowed opacity-50"
                      }`}
                      onClick={() =>
                        prevProject &&
                        router.push(
                          `/${prevProject.username}/feed/${prevProject.slug}`,
                        )
                      }
                      onMouseEnter={() => setShowPrevTooltip(true)}
                      onMouseLeave={() => setShowPrevTooltip(false)}
                    >
                      <svg
                        className="w-5 h-5"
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
                    {showPrevTooltip && (
                      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-1.5 bg-black text-white text-xs rounded whitespace-nowrap z-10">
                        {prevProject
                          ? "Go to previous project"
                          : "No previous project"}
                        <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-px">
                          <div className="border-4 border-transparent border-t-black"></div>
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="relative flex-1">
                    <button
                      disabled={!nextProject}
                      className={`w-full flex items-center justify-center py-2.5 rounded-xl transition-colors border border-border ${
                        nextProject
                          ? "bg-background hover:bg-muted text-foreground cursor-pointer"
                          : "bg-muted text-muted-foreground cursor-not-allowed opacity-50"
                      }`}
                      onClick={() =>
                        nextProject &&
                        router.push(
                          `/${nextProject.username}/feed/${nextProject.slug}`,
                        )
                      }
                      onMouseEnter={() => setShowNextTooltip(true)}
                      onMouseLeave={() => setShowNextTooltip(false)}
                    >
                      <svg
                        className="w-5 h-5"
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
                    {showNextTooltip && (
                      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-1.5 bg-black text-white text-xs rounded whitespace-nowrap z-10">
                        {nextProject ? "Go to next project" : "No next project"}
                        <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-px">
                          <div className="border-4 border-transparent border-t-black"></div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Upvote Button */}
                <button
                  onClick={handleVote}
                  disabled={
                    castVoteMutation.isPending || removeVoteMutation.isPending
                  }
                  className={`${styles.upvoteButton} ${hasVoted && showVoteAnimation ? styles.upvoted : ""} w-full py-3.5 rounded-xl font-semibold transition-all text-sm ${
                    hasVoted
                      ? "bg-[rgb(0,171,0)] text-white border-2 border-[rgb(0,171,0)] hover:bg-[rgb(0,171,0)]/90"
                      : "bg-background text-foreground border-2 border-border hover:border-[rgb(0,171,0)] hover:text-[rgb(0,171,0)]"
                  }`}
                >
                  <div className="flex items-center justify-center gap-2">
                    <svg
                      className="w-5 h-5"
                      fill={hasVoted ? "currentColor" : "none"}
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M5 15l7-7 7 7"
                      />
                    </svg>
                    <span>
                      {hasVoted ? "Upvoted" : "Upvote"} •{" "}
                      {project.upvotesCount || 0} votes
                    </span>
                  </div>
                </button>
              </div>

              {/* Company / Project Info & Tech Stack */}
              <div className="space-y-4">
                {/* Created By */}
                {project.user && (
                  <div className="space-y-3">
                    <h3 className="font-semibold text-foreground text-base">
                      Created By
                    </h3>
                    <a
                      href={`/${project.user.username}`}
                      className="flex items-center gap-3 text-foreground hover:text-[rgb(0,171,0)] transition-colors"
                    >
                      <Avatar className="w-8 h-8 flex-shrink-0">
                        <AvatarImage
                          src={project.user.avatar}
                          alt={project.user.username}
                        />
                        <AvatarFallback className="bg-[#00AA00] text-white text-sm">
                          {project.user.username.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <span className="text-[15px] font-medium truncate">
                        {project.user.username}
                      </span>
                    </a>
                  </div>
                )}

                {/* Company Info */}
                {project.websiteUrl && (
                  <div className="space-y-3">
                    <h3 className="font-semibold text-foreground text-base">
                      Company Info
                    </h3>
                    <a
                      href={project.websiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-3 text-muted-foreground hover:text-foreground transition-colors text-[15px]"
                    >
                      <svg
                        className="w-5 h-5 flex-shrink-0"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                        />
                      </svg>
                      <span className="truncate">
                        {new URL(project.websiteUrl).hostname}
                      </span>
                    </a>
                  </div>
                )}

                {/* Project Info */}
                <div className="space-y-3">
                  <h3 className="font-semibold text-foreground text-base">
                    {project.title} Info
                  </h3>
                  {project.weekYear && project.weekNumber && (
                    <div className="flex items-center gap-3 text-muted-foreground text-[15px]">
                      <svg
                        className="w-5 h-5 flex-shrink-0"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M13 10V3L4 14h7v7l9-11h-7z"
                        />
                      </svg>
                      <span>Launched in {project.weekYear}</span>
                    </div>
                  )}
                </div>

                {/* Tech Stack */}
                {project.techStack && project.techStack.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="font-semibold text-foreground text-base">
                      Built with
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {project.techStack.map((tech: string) => (
                        <span
                          key={tech}
                          className="px-3 py-1.5 bg-muted text-foreground rounded-md text-sm"
                        >
                          {tech}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* (Content Area reserved for future sections) */}
    </div>
  );
}
