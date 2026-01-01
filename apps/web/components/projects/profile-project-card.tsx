"use client";

import Link from "next/link";
import { Badge } from "@repo/ui";
import { StarIcon, GitHubLogoIcon } from "@radix-ui/react-icons";
import { type Project } from "@repo/types";

interface ProfileProjectCardProps {
  project: Project;
  username: string;
}

export function ProfileProjectCard({
  project,
  username,
}: ProfileProjectCardProps) {
  const isGitHubProject = project.sourceType === "github";

  return (
    <Link
      href={`/${username}/projects/${project.id}`}
      className="block border border-border rounded-lg p-4 hover:border-[#58a6ff] transition-colors bg-card"
    >
      <div className="flex flex-col gap-2 h-full">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold text-foreground text-base leading-tight line-clamp-2 flex-1">
            {project.name}
          </h3>
          {project.featured && (
            <Badge
              variant="secondary"
              className="bg-yellow-500/10 text-yellow-500 border-yellow-500/20 text-xs flex-shrink-0"
            >
              Featured
            </Badge>
          )}
        </div>

        {project.description && (
          <p className="text-sm text-muted-foreground line-clamp-2 leading-relaxed">
            {project.description}
          </p>
        )}

        {/* Tech Stack */}
        {project.languages.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-auto">
            {project.languages.slice(0, 3).map((lang) => (
              <Badge
                key={lang}
                variant="outline"
                className="text-xs bg-blue-500/10 text-blue-300 border-blue-500/30 px-2 py-0.5"
              >
                {lang}
              </Badge>
            ))}
            {project.languages.length > 3 && (
              <Badge
                variant="outline"
                className="text-xs text-foreground border-border px-2 py-0.5"
              >
                +{project.languages.length - 3}
              </Badge>
            )}
          </div>
        )}

        {/* GitHub Stats */}
        {isGitHubProject && (project.stars || project.forks) && (
          <div className="flex items-center gap-4 text-xs text-muted-foreground mt-1">
            {project.stars !== undefined && project.stars > 0 && (
              <div className="flex items-center gap-1">
                <StarIcon className="h-3 w-3 text-yellow-400" />
                <span>{project.stars}</span>
              </div>
            )}
            {project.forks !== undefined && project.forks > 0 && (
              <div className="flex items-center gap-1">
                <GitHubLogoIcon className="h-3 w-3" />
                <span>{project.forks}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </Link>
  );
}

