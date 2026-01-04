"use client";

import Link from "next/link";
import { Avatar, AvatarFallback, AvatarImage } from "@repo/ui";
import { type SearchResult } from "@/lib/api/search";
import DOMPurify from "isomorphic-dompurify";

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
  const avatar = result.metadata.avatar;
  const hasReadmeMatch = !!readmeSnippetHighlighted; // Only show highlighted README if it matched search

  // Render highlighted text with green color
  const renderHighlightedText = (
    text: string | undefined,
    fallback: string,
  ) => {
    if (!text) return fallback;
    // Sanitize HTML to only allow <mark> tags
    const sanitized = DOMPurify.sanitize(text, {
      ALLOWED_TAGS: ["mark"],
      ALLOWED_ATTR: [],
      KEEP_CONTENT: true,
    });
    return (
      <span
        dangerouslySetInnerHTML={{ __html: sanitized }}
        className="[&_mark]:text-[#00AA00] [&_mark]:bg-transparent [&_mark]:font-normal"
      />
    );
  };

  return (
    <div className="border border-border rounded-md p-4">
      <div className="flex items-start gap-4">
        {/* Avatar */}
        <div className="flex-shrink-0">
          <Avatar className="w-12 h-12 border border-border">
            <AvatarImage src={avatar} alt={username} />
            <AvatarFallback className="bg-[#00AA00] text-white text-lg">
              {username.charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          {/* Title with owner (GitHub style: owner/repo) */}
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <h3 className="text-base font-semibold text-foreground leading-tight">
              {username ? (
                <>
                  <span className="text-muted-foreground">{username}/</span>
                  <Link
                    href={result.url}
                    className="text-[#58a6ff] hover:text-blue-500 hover:underline transition-colors hover:[&_mark]:text-blue-500 hover:[&_mark]:underline"
                  >
                    {renderHighlightedText(projectNameHighlighted, projectName)}
                  </Link>
                </>
              ) : (
                <Link
                  href={result.url}
                  className="text-[#58a6ff] hover:text-blue-500 hover:underline transition-colors hover:[&_mark]:text-blue-500 hover:[&_mark]:underline"
                >
                  {renderHighlightedText(projectNameHighlighted, projectName)}
                </Link>
              )}
            </h3>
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
        </div>
      </div>
    </div>
  );
}
