"use client";

import Link from "next/link";
import { type SearchResult } from "@/lib/api/search";
import { Badge } from "@repo/ui";
import { sanitizeHighlightHtml } from "@/lib/utils/html-sanitizer";

interface ProjectSearchResultCardProps {
  result: SearchResult;
}

export function ProjectSearchResultCard({
  result,
}: ProjectSearchResultCardProps) {
  const projectName = result.metadata.name || result.title;
  const projectNameHighlighted =
    result.metadata.nameHighlighted || result.titleHighlighted;
  const description = result.description || "";
  const descriptionHighlighted = result.descriptionHighlighted;
  const readmeSnippet = result.readmeSnippet || "";
  const readmeSnippetHighlighted = result.readmeSnippetHighlighted;
  const username = result.metadata.username || "";
  const stars = result.metadata.stars ?? 0;
  const forks = result.metadata.forks ?? 0;
  const languages = result.metadata.languages || [];
  const hasReadmeMatch = !!readmeSnippetHighlighted; // Only show highlighted README if it matched search

  // Render highlighted text with sanitization to prevent XSS
  const renderHighlightedText = (
    text: string | undefined,
    fallback: string,
  ) => {
    if (!text) return fallback;
    // Sanitize HTML to only allow <mark> tags before rendering
    const sanitized = sanitizeHighlightHtml(text);
    return <span dangerouslySetInnerHTML={{ __html: sanitized }} />;
  };

  return (
    <Link
      href={result.url}
      className="block border border-border rounded-md p-4 hover:bg-muted/50 hover:border-[#00AA00]/50 transition-all duration-150 active:bg-muted group"
    >
      <div className="flex items-start gap-4">
        {/* Project Icon */}
        <div className="flex-shrink-0 mt-0.5">
          <svg
            className="w-6 h-6 text-purple-600 dark:text-purple-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
            />
          </svg>
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          {/* Title with owner (GitHub style: owner/repo) */}
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <h3 className="text-base font-semibold text-foreground leading-tight">
              {username ? (
                <>
                  <span className="text-muted-foreground">{username}/</span>
                  <span className="text-[#58a6ff] group-hover:underline">
                    {renderHighlightedText(projectNameHighlighted, projectName)}
                  </span>
                </>
              ) : (
                <span className="text-[#58a6ff] group-hover:underline">
                  {renderHighlightedText(projectNameHighlighted, projectName)}
                </span>
              )}
            </h3>
            {/* Type badge */}
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20">
              Project
            </span>
          </div>

          {/* Description with highlights */}
          {description && (
            <div className="text-sm text-muted-foreground mb-2 line-clamp-2">
              {renderHighlightedText(descriptionHighlighted, description)}
            </div>
          )}

          {/* README snippet with highlights (when README matches search) */}
          {hasReadmeMatch && readmeSnippetHighlighted && (
            <div className="text-sm text-muted-foreground mb-2 line-clamp-2 border-l-2 border-[#00AA00]/30 pl-3">
              <div className="flex items-center gap-1 mb-1">
                <svg
                  className="w-3 h-3 text-muted-foreground"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                  />
                </svg>
                <span className="text-xs font-medium text-muted-foreground">
                  README
                </span>
              </div>
              {renderHighlightedText(readmeSnippetHighlighted, readmeSnippet)}
            </div>
          )}

          {/* Metadata */}
          <div className="flex items-center gap-4 flex-wrap mt-2 text-xs text-muted-foreground">
            {stars > 0 && (
              <span className="flex items-center gap-1">
                <svg
                  className="w-4 h-4"
                  fill="currentColor"
                  viewBox="0 0 16 16"
                >
                  <path d="M8 .25a.75.75 0 01.673.418l1.882 3.815 4.21.612a.75.75 0 01.416 1.279l-3.046 2.97.719 4.192a.75.75 0 01-1.088.791L8 12.347l-3.766 1.98a.75.75 0 01-1.088-.79l.72-4.194L.818 6.374a.75.75 0 01.416-1.28l4.21-.611L7.327.668A.75.75 0 018 .25z" />
                </svg>
                <span className="font-medium">{stars.toLocaleString()}</span>
              </span>
            )}
            {forks > 0 && (
              <span className="flex items-center gap-1">
                <svg
                  className="w-4 h-4"
                  fill="currentColor"
                  viewBox="0 0 16 16"
                >
                  <path d="M5 3.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm0 2.122a2.25 2.25 0 10-1.5 0v.878A2.25 2.25 0 005.75 8.5h1.5v2.128a2.251 2.251 0 101.5 0V8.5h1.5a2.25 2.25 0 002.25-2.25v-.878a2.25 2.25 0 10-1.5 0v.878a.75.75 0 01-.75.75h-4.5A.75.75 0 015 6.25v-.878zm3.75 7.378a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm3-8.75a.75.75 0 100-1.5.75.75 0 000 1.5z" />
                </svg>
                <span className="font-medium">{forks.toLocaleString()}</span>
              </span>
            )}
            {languages.length > 0 && (
              <div className="flex items-center gap-2">
                {languages.slice(0, 3).map((lang) => (
                  <Badge
                    key={lang}
                    variant="outline"
                    className="text-xs bg-blue-500/10 text-blue-300 border-blue-500/30 px-1.5 py-0.5"
                  >
                    {lang}
                  </Badge>
                ))}
                {languages.length > 3 && (
                  <span className="text-muted-foreground">
                    +{languages.length - 3} more
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}
