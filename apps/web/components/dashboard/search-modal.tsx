"use client";

import { useRef, useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import FocusLock from "react-focus-lock";
import { isDirectLookup, parseQuery } from "@/lib/utils/query-parser";

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
}

const RECENT_SEARCHES_KEY = "opsilia_recent_searches";
const MAX_RECENT_SEARCHES = 5;

// Recent searches hook
function useRecentSearches() {
  const [recentSearches, setRecentSearches] = useState<string[]>([]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(RECENT_SEARCHES_KEY);
      if (stored) {
        setRecentSearches(JSON.parse(stored));
      }
    } catch (error) {
      console.error("Error loading recent searches:", error);
    }
  }, []);

  const addRecentSearch = useCallback((query: string) => {
    if (!query.trim()) return;

    setRecentSearches((prev) => {
      const trimmed = query.trim();
      const filtered = prev.filter(
        (q) => q.toLowerCase() !== trimmed.toLowerCase(),
      );
      const updated = [trimmed, ...filtered].slice(0, MAX_RECENT_SEARCHES);

      try {
        localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updated));
      } catch (error) {
        console.error("Error saving recent searches:", error);
      }

      return updated;
    });
  }, []);

  const clearRecentSearches = useCallback(() => {
    setRecentSearches([]);
    try {
      localStorage.removeItem(RECENT_SEARCHES_KEY);
    } catch (error) {
      console.error("Error clearing recent searches:", error);
    }
  }, []);

  return { recentSearches, addRecentSearch, clearRecentSearches };
}

