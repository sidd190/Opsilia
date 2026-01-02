"use client";

import { useRef, useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import FocusLock from "react-focus-lock";
import { getPlaceholderText } from "@/lib/utils/query-parser";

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

      // Don't handle arrow keys if user is typing
      if (
        e.target === inputRef.current &&
        (e.key === "ArrowDown" || e.key === "ArrowUp")
      ) {
        e.preventDefault();
      }

      const totalItems = showRecentSearches ? recentSearches.length : 0;

      // Arrow keys - navigate recent searches
      if (totalItems > 0) {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          setSelectedIndex((prev) => {
            const next = prev < totalItems - 1 ? prev + 1 : prev;
            if (
              showRecentSearches &&
              next >= 0 &&
              next < recentSearches.length
            ) {
              const query = recentSearches[next];
              if (query) {
                onSearchChange(query);
              }
            }
            return next;
          });
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          setSelectedIndex((prev) => {
            const next = prev > 0 ? prev - 1 : -1;
            if (
              showRecentSearches &&
              next >= 0 &&
              next < recentSearches.length
            ) {
              const query = recentSearches[next];
              if (query) {
                onSearchChange(query);
              }
            }
            return next;
          });
        } else if (e.key === "Enter") {
          e.preventDefault();
          if (
            showRecentSearches &&
            selectedIndex >= 0 &&
            selectedIndex < recentSearches.length
          ) {
            // Use recent search
            const query = recentSearches[selectedIndex];
            if (query) {
              onSearchChange(query);
              addRecentSearch(query);
              router.push(`/search?q=${encodeURIComponent(query)}`);
              onClose();
            }
          } else if (searchQuery.trim().length > 0) {
            // Navigate to search results page
            const query = searchQuery.trim();
            addRecentSearch(query);
            router.push(`/search?q=${encodeURIComponent(query)}`);
            onClose();
          }
        }
      } else if (e.key === "Enter" && searchQuery.trim().length > 0) {
        // Navigate to search results page
        e.preventDefault();
        const query = searchQuery.trim();
        addRecentSearch(query);
        router.push(`/search?q=${encodeURIComponent(query)}`);
        onClose();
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

  const handleRecentSearchClick = useCallback(
    (query: string) => {
      onSearchChange(query);
      addRecentSearch(query);
      router.push(`/search?q=${encodeURIComponent(query)}`);
      onClose();
    },
    [router, onClose, onSearchChange, addRecentSearch],
  );

  if (!isOpen) return null;

  return (
    <FocusLock>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 z-40"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal - positioned at top of page (GitHub style) */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search"
        className="fixed top-0 left-1/2 transform -translate-x-1/2 w-full max-w-2xl z-50 animate-in fade-in slide-in-from-top-2 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-card border-b border-border shadow-xl rounded-b-lg">
          {/* Search Input */}
          <div className="p-4 border-b border-border">
            <div className="relative">
              <svg
                className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-muted-foreground pointer-events-none"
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
              <input
                ref={inputRef}
                type="text"
                placeholder={getPlaceholderText("modal")}
                value={searchQuery}
                onChange={(e) => {
                  onSearchChange(e.target.value);
                  setShowRecentSearches(false);
                }}
                onFocus={() => {
                  if (searchQuery.length === 0 && recentSearches.length > 0) {
                    setShowRecentSearches(true);
                  }
                }}
                className="w-full pl-10 pr-4 py-3 bg-background border border-border rounded-md text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-[#00AA00] focus:border-[#00AA00]"
                autoFocus
                autoComplete="off"
              />
            </div>
          </div>

          {/* Recent Searches */}
          {showRecentSearches && (
            <div className="max-h-[400px] overflow-y-auto border-b border-border">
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
              <div ref={resultsRef} className="divide-y divide-border">
                {recentSearches.map((query: string, index: number) => (
                  <div
                    key={query}
                    onClick={() => handleRecentSearchClick(query)}
                    onMouseEnter={() => setSelectedIndex(index)}
                    className={`
                      px-4 py-2 cursor-pointer transition-colors text-sm
                      ${selectedIndex === index ? "bg-muted" : "hover:bg-muted/50"}
                    `}
                  >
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
                          d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                        />
                      </svg>
                      <span className="text-foreground">{query}</span>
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
