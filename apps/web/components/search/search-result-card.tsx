"use client";

import { type SearchResult } from "@/lib/api/search";
import { ProfileSearchResultCard } from "./profile-search-result-card";
import { ProjectSearchResultCard } from "./project-search-result-card";

interface SearchResultCardProps {
  result: SearchResult;
}

/**
 * Base search result card component that renders the appropriate
 * card type based on the result type (profile or project).
 * Matches GitHub's search result card design.
 */
export function SearchResultCard({ result }: SearchResultCardProps) {
  if (result.type === "profile") {
    return <ProfileSearchResultCard result={result} />;
  }

  if (result.type === "project") {
    return <ProjectSearchResultCard result={result} />;
  }

  // Fallback (should not happen)
  return null;
}

