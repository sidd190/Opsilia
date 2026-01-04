"use client";

import Link from "next/link";
import { Avatar, AvatarFallback, AvatarImage } from "@repo/ui";
import { type SearchResult } from "@/lib/api/search";
import DOMPurify from "isomorphic-dompurify";

interface ProfileSearchResultCardProps {
  result: SearchResult;
}

export function ProfileSearchResultCard({
  result,
}: ProfileSearchResultCardProps) {
  const username = result.metadata.username || "";
  const name = result.metadata.name || result.title;
  const nameHighlighted =
    result.metadata.nameHighlighted || result.titleHighlighted;
  const usernameHighlighted = result.metadata.usernameHighlighted;
  const bio = result.description || "";
  const bioHighlighted = result.descriptionHighlighted;
  const avatar = result.metadata.avatar;
  const location = result.metadata.location;
  const hireabilityScore = result.metadata.hireabilityScore;
  const skills = result.metadata.skills || [];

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
            <AvatarImage src={avatar} alt={name} />
            <AvatarFallback className="bg-[#00AA00] text-white text-lg">
              {name.charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          {/* Title with highlighted text */}
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <Link
              href={result.url}
              className="text-base font-semibold text-foreground leading-tight hover:text-blue-500 hover:underline transition-colors hover:[&_mark]:text-blue-500 hover:[&_mark]:underline"
            >
              {renderHighlightedText(nameHighlighted, name)}
            </Link>
            {username && (
              <Link
                href={result.url}
                className="text-sm text-muted-foreground hover:text-blue-500 hover:underline transition-colors hover:[&_mark]:text-blue-500 hover:[&_mark]:underline"
              >
                {renderHighlightedText(usernameHighlighted, `@${username}`)}
              </Link>
            )}
          </div>

          {/* Bio/Description with highlights */}
          {bio && (
            <div className="text-sm text-muted-foreground mb-2 line-clamp-2">
              {renderHighlightedText(bioHighlighted, bio)}
            </div>
          )}

          {/* Metadata */}
          <div className="flex items-center gap-3 flex-wrap mt-2 text-xs text-muted-foreground">
            {location && (
              <span className="flex items-center gap-1">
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
                    d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                </svg>
                {location}
              </span>
            )}
            {hireabilityScore !== undefined && (
              <span className="flex items-center gap-1">
                <span>Hireability: {hireabilityScore}</span>
              </span>
            )}
            {skills.length > 0 && (
              <span className="flex items-center gap-1">
                <span>•</span>
                <span>{skills.slice(0, 5).join(", ")}</span>
                {skills.length > 5 && <span>+{skills.length - 5} more</span>}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