export function SearchModal({
  isOpen,
  onClose,
  searchQuery,
  onSearchChange,
}: SearchModalProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [showRecentSearches, setShowRecentSearches] = useState(false);
  const { recentSearches, addRecentSearch, clearRecentSearches } =
    useRecentSearches();

  // Show recent searches when input is focused and empty
  useEffect(() => {
    setShowRecentSearches(
      isOpen && searchQuery.length === 0 && recentSearches.length > 0,
    );
  }, [isOpen, searchQuery, recentSearches.length]);

  // Handle search with direct lookup support
  const handleSearch = useCallback(
    async (query: string) => {
      const trimmedQuery = query.trim();
      if (!trimmedQuery) return;

      // Check if it's a direct lookup query
      if (isDirectLookup(trimmedQuery)) {
        const parsed = parseQuery(trimmedQuery);

        // For profile:username, redirect directly to profile page
        if (parsed.filters.type === "profile" && parsed.filters.username) {
          // Validate username doesn't contain path traversal or other dangerous characters
          const username = parsed.filters.username;
          if (
            username.includes("..") ||
            username.includes("/") ||
            username.includes("\\") ||
            username.includes("?") ||
            username.includes("#") ||
            username.includes("%")
          ) {
            console.error("Invalid username format:", username);
            return;
          }
          router.push(`/${username}`);
          onClose();
          return;
        }

        // For project lookups, call API directly and redirect immediately
        if (
          parsed.filters.type === "project" &&
          parsed.filters.projectUsername &&
          parsed.filters.projectName
        ) {
          try {
            const { searchProjects } = await import("@/lib/api/search");
            const result = await searchProjects({
              q: trimmedQuery,
              page: 1,
              per_page: 1,
            });

            // If we found exactly one result, redirect directly
            if (result.results.length === 1 && result.results[0]?.url) {
              const url = result.results[0].url;
              // Validate URL is safe: must be a relative path, not external, and not contain path traversal
              if (
                url?.startsWith("/") &&
                !url.startsWith("//") &&
                !url.includes("..") &&
                !url.startsWith("http://") &&
                !url.startsWith("https://")
              ) {
                router.push(url);
                onClose();
                return;
              }
            }
          } catch (error) {
            console.error("Failed to lookup project directly:", error);
          }

          // Fallback: go to search page if direct lookup fails
          onSearchChange(trimmedQuery);
          addRecentSearch(trimmedQuery);
          router.push(
            `/search?q=${encodeURIComponent(trimmedQuery)}&type=projects`,
          );
          onClose();
          return;
        }
      }

      // For normal searches, go to search page
      onSearchChange(trimmedQuery);
      addRecentSearch(trimmedQuery);
      router.push(`/search?q=${encodeURIComponent(trimmedQuery)}`);
      onClose();
    },
    [router, onClose, onSearchChange, addRecentSearch],
  );

  // Focus input when modal opens
  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;

      // Escape key - close modal
      if (e.key === "Escape") {
        onClose();
        return;
      }

      // Arrow keys - navigate recent searches (only when shown)
      if (
        showRecentSearches &&
        recentSearches.length > 0 &&
        (e.key === "ArrowDown" || e.key === "ArrowUp")
      ) {
        e.preventDefault();
        setSelectedIndex((prev) => {
          const next =
            e.key === "ArrowDown"
              ? prev < recentSearches.length - 1
                ? prev + 1
                : prev
              : prev > 0
                ? prev - 1
                : -1;

          // Defer onSearchChange to avoid updating parent during render
          if (next >= 0 && next < recentSearches.length) {
            const query = recentSearches[next];
            if (query) {
              setTimeout(() => onSearchChange(query), 0);
            }
          }
          return next;
        });
        return;
      }

      // Enter key - handle search
      if (e.key === "Enter") {
        e.preventDefault();
        const trimmedQuery = searchQuery.trim();

        // If a recent search is selected, use it; otherwise use current query
        if (
          showRecentSearches &&
          selectedIndex >= 0 &&
          selectedIndex < recentSearches.length
        ) {
          const query = recentSearches[selectedIndex];
          if (query) {
            handleSearch(query);
          }
        } else if (trimmedQuery.length > 0) {
          handleSearch(trimmedQuery);
        }
      }
    };

    if (isOpen) {
      document.addEventListener("keydown", handleKeyDown);
    }

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [
    isOpen,
    showRecentSearches,
    recentSearches,
    selectedIndex,
    searchQuery,
    router,
    onClose,
    onSearchChange,
    addRecentSearch,
    handleSearch,
  ]);

  // Scroll selected item into view
  useEffect(() => {
    if (selectedIndex >= 0 && resultsRef.current) {
      const selectedElement = resultsRef.current.children[
        selectedIndex
      ] as HTMLElement;
      if (selectedElement) {
        selectedElement.scrollIntoView({
          block: "nearest",
          behavior: "smooth",
        });
      }
    }
  }, [selectedIndex]);

  if (!isOpen) return null;

  return (
    <FocusLock>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 z-[100]"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal - positioned at top of page (GitHub style) */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search"
        className="fixed top-0 left-1/2 transform -translate-x-1/2 w-full max-w-2xl z-[110] animate-in fade-in slide-in-from-top-2 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-card border border-gray-200 dark:border-gray-500 shadow-xl rounded-lg">
          {/* Search Input */}
          <div className="p-4 border-b border-border">
            <div className="relative">
              <svg
                className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-muted-foreground pointer-events-none z-10"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
              <div className="relative">
                {(() => {
                  // Improved regex to handle edge cases: profile: or project: without value, malformed syntax
                  const match = searchQuery.match(/^(profile:|project:)(.*)$/i);
                  const qualifier = match?.[1] || "";
                  const value = match?.[2] || "";
                  // Only show syntax highlighting if we have both qualifier and a non-empty value
                  const hasSyntax =
                    !!match && qualifier && value.trim().length > 0;

                  return (
                    <>
                      <input
                        ref={inputRef}
                        type="text"
                        placeholder="Search profiles and projects..."
                        value={searchQuery}
                        onChange={(e) => {
                          onSearchChange(e.target.value);
                          setShowRecentSearches(false);
                        }}
                        onFocus={() => {
                          if (
                            searchQuery.length === 0 &&
                            recentSearches.length > 0
                          ) {
                            setShowRecentSearches(true);
                          }
                        }}
                        aria-label="Search profiles and projects"
                        aria-describedby={
                          hasSyntax ? "search-syntax-hint" : undefined
                        }
                        // Keep text visible for accessibility - screen readers and copy-paste need the actual value
                        // Use text-transparent only for visual overlay, but ensure caret is visible
                        className={`w-full pl-10 pr-4 py-3 bg-background border border-border rounded-md placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-[#00AA00] focus:border-[#00AA00] ${
                          hasSyntax
                            ? "text-transparent caret-foreground"
                            : "text-foreground"
                        }`}
                        autoFocus
                        autoComplete="off"
                        spellCheck={false}
                      />
                      {hasSyntax && (
                        <>
                          <div
                            className="absolute inset-0 flex items-center pl-10 pr-4 py-3 pointer-events-none"
                            aria-hidden="true"
                            id="search-syntax-hint"
                          >
                            <span className="text-foreground">{qualifier}</span>
                            <span className="text-[#00AA00]">{value}</span>
                          </div>
                          {/* Screen reader announcement for syntax highlighting context */}
                          <span className="sr-only" aria-live="polite">
                            Search syntax detected: {qualifier} {value}
                          </span>
                        </>
                      )}
                    </>
                  );
                })()}
              </div>
            </div>
          </div>

          {/* Recent Searches */}
          {showRecentSearches && (
            <div className="max-h-[400px] overflow-y-auto">
              <div className="px-4 py-2 flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  Recent Searches
                </span>
                {recentSearches.length > 0 && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      clearRecentSearches();
                    }}
                    className="text-xs text-muted-foreground hover:text-foreground"
                  >
                    Clear
                  </button>
                )}
              </div>
              <div ref={resultsRef} className="px-2 py-2 space-y-1">
                {recentSearches.map((query: string, index: number) => (
                  <div
                    key={query}
                    onClick={() => handleSearch(query)}
                    onMouseEnter={() => setSelectedIndex(index)}
                    className={`
                      px-3 py-2 cursor-pointer transition-colors text-sm rounded-md
                      ${selectedIndex === index ? "bg-muted" : "hover:bg-muted/50"}
                    `}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <svg
                          className="w-4 h-4 text-muted-foreground"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z"
                          />
                        </svg>
                        <span className="text-foreground">{query}</span>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        Search all over Opsilia
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Helper Text */}
          {searchQuery.length === 0 && !showRecentSearches && (
            <div className="px-4 py-8 text-center text-sm text-muted-foreground">
              <p>Start typing to search profiles and projects</p>
              <p className="mt-2 text-xs">Press Enter to search all results</p>
            </div>
          )}
        </div>
      </div>
    </FocusLock>
  );
}
