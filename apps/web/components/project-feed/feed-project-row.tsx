"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ProjectFeedProject } from "@/lib/api/project-feed";
import { useState } from "react";
import styles from "@/styles/upvote-animation.module.css";

interface FeedProjectRowProps {
  project: ProjectFeedProject;
  hasVoted: boolean;
  onVote: (projectId: string, hasVoted: boolean) => void;
  showUsername?: boolean;
  showVoteStatus?: boolean;
  voteCount?: number;
}

export function FeedProjectRow({
  project,
  hasVoted,
  onVote,
  showUsername = false,
  showVoteStatus = false,
  voteCount,
}: FeedProjectRowProps) {
  const router = useRouter();
  const [showVoteAnimation, setShowVoteAnimation] = useState(false);

  const feedHref =
    project.user?.username && project.slug
      ? `/${project.user.username}/feed/${project.slug}`
      : undefined;

  const displayVoteCount = voteCount ?? project.upvotesCount ?? 0;

  const handleVote = (e: React.MouseEvent) => {
    e.stopPropagation();
    const wasVoted = hasVoted;

    onVote(project.id, hasVoted);

    // Trigger animation only when voting (not unvoting)
    if (!wasVoted) {
      setShowVoteAnimation(true);
      setTimeout(() => setShowVoteAnimation(false), 1000);
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => feedHref && router.push(feedHref)}
      onKeyDown={(e) => e.key === "Enter" && feedHref && router.push(feedHref)}
      className="flex items-center gap-2 group cursor-pointer -mx-6 pl-4 pr-6 py-6 bg-background transition-colors hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {/* Rank */}
      <div className="text-2xl font-bold text-foreground w-12 flex-shrink-0 self-center text-center pr-1.5">
        #{project.weeklyRank || "--"}
      </div>

      {/* Card content */}
      <div className="flex-1 flex items-start gap-4 min-w-0">
        {/* Project Logo */}
        <div className="w-24 h-24 bg-muted rounded-xl flex-shrink-0 overflow-hidden">
          {project.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={project.logoUrl}
              alt={project.title}
              width={96}
              height={96}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center">
              <span className="text-2xl">🚀</span>
            </div>
          )}
        </div>

        {/* Project Info */}
        <div className="flex-1 min-w-0">
          {showUsername && (
            <h4 className="text-muted-foreground text-sm mb-1">
              by @{project.user?.username || "Anonymous"}
            </h4>
          )}
          {feedHref ? (
            <Link
              href={feedHref}
              onClick={(e) => e.stopPropagation()}
              className="text-xl font-semibold mb-2 block w-fit text-foreground transition-colors group-hover:underline decoration-foreground"
            >
              {project.title}
            </Link>
          ) : (
            <h3 className="text-xl font-semibold mb-2 text-foreground group-hover:underline decoration-foreground">
              {project.title}
            </h3>
          )}
          {project.tagline && (
            <p className="text-muted-foreground mb-3 text-base">
              {project.tagline}
            </p>
          )}
          {project.categories && project.categories.length > 0 && (
            <p className="text-sm text-muted-foreground">
              {project.categories.join(" • ")}
            </p>
          )}
        </div>

        {/* Upvote Button */}
        <div className="flex flex-col items-center justify-center gap-1 min-w-[4rem] self-center">
          <button
            type="button"
            onClick={handleVote}
            className={`${styles.upvoteButton} ${hasVoted && showVoteAnimation ? styles.upvoted : ""} w-16 h-16 rounded-xl border-2 flex flex-col items-center justify-center transition-all ${
              hasVoted
                ? "bg-[#00AA00] text-white border-[#00AA00] hover:bg-[#00AA00]/90"
                : "bg-background text-foreground border-border hover:border-[#00AA00] hover:text-[#00AA00]"
            }`}
          >
            <svg
              className={`w-6 h-6 ${hasVoted ? "text-white" : "text-muted-foreground"}`}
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
            <span
              className={`font-semibold ${hasVoted ? "text-white" : "text-foreground"}`}
            >
              {displayVoteCount}
            </span>
          </button>
          {showVoteStatus && hasVoted && (
            <span className="text-xs text-[#00AA00]">Voted</span>
          )}
        </div>
      </div>
    </div>
  );
}
