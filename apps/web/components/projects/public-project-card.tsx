"use client";

import Link from "next/link";
import { format } from "date-fns";
import { Card, CardContent, CardHeader, Badge } from "@repo/ui";
import {
  ExternalLinkIcon,
  GitHubLogoIcon,
  StarIcon,
} from "@radix-ui/react-icons";
import { type Project } from "@repo/types";

interface PublicProjectCardProps {
  project: Project;
  username: string;
}

export function PublicProjectCard({
  project,
  username,
}: PublicProjectCardProps) {
  const hasLiveDemo = !!project.url;
  const hasRepository = !!project.repoUrl;
  const isGitHubProject = project.sourceType === "github";

  return (
    <Card className="border-0 rounded-none bg-transparent flex flex-col">
      <CardHeader className="pb-2 px-0 pt-4 flex-shrink-0">
        <div className="flex items-start justify-between">
          <div className="flex-1 min-w-0">
            <div className="flex items-start gap-2 mb-1">
              <Link
                href={`/${username}/projects/${project.id}`}
                className="font-semibold text-[#58a6ff] text-base sm:text-lg leading-tight line-clamp-2 inline-block hover:underline"
              >
                {project.name}
              </Link>
              <div className="flex flex-col gap-1 flex-shrink-0">
                {project.featured && (
                  <Badge
                    variant="secondary"
                    className="bg-yellow-500/10 text-yellow-500 border-yellow-500/20 text-xs"
                  >
                    Featured
                  </Badge>
                )}
              </div>
            </div>

            {project.description && (
              <p className="text-foreground text-sm line-clamp-2 mt-1 leading-relaxed">
                {project.description}
              </p>
            )}
          </div>

          <div className="flex items-center gap-3 flex-shrink-0 text-foreground/70">
            {hasRepository && (
              <a
                href={project.repoUrl!}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-2 py-1 border border-border rounded-md hover:border-[#58a6ff] hover:text-[#58a6ff] transition-colors"
                aria-label={
                  isGitHubProject
                    ? "View repository on GitHub"
                    : "View repository"
                }
              >
                {isGitHubProject ? (
                  <>
                    <GitHubLogoIcon className="h-5 w-5" />
                    <span className="text-xs font-medium">GitHub repo</span>
                  </>
                ) : (
                  <>
                    <ExternalLinkIcon className="h-5 w-5" />
                    <span className="text-xs font-medium">Repository</span>
                  </>
                )}
              </a>
            )}
            {hasLiveDemo && (
              <a
                href={project.url!}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center hover:text-[#58a6ff] transition-colors"
                aria-label="Open live demo"
              >
                <ExternalLinkIcon className="h-5 w-5" />
              </a>
            )}
          </div>
        </div>

        {/* Tech Stack */}
        {project.languages.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-2">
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
      </CardHeader>

      <CardContent className="pt-1 pb-3 px-0 flex-1 flex flex-col gap-2">
        {/* GitHub Stats */}
        {isGitHubProject && (
          <div className="flex items-center gap-4 text-xs text-foreground/70">
            <div className="flex items-center gap-1.5">
              <StarIcon className="h-4 w-4 text-yellow-400" />
              <span className="font-medium">{project.stars ?? 0}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 16 16">
                <path
                  fillRule="evenodd"
                  d="M5 3.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm0 2.122a2.25 2.25 0 10-1.5 0v.878A2.25 2.25 0 005.75 8.5h1.5v2.128a2.251 2.251 0 101.5 0V8.5h1.5a2.25 2.25 0 002.25-2.25v-.878a2.25 2.25 0 10-1.5 0v.878a.75.75 0 01-.75.75h-4.5A.75.75 0 015 6.25v-.878zm3.75 7.378a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm3-8.75a.75.75 0 100-1.5.75.75 0 000 1.5z"
                />
              </svg>
              <span className="font-medium">{project.forks ?? 0}</span>
            </div>
          </div>
        )}

        {/* Project Meta */}
        <div className="text-xs text-foreground/70 mt-auto flex flex-wrap gap-x-4 gap-y-1">
          <span>
            Updated{" "}
            {(() => {
              const dateValue =
                project.lastCommit || project.updatedAt || project.createdAt;
              if (!dateValue) return "Never";
              const date = new Date(dateValue);
              if (isNaN(date.getTime())) return "Never";
              return format(date, "MMMM d, yyyy");
            })()}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
