"use client";

import { useState } from "react";
import { useCastVote, useRemoveVote } from "@/lib/hooks/use-project-feed";
import { ProjectFeedProject } from "@/lib/api/project-feed";
import styles from "@/styles/upvote-animation.module.css";

interface ProjectCardProps {
  project: ProjectFeedProject;
  hasVoted?: boolean;
}

export function ProjectCard({ project, hasVoted = false }: ProjectCardProps) {
  const castVoteMutation = useCastVote();
  const removeVoteMutation = useRemoveVote();
  const [showVoteAnimation, setShowVoteAnimation] = useState(false);

  const handleVote = () => {
    const wasVoted = hasVoted;

    if (hasVoted) {
      removeVoteMutation.mutate({ projectId: project.id });
    } else {
      castVoteMutation.mutate({ projectId: project.id });
      // Trigger animation only when voting (not unvoting)
      setShowVoteAnimation(true);
      setTimeout(() => setShowVoteAnimation(false), 1000);
    }
  };

  return (
    <div className="bg-card border border-border rounded-lg p-6 hover:border-primary/50 transition-colors">
      <div className="flex items-start gap-6">
        {/* Rank Badge */}
        {project.weeklyRank && (
          <div className="flex-shrink-0">
            <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
              <span className="text-xl font-bold text-primary">
                #{project.weeklyRank}
              </span>
            </div>
          </div>
        )}

        {/* Project Logo */}
        <div className="flex-shrink-0">
          {project.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={project.logoUrl}
              alt={project.title}
              width={80}
              height={80}
              className="rounded-lg object-cover w-20 h-20"
            />
          ) : (
            <div className="w-20 h-20 bg-gradient-to-br from-purple-500 to-blue-500 rounded-lg flex items-center justify-center">
              <span className="text-2xl">🚀</span>
            </div>
          )}
        </div>

        {/* Project Info */}
        <div className="flex-1 min-w-0">
          {/* User Info */}
          <div className="flex items-center gap-2 mb-2">
            <span className="text-sm text-muted-foreground">
              by @{project.user.username}
            </span>
          </div>

          {/* Title & Tagline */}
          <h3 className="text-xl font-semibold mb-1">{project.title}</h3>
          {project.tagline && (
            <p className="text-muted-foreground mb-4">{project.tagline}</p>
          )}

          {/* Categories */}
          {project.categories.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-3">
              {project.categories.map((category) => (
                <span
                  key={category}
                  className="px-2 py-1 bg-primary/10 text-primary text-xs rounded-md"
                >
                  {category}
                </span>
              ))}
            </div>
          )}

          {/* Tech Stack */}
          {project.techStack.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {project.techStack.slice(0, 5).map((tech) => (
                <span
                  key={tech}
                  className="px-2 py-1 bg-muted text-muted-foreground text-xs rounded-md"
                >
                  {tech}
                </span>
              ))}
              {project.techStack.length > 5 && (
                <span className="text-xs text-muted-foreground">
                  +{project.techStack.length - 5} more
                </span>
              )}
            </div>
          )}
        </div>

        {/* Vote Button */}
        <div className="flex-shrink-0">
          <button
            onClick={handleVote}
            className={`${styles.upvoteButton} ${hasVoted && showVoteAnimation ? styles.upvoted : ""} flex flex-col items-center justify-center gap-1 min-w-[80px] py-3 px-4 rounded-xl border-2 transition-all ${
              hasVoted
                ? "bg-[rgb(0,171,0)] text-white border-[rgb(0,171,0)] hover:bg-[rgb(0,171,0)]/90"
                : "bg-background text-foreground border-border hover:border-[rgb(0,171,0)] hover:text-[rgb(0,171,0)]"
            }`}
          >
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
            <span className="text-lg font-semibold">
              {project.upvotesCount}
            </span>
            {hasVoted && <span className="text-xs">Voted</span>}
          </button>
        </div>
      </div>
    </div>
  );
}
